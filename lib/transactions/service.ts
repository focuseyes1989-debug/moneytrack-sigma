import "server-only";
import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { fromZonedTime } from "date-fns-tz";
import { prisma } from "@/lib/prisma";
import { transactionSchema, selectedSchema } from "./validation";
import { TransactionError } from "./errors";
import { ensureAttachment } from "./attachments";
import { balanceDelta } from "./pure";
import type { TransactionUser } from "./access";
import { Money } from "@/lib/dashboard/math";
import { futureOccurrence } from "@/lib/recurring/schedule";
import { receivedAmount } from "./exchange";

async function changeBalance(
  tx: Prisma.TransactionClient,
  userId: string,
  accountId: string,
  delta: string,
) {
  const result = await tx.financialAccount.updateMany({
    where: { id: accountId, userId },
    data: { balance: { increment: delta } },
  });
  if (result.count !== 1) throw new TransactionError("invalidAccount");
}
async function userLock(tx: Prisma.TransactionClient, userId: string) {
  // Every money writer (including dashboard quick add) shares this lock.
  await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
}
async function ownedRows(tx: Prisma.TransactionClient, userId: string, id: string) {
  const found = await tx.transaction.findFirst({ where: { id, userId, deletedAt: null } });
  if (!found) throw new TransactionError("notFound", 404);
  const rows = found.transferGroupId
    ? await tx.transaction.findMany({
        where: { userId, transferGroupId: found.transferGroupId, deletedAt: null },
      })
    : [found];
  if (
    found.transferGroupId &&
    (rows.length !== 2 ||
      !rows.some((row) => row.type === "INCOME") ||
      !rows.some((row) => row.type === "EXPENSE"))
  )
    throw new TransactionError("invalidTransfer", 409);
  return { rows, primary: rows.find((row) => row.type === "EXPENSE") ?? rows[0] };
}

