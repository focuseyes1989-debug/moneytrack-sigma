import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { formatInTimeZone } from "date-fns-tz";
import { prisma } from "@/lib/prisma";
import { TransactionError } from "@/lib/transactions/errors";
import { balanceDelta } from "@/lib/transactions/pure";
import { receivedAmount } from "@/lib/transactions/exchange";
import { enqueueNotification } from "@/lib/notifications/service";
import { recurringSchema, ruleActionSchema } from "./validation";
import { occurrenceAt, futureOccurrence, inclusiveEnd } from "./schedule";

async function lock(tx: Prisma.TransactionClient, userId: string) {
  await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
}
export async function saveRule(userId: string, raw: unknown, id?: string, now = new Date()) {
  const parsed = recurringSchema.safeParse(raw);
  if (!parsed.success)
    throw new TransactionError("invalidInput", 400, parsed.error.flatten().fieldErrors);
  const v = parsed.data;
  return prisma.$transaction(async (tx) => {
    await lock(tx, userId);
    const old = id
      ? await tx.recurringRule.findFirst({ where: { id, userId, deletedAt: null } })
      : null;
    if (id && !old) throw new TransactionError("notFound", 404);
    if (old && old.version !== v.version) throw new TransactionError("conflict", 409);
    if (!old && (await tx.recurringRule.count({ where: { userId, deletedAt: null } })) >= 100)
      throw new TransactionError("ruleLimit");
    const account = await tx.financialAccount.findFirst({
      where: { id: v.accountId, userId, currency: v.currency, isArchived: false },
    });
    const category = await tx.category.findFirst({
      where: { id: v.categoryId, userId, type: v.type, isArchived: false, isSystem: false },
    });
    if (!account || !category) throw new TransactionError("invalidInput");
    const schedule = {
      anchorDate: v.startDate,
      startsAt: now,
      frequency: v.frequency,
      interval: v.interval,
      timeZone: v.timeZone,
      scheduleTime: v.scheduleTime,
    };
    const startsAt = occurrenceAt(schedule, 0),
      endsAt = v.endDate ? inclusiveEnd(v.endDate, v.timeZone) : null;
    // New rules may catch up at most one year. Edits affect future occurrences only.
    if (!old && startsAt.getTime() < now.getTime() - 366 * 86400000)
      throw new TransactionError("startTooOld");
    const next = old ? futureOccurrence(schedule, now) : { index: 0, at: startsAt };
    const data = {
      userId,
      name: v.name,
      accountId: v.accountId,
      categoryId: v.categoryId,
      type: v.type,
      amount: v.amount,
      currency: v.currency,
      note: v.note || null,
      frequency: v.frequency,
      interval: v.interval,
      timeZone: v.timeZone,
      anchorDate: v.startDate,
      scheduleTime: v.scheduleTime,
      startsAt,
      endsAt,
      nextRunAt: next.at,
      occurrenceIndex: next.index,
      isActive: (!old || old.isActive) && (!endsAt || next.at <= endsAt),
      failureCode: null,
      transactionTemplate: { kind: v.type, tags: [] },
    };
    return old
      ? tx.recurringRule.update({
          where: { id: old.id },
          data: { ...data, version: { increment: 1 } },
        })
      : tx.recurringRule.create({ data });
  });
}
export async function ruleAction(userId: string, id: string, raw: unknown, now = new Date()) {
  const parsed = ruleActionSchema.safeParse(raw);
  if (!parsed.success) throw new TransactionError("invalidInput");
  return prisma.$transaction(async (tx) => {
    await lock(tx, userId);
    const rule = await tx.recurringRule.findFirst({ where: { id, userId, deletedAt: null } });
    if (!rule) throw new TransactionError("notFound", 404);
    if (rule.version !== parsed.data.version) throw new TransactionError("conflict", 409);
    const data: Prisma.RecurringRuleUpdateInput = { version: { increment: 1 } };
    switch (parsed.data.action) {
      case "delete":
        data.deletedAt = now;
        data.isActive = false;
        break;
      case "pause":
        data.isActive = false;
        break;
      case "resume": {
        const next = futureOccurrence(rule, now, rule.occurrenceIndex);
        if (rule.endsAt && next.at > rule.endsAt) throw new TransactionError("ruleEnded");
        data.occurrenceIndex = next.index;
        data.nextRunAt = next.at;
        data.isActive = true;
        data.failureCode = null;
        break;
      }
      case "skip": {
        // Advancing the durable cursor under the owner lock also works while paused.
        const next = occurrenceAt(rule, rule.occurrenceIndex + 1);
        data.occurrenceIndex = rule.occurrenceIndex + 1;
        data.nextRunAt = next;
        if (rule.endsAt && next > rule.endsAt) data.isActive = false;
        break;
      }
    }
    return tx.recurringRule.update({ where: { id }, data });
  });
}
const metadata = z.object({
  exchangeRateInverse: z.boolean().default(false),
  exchangeRate: z.string().max(49).default(""),
  kind: z.enum(["INCOME", "EXPENSE", "TRANSFER"]).optional(),
  toAccountId: z.string().max(100).default(""),
  tags: z.array(z.string().trim().min(1).max(50)).max(10).default([]),
  attachmentId: z.string().uuid().nullable().default(null),
});

