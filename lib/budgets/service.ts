import "server-only";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { budgetSchema, budgetArchiveSchema } from "./validation";
import { periodDates } from "@/lib/budget";
import { TransactionError } from "@/lib/transactions/errors";
import type { TransactionUser } from "@/lib/transactions/access";

async function lock(tx: Prisma.TransactionClient, userId: string) {
  await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
}
const day = (value: Date) => value.toISOString().slice(0, 10);
export async function saveBudget(user: TransactionUser, raw: unknown, id?: string) {
  const parsed = budgetSchema.safeParse(raw);
  if (!parsed.success)
    throw new TransactionError("invalidInput", 400, parsed.error.flatten().fieldErrors);
  const value = parsed.data,
    range = periodDates(value.startDate, value.period);
  const earliest = periodDates(
    `${Number(user.today.slice(0, 4)) - 2}${user.today.slice(4)}`,
    value.period,
  ).startDate;
  if (range.startDate < earliest) throw new TransactionError("tooOld");
  return prisma.$transaction(async (tx) => {
    await lock(tx, user.id);
    const old = id ? await tx.budget.findFirst({ where: { id, userId: user.id } }) : null;
    if (id && !old) throw new TransactionError("notFound", 404);
    if (old && old.version !== value.version) throw new TransactionError("conflict", 409);
    if (old && day(old.endDate) <= user.today) throw new TransactionError("closedPeriod", 409);
    if (
      old &&
      (old.categoryId !== value.categoryId ||
        old.currency !== value.currency ||
        old.period !== value.period ||
        day(old.startDate) !== range.startDate)
    )
      throw new TransactionError("scopeLocked", 409);
    if (value.categoryId) {
      const category = await tx.category.findFirst({
        where: {
          id: value.categoryId,
          userId: user.id,
          type: "EXPENSE",
          isArchived: false,
          isSystem: false,
        },
      });
      if (!category) throw new TransactionError("invalidCategory");
    }
    const overlap = await tx.budget.findFirst({
      where: {
        userId: user.id,
        categoryId: value.categoryId,
        currency: value.currency,
        ...(id ? { id: { not: id } } : {}),
        startDate: { lt: new Date(range.endDate) },
        endDate: { gt: new Date(range.startDate) },
      },
    });
    if (overlap) throw new TransactionError("budgetOverlap", 409);
    const data = {
      categoryId: value.categoryId,
      type: "EXPENSE" as const,
      currency: value.currency,
      period: value.period,
      amount: value.amount,
      startDate: new Date(range.startDate),
      endDate: new Date(range.endDate),
      rollover: value.rollover,
      repeat: value.repeat,
      emailAlerts: value.emailAlerts,
    };
    if (old) {
      const row = await tx.budget.update({
        where: { id: old.id },
        data: { ...data, version: { increment: 1 } },
      });
      if (!value.emailAlerts)
        await tx.budgetNotification.updateMany({
          where: { budgetId: old.id, userId: user.id, sentAt: null },
          data: { cancelledAt: new Date() },
        });
      return { id: row.id, code: "saved" };
    }
    const adjacent = {
      userId: user.id,
      categoryId: value.categoryId,
      currency: value.currency,
      period: value.period,
    };
    const parent = await tx.budget.findFirst({
      where: { ...adjacent, endDate: new Date(range.startDate), nextBudgets: { none: {} } },
    });
    if (
      !parent &&
      (await tx.budget.count({ where: { userId: user.id, previousBudgetId: null } })) >= 100
    )
      throw new TransactionError("budgetLimit");
    const child = await tx.budget.findFirst({
      where: { ...adjacent, startDate: new Date(range.endDate), previousBudgetId: null },
    });
    const row = await tx.budget.create({
      data: { ...data, userId: user.id, previousBudgetId: parent?.id ?? null },
    });
    if (child)
      await tx.budget.update({
        where: { id: child.id },
        data: { previousBudgetId: row.id, version: { increment: 1 } },
      });
    return { id: row.id, code: "saved" };
  });
}
export async function archiveBudget(user: TransactionUser, id: string, raw?: unknown) {
  const parsed = raw === undefined ? null : budgetArchiveSchema.safeParse(raw);
  if (parsed && !parsed.success) throw new TransactionError("invalidInput");
  const state = parsed?.success ? parsed.data : { isArchived: true, version: undefined };
  return prisma.$transaction(async (tx) => {
    await lock(tx, user.id);
    const row = await tx.budget.findFirst({ where: { id, userId: user.id } });
    if (!row) throw new TransactionError("notFound", 404);
    if (state.version !== undefined && row.version !== state.version)
      throw new TransactionError("conflict", 409);
    const chain = await tx.budget.findMany({
      where: { userId: user.id },
      select: { id: true, previousBudgetId: true },
    });
    const children = new Map<string, string[]>();
    for (const item of chain)
      if (item.previousBudgetId)
        children.set(item.previousBudgetId, [
          ...(children.get(item.previousBudgetId) ?? []),
          item.id,
        ]);
    const ids = [id];
    for (let index = 0; index < ids.length; index++) ids.push(...(children.get(ids[index]) ?? []));
    await tx.budget.updateMany({
      where: { userId: user.id, id: { in: ids } },
      data: { isArchived: state.isArchived, version: { increment: 1 } },
    });
    if (state.isArchived)
      await tx.budgetNotification.updateMany({
        where: { budgetId: { in: ids }, userId: user.id, sentAt: null },
        data: { cancelledAt: new Date() },
      });
    return { code: state.isArchived ? "archived" : "restored" };
  });
}

// Materialize period records, never transactions or email, on a bounded catch-up.
export async function ensureBudgetPeriods(userId: string, today: string): Promise<boolean> {
  return prisma.$transaction(
    async (tx) => {
      await lock(tx, userId);
      const queue = await tx.budget.findMany({
        where: {
          userId,
          repeat: true,
          isArchived: false,
          endDate: { lte: new Date(today) },
          nextBudgets: { none: {} },
        },
        include: { category: { select: { isArchived: true } } },
        orderBy: { endDate: "asc" },
      });
      let created = 0;
      while (queue.length && created < 48) {
        const old = queue.shift()!;
        if (old.category?.isArchived) {
          await tx.budget.update({ where: { id: old.id }, data: { repeat: false } });
          continue;
        }
        const range = periodDates(day(old.endDate), old.period);
        if (range.startDate !== day(old.endDate)) {
          await tx.budget.update({ where: { id: old.id }, data: { repeat: false } });
          continue;
        }
        const overlap = await tx.budget.findFirst({
          where: {
            userId,
            categoryId: old.categoryId,
            currency: old.currency,
            startDate: { lt: new Date(range.endDate) },
            endDate: { gt: old.endDate },
          },
        });
        if (overlap) {
          await tx.budget.update({ where: { id: old.id }, data: { repeat: false } });
          continue;
        }
        const next = await tx.budget.create({
          data: {
            userId,
            categoryId: old.categoryId,
            currency: old.currency,
            period: old.period,
            amount: old.amount,
            startDate: new Date(range.startDate),
            endDate: new Date(range.endDate),
            previousBudgetId: old.id,
            rollover: old.rollover,
            repeat: old.repeat,
            emailAlerts: old.emailAlerts,
          },
          include: { category: { select: { isArchived: true } } },
        });
        created++;
        if (range.endDate <= today) queue.push(next);
      }
      return queue.length > 0;
    },
    { timeout: 15000 },
  );
}