export async function writeTransaction(
  user: TransactionUser,
  raw: unknown,
  id?: string,
  client?: Prisma.TransactionClient,
): Promise<string> {
  const parsed = transactionSchema.safeParse(raw);
  if (!parsed.success)
    throw new TransactionError("invalidInput", 400, parsed.error.flatten().fieldErrors);
  const value = parsed.data;
  if (id && !value.version) throw new TransactionError("conflict", 409);
  if (value.date > user.today) throw new TransactionError("futureDate");
  await ensureAttachment(user.id, value.attachmentId);
  const run = async (tx: Prisma.TransactionClient) => {
    await userLock(tx, user.id);
    if (!id) {
      const prior = await tx.transaction.findUnique({
        where: { requestKey: value.requestKey },
        select: { id: true, userId: true, deletedAt: true },
      });
      if (prior) {
        if (prior.userId !== user.id || prior.deletedAt)
          throw new TransactionError("conflict", 409);
        return prior.id;
      }
    }
    const old = id ? await ownedRows(tx, user.id, id) : null;
    if (old && old.primary.version !== value.version) throw new TransactionError("conflict", 409);
    const account = await tx.financialAccount.findFirst({
      where: { id: value.accountId, userId: user.id, isArchived: false },
    });
    if (!account || account.currency !== value.currency)
      throw new TransactionError("invalidAccount");
    const target =
      value.kind === "TRANSFER"
        ? await tx.financialAccount.findFirst({
            where: {
              id: value.toAccountId,
              userId: user.id,
              isArchived: false,
            },
          })
        : null;
    if (value.kind === "TRANSFER" && !target) throw new TransactionError("differentAccounts");
    const crossCurrency = target && target.currency !== account.currency;
    const rate = crossCurrency ? value.exchangeRate : "1";
    const rateInverse = Boolean(crossCurrency && value.exchangeRateInverse);
    let received = value.amount;
    if (crossCurrency) {
      try {
        received = receivedAmount(value.amount, rate, rateInverse);
      } catch {
        throw new TransactionError("invalidRate");
      }
    }
    let categoryId = value.categoryId;
    if (value.kind !== "TRANSFER") {
      const category = await tx.category.findFirst({
        where: { id: categoryId, userId: user.id, type: value.kind, isArchived: false },
      });
      if (!category) throw new TransactionError("categoryRequired");
    } else {
      categoryId = (
        await tx.category.upsert({
          where: { userId_type_name: { userId: user.id, type: "EXPENSE", name: "Transfer Out" } },
          update: {},
          create: {
            userId: user.id,
            type: "EXPENSE",
            name: "Transfer Out",
            nameMy: "လွှဲထွက်ငွေ",
            icon: "arrow-left-right",
            isArchived: true,
            isSystem: true,
          },
        })
      ).id;
    }
    if (old) {
      for (const row of old.rows)
        await changeBalance(
          tx,
          user.id,
          row.accountId,
          balanceDelta(row.type, row.amount.toString(), true),
        );
      await tx.transaction.updateMany({
        where: {
          userId: user.id,
          id: { in: old.rows.filter((row) => row.id !== old.primary.id).map((row) => row.id) },
        },
        data: { deletedAt: new Date(), version: { increment: 1 } },
      });
      await tx.transactionTag.deleteMany({
        where: { userId: user.id, transactionId: old.primary.id },
      });
    }
    const now = new Date();
    const priorLocal = old
      ? new Intl.DateTimeFormat("en-CA", {
          timeZone: user.timeZone,
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        }).format(old.primary.date)
      : "";
    const date =
      old && priorLocal === value.date
        ? old.primary.date
        : value.date === user.today
          ? now
          : fromZonedTime(`${value.date}T12:00:00`, user.timeZone);
    let recurringRuleId = old?.primary.recurringRuleId ?? null;
    let scheduledFor = old?.primary.scheduledFor ?? null;
    if (value.recurring) {
      const existing = recurringRuleId
        ? await tx.recurringRule.findFirst({
            where: { id: recurringRuleId, userId: user.id, deletedAt: null },
          })
        : null;
      if (recurringRuleId && !existing) throw new TransactionError("conflict", 409);
      const schedule = {
        anchorDate: existing?.anchorDate ?? value.date,
        startsAt: existing?.startsAt ?? date,
        frequency: value.frequency,
        interval: existing?.interval ?? 1,
        timeZone: existing?.timeZone ?? user.timeZone,
        scheduleTime: existing?.scheduleTime ?? "12:00",
      };
      const next = futureOccurrence(schedule, now, Math.max(1, existing?.occurrenceIndex ?? 1));
      const ruleData = {
        name: existing?.name ?? (value.note.slice(0, 100) || "Recurring transaction"),
        anchorDate: schedule.anchorDate,
        scheduleTime: schedule.scheduleTime,
        occurrenceIndex: next.index,
        userId: user.id,
        accountId: account.id,
        categoryId,
        type: value.kind === "INCOME" ? ("INCOME" as const) : ("EXPENSE" as const),
        amount: value.amount,
        currency: value.currency,
        note: value.note || null,
        frequency: value.frequency,
        interval: schedule.interval,
        timeZone: schedule.timeZone,
        startsAt: schedule.startsAt,
        endsAt: existing?.endsAt ?? null,
        nextRunAt: next.at,
        isActive:
          (!existing || existing.isActive) && (!existing?.endsAt || next.at <= existing.endsAt),
        transactionTemplate: {
          exchangeRateInverse: rateInverse,
          exchangeRate: target ? rate : "",
          kind: value.kind,
          toAccountId: value.toAccountId,
          tags: value.tags,
          attachmentId: value.attachmentId,
        },
      };
      const rule = recurringRuleId
        ? await tx.recurringRule.update({
            where: { id: recurringRuleId, userId: user.id },
            data: { ...ruleData, version: { increment: 1 } },
          })
        : await tx.recurringRule.create({ data: ruleData });
      if (!recurringRuleId) scheduledFor = date;
      recurringRuleId = rule.id;
    } else if (recurringRuleId) {
      await tx.recurringRule.updateMany({
        where: { id: recurringRuleId, userId: user.id },
        data: { isActive: false, version: { increment: 1 } },
      });
    }
    const base = {
      exchangeRateInverse: rateInverse,
      exchangeRate: target ? rate : null,
      userId: user.id,
      accountId: account.id,
      categoryId,
      amount: value.amount,
      currency: value.currency,
      type: value.kind === "INCOME" ? ("INCOME" as const) : ("EXPENSE" as const),
      date,
      note: value.note || null,
      attachmentId: value.attachmentId,
      attachmentUrl: null,
      transferGroupId: value.kind === "TRANSFER" ? randomUUID() : null,
      recurringRuleId,
      scheduledFor,
    };
    const primary = old
      ? await tx.transaction.update({
          where: { id: old.primary.id },
          data: { ...base, version: { increment: 1 } },
        })
      : await tx.transaction.create({ data: { ...base, requestKey: value.requestKey } });
    const ids = [primary.id];
    await changeBalance(tx, user.id, account.id, balanceDelta(primary.type, value.amount));
    if (target) {
      const category = await tx.category.upsert({
        where: { userId_type_name: { userId: user.id, type: "INCOME", name: "Transfer In" } },
        update: {},
        create: {
          userId: user.id,
          type: "INCOME",
          name: "Transfer In",
          nameMy: "လွှဲဝင်ငွေ",
          icon: "arrow-left-right",
          isArchived: true,
          isSystem: true,
        },
      });
      const peer = await tx.transaction.create({
        data: {
          ...base,
          type: "INCOME",
          accountId: target.id,
          currency: target.currency,
          amount: received,
          categoryId: category.id,
          recurringRuleId: null,
          scheduledFor: null,
        },
      });
      ids.push(peer.id);
      await changeBalance(tx, user.id, target.id, balanceDelta("INCOME", received));
    }
    for (const name of value.tags) {
      const tag = await tx.tag.upsert({
        where: { userId_name: { userId: user.id, name } },
        create: { userId: user.id, name },
        update: {},
      });
      await tx.transactionTag.createMany({
        data: ids.map((transactionId) => ({ userId: user.id, transactionId, tagId: tag.id })),
      });
    }
    await tx.user.update({ where: { id: user.id }, data: { reportVersion: { increment: 1 } } });
    return primary.id;
  };
  return client ? run(client) : prisma.$transaction(run, { timeout: 15000 });
}