export async function generateOccurrence(id: string, userId: string, now = new Date()) {
  return prisma.$transaction(
    async (tx) => {
      await lock(tx, userId);
      const rule = await tx.recurringRule.findFirst({
        where: { id, userId, deletedAt: null, isActive: true, nextRunAt: { lte: now } },
      });
      if (!rule) return "idle" as const;
      if (rule.endsAt && rule.nextRunAt > rule.endsAt) {
        await tx.recurringRule.update({
          where: { id },
          data: { isActive: false, version: { increment: 1 } },
        });
        return "ended" as const;
      }
      const advance = async () => {
        const index = rule.occurrenceIndex + 1,
          nextRunAt = occurrenceAt(rule, index);
        await tx.recurringRule.update({
          where: { id },
          data: {
            occurrenceIndex: index,
            nextRunAt,
            lastRunAt: now,
            isActive: !rule.endsAt || nextRunAt <= rule.endsAt,
            version: { increment: 1 },
          },
        });
      };
      // Includes soft-deleted entries: deleting a generated entry never recreates it.
      const prior = await tx.transaction.findUnique({
        where: {
          recurringRuleId_scheduledFor: { recurringRuleId: id, scheduledFor: rule.nextRunAt },
        },
      });
      if (prior) {
        await advance();
        return "duplicate" as const;
      }
      const meta = metadata.safeParse(rule.transactionTemplate);
      const account = await tx.financialAccount.findFirst({
        where: { id: rule.accountId, userId, currency: rule.currency, isArchived: false },
      });
      const transfer = meta.success && meta.data.kind === "TRANSFER";
      const category = await tx.category.findFirst({
        where: {
          id: rule.categoryId,
          userId,
          type: rule.type,
          ...(transfer ? { isSystem: true } : { isArchived: false }),
        },
      });
      const target =
        transfer && meta.success
          ? await tx.financialAccount.findFirst({
              where: {
                id: meta.data.toAccountId,
                userId,
                isArchived: false,
              },
            })
          : null;
      const attachment =
        meta.success && meta.data.attachmentId
          ? await tx.attachment.findFirst({
              where: { id: meta.data.attachmentId, userId, ready: true },
            })
          : null;
      let received = rule.amount.toString();
      let rate = "1";
      let invalidRate = false;
      if (target && target.currency !== rule.currency) {
        rate = meta.success ? meta.data.exchangeRate : "";
        try {
          received = receivedAmount(
            rule.amount.toString(),
            rate,
            meta.success && meta.data.exchangeRateInverse,
          );
        } catch {
          invalidRate = true;
        }
      }
      if (
        !meta.success ||
        invalidRate ||
        !account ||
        !category ||
        (transfer && (!target || target.id === account.id || rule.type !== "EXPENSE")) ||
        (meta.success &&
          meta.data.kind &&
          meta.data.kind !== "TRANSFER" &&
          meta.data.kind !== rule.type) ||
        (meta.success && meta.data.attachmentId && !attachment)
      ) {
        await tx.recurringRule.update({
          where: { id },
          data: { isActive: false, failureCode: "invalidTemplate", version: { increment: 1 } },
        });
        return "paused" as const;
      }
      const base = {
        exchangeRateInverse: transfer && meta.data.exchangeRateInverse,
        exchangeRate: transfer ? rate : null,
        userId,
        accountId: account.id,
        categoryId: category.id,
        type: rule.type,
        amount: rule.amount,
        currency: rule.currency,
        date: rule.nextRunAt,
        note: rule.note,
        attachmentId: meta.data.attachmentId,
        transferGroupId: transfer ? randomUUID() : null,
      };
      const row = await tx.transaction.create({
        data: { ...base, recurringRuleId: id, scheduledFor: rule.nextRunAt },
      });
      await tx.financialAccount.update({
        where: { userId_id_currency: { userId, id: account.id, currency: rule.currency } },
        data: { balance: { increment: balanceDelta(rule.type, rule.amount.toString()) } },
      });
      const ids = [row.id];
      if (target) {
        const incoming = await tx.category.upsert({
          where: { userId_type_name: { userId, type: "INCOME", name: "Transfer In" } },
          update: {},
          create: {
            userId,
            type: "INCOME",
            name: "Transfer In",
            nameMy: "လွှဲဝင်ငွေ",
            isArchived: true,
            isSystem: true,
            icon: "arrow-left-right",
          },
        });
        const peer = await tx.transaction.create({
          data: {
            ...base,
            type: "INCOME",
            accountId: target.id,
            categoryId: incoming.id,
            currency: target.currency,
            amount: received,
          },
        });
        ids.push(peer.id);
        await tx.financialAccount.update({
          where: { userId_id_currency: { userId, id: target.id, currency: target.currency } },
          data: { balance: { increment: received } },
        });
      }
      for (const name of [...new Set(meta.data.tags)]) {
        const tag = await tx.tag.upsert({
          where: { userId_name: { userId, name } },
          update: {},
          create: { userId, name },
        });
        await tx.transactionTag.createMany({
          data: ids.map((transactionId) => ({ userId, transactionId, tagId: tag.id })),
        });
      }
      await tx.user.update({ where: { id: userId }, data: { reportVersion: { increment: 1 } } });
      await enqueueNotification(tx, userId, {
        kind: "RECURRING_CREATED",
        dedupeKey: `recurring/${id}/${rule.nextRunAt.toISOString()}`,
        title: "Recurring transaction created",
        titleMy: "ပုံမှန်ငွေစာရင်း ထည့်ပြီးပါပြီ",
        body: `${rule.name}: ${rule.amount} ${rule.currency} · ${formatInTimeZone(rule.nextRunAt, rule.timeZone, "yyyy-MM-dd HH:mm")} (${rule.timeZone})`,
        bodyMy: `${rule.name}: ${rule.amount} ${rule.currency} · ${formatInTimeZone(rule.nextRunAt, rule.timeZone, "yyyy-MM-dd HH:mm")} (${rule.timeZone})`,
        href: `/transactions/${row.id}`,
      });
      await advance();
      return "generated" as const;
    },
    { timeout: 15000 },
  );
}
export async function runRecurringTransactions(deadline: number, now = new Date()) {
  const due = await prisma.recurringRule.findMany({
    where: { isActive: true, deletedAt: null, nextRunAt: { lte: now } },
    select: { id: true, userId: true },
    orderBy: { nextRunAt: "asc" },
    take: 50,
  });
  const counts = { generated: 0, duplicate: 0, paused: 0, failed: 0 };
  let runs = 0;
  for (const rule of due) {
    for (let i = 0; i < 10 && runs < 50 && Date.now() < deadline; i++, runs++) {
      try {
        const result = await generateOccurrence(rule.id, rule.userId, now);
        if (result === "idle" || result === "ended") break;
        counts[result]++;
        if (result === "paused") break;
      } catch {
        counts.failed++;
        break;
      }
    }
    if (runs >= 50 || Date.now() >= deadline) break;
  }
  return counts;
}