export async function deleteTransactions(user: TransactionUser, raw: unknown): Promise<number> {
  const parsed = selectedSchema.safeParse(raw);
  if (!parsed.success) throw new TransactionError("invalidInput");
  const ids = [...new Set(parsed.data.ids)];
  return prisma.$transaction(
    async (tx) => {
      await userLock(tx, user.id);
      const selected = await tx.transaction.findMany({
        where: { id: { in: ids }, userId: user.id },
      });
      if (selected.length !== ids.length) throw new TransactionError("notFound", 404);
      const live = selected.filter((row) => !row.deletedAt);
      const groups = live.flatMap((row) => (row.transferGroupId ? [row.transferGroupId] : []));
      const rows = await tx.transaction.findMany({
        where: {
          userId: user.id,
          deletedAt: null,
          OR: [{ id: { in: live.map((row) => row.id) } }, { transferGroupId: { in: groups } }],
        },
      });
      const deltas = new Map<string, InstanceType<typeof Money>>();
      for (const row of rows)
        deltas.set(
          row.accountId,
          (deltas.get(row.accountId) ?? new Money(0)).plus(
            balanceDelta(row.type, row.amount.toString(), true),
          ),
        );
      for (const [accountId, delta] of deltas)
        await changeBalance(tx, user.id, accountId, delta.toFixed(2));
      await tx.recurringRule.updateMany({
        where: {
          userId: user.id,
          id: { in: rows.flatMap((row) => (row.recurringRuleId ? [row.recurringRuleId] : [])) },
        },
        data: { isActive: false, version: { increment: 1 } },
      });
      await tx.transaction.updateMany({
        where: { userId: user.id, id: { in: rows.map((row) => row.id) }, deletedAt: null },
        data: { deletedAt: new Date(), version: { increment: 1 } },
      });
      if (rows.length)
        await tx.user.update({ where: { id: user.id }, data: { reportVersion: { increment: 1 } } });
      return rows.length;
    },
    { timeout: 15000 },
  );
}
