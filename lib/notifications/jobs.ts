import "server-only";
import { formatInTimeZone } from "date-fns-tz";
import { subDays } from "date-fns";
import { UTCDate } from "@date-fns/utc";
import { prisma } from "@/lib/prisma";
import { getBudgetSnapshot } from "@/lib/queries/budgets";
import { budgetAtThreshold, periodDates, localBudgetBoundary } from "@/lib/budget";
import { enqueueNotification } from "./service";

export async function syncBudgetWarnings(userId: string, timeZone: string, now = new Date()) {
  const today = formatInTimeZone(now, timeZone, "yyyy-MM-dd");
  const snapshot = await getBudgetSnapshot(userId, timeZone, now.toISOString());
  const warnings = snapshot.rows.filter(
    (b) =>
      !b.isArchived &&
      b.startDate <= today &&
      b.endDate > today &&
      budgetAtThreshold(b.spent, b.limit, 80),
  );
  if (!warnings.length) return;
  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
    for (const b of warnings) {
      if (
        !(await tx.budget.findFirst({
          where: { id: b.id, userId, isArchived: false, version: b.version },
        }))
      )
        continue;
      await enqueueNotification(tx, userId, {
        kind: "BUDGET_WARNING",
        dedupeKey: `budget-warning/${b.id}`,
        title: "Budget at 80% or more",
        titleMy: "ဘတ်ဂျက် ၈၀% နှင့်အထက် သုံးပြီးပါပြီ",
        body: `${b.name}: ${b.percent}% · ${b.spent} / ${b.limit} ${b.currency}`,
        bodyMy: `${b.nameMy}: ${b.percent}% · ${b.spent} / ${b.limit} ${b.currency}`,
        href: "/budgets",
      });
    }
  });
}
async function summaries(
  user: { id: string; timeZone: string; currency: "MMK" | "USD" | "THB"; createdAt: Date },
  now: Date,
) {
  const today = formatInTimeZone(now, user.timeZone, "yyyy-MM-dd");
  for (const period of ["WEEKLY", "MONTHLY"] as const) {
    const current = periodDates(today, period);
    const lastDay = subDays(new UTCDate(`${current.startDate}T12:00:00Z`), 1)
      .toISOString()
      .slice(0, 10);
    const range = periodDates(lastDay, period),
      start = localBudgetBoundary(range.startDate, user.timeZone),
      end = localBudgetBoundary(range.endDate, user.timeZone);
    if (user.createdAt >= end) continue;
    const key = `${period}/${user.id}/${range.startDate}/${user.currency}`;
    if (await prisma.notification.findUnique({ where: { dedupeKey: key }, select: { id: true } }))
      continue;
    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${user.id} FOR UPDATE`;
      const sums = await tx.transaction.groupBy({
        by: ["type"],
        where: {
          userId: user.id,
          currency: user.currency,
          deletedAt: null,
          transferGroupId: null,
          date: { gte: start, lt: end },
        },
        _sum: { amount: true },
      });
      const income = sums.find((s) => s.type === "INCOME")?._sum.amount?.toFixed(2) ?? "0.00";
      const expense = sums.find((s) => s.type === "EXPENSE")?._sum.amount?.toFixed(2) ?? "0.00";
      await enqueueNotification(tx, user.id, {
        kind: period === "WEEKLY" ? "WEEKLY_SUMMARY" : "MONTHLY_SUMMARY",
        dedupeKey: key,
        title: period === "WEEKLY" ? "Weekly summary" : "Monthly summary",
        titleMy: period === "WEEKLY" ? "အပတ်စဉ် အနှစ်ချုပ်" : "လစဉ် အနှစ်ချုပ်",
        body: `${range.startDate} – ${lastDay}: Income ${income}, expense ${expense} ${user.currency}.`,
        bodyMy: `${range.startDate} – ${lastDay}: ဝင်ငွေ ${income}၊ အသုံးစရိတ် ${expense} ${user.currency}။`,
        href: `/reports?from=${range.startDate}&to=${lastDay}`,
      });
    });
  }
}
export async function runNotificationJobs(deadline: number, now = new Date()) {
  const id = "recurring-notifications";
  const state = await prisma.budgetCronState.upsert({ where: { id }, update: {}, create: { id } });
  const fetch = (cursor: string | null) =>
    prisma.user.findMany({
      where: {
        ...(cursor ? { id: { gt: cursor } } : {}),
        OR: [
          { transactions: { some: {} } },
          { budgets: { some: { isArchived: false } } },
          { recurringRules: { some: { deletedAt: null } } },
        ],
      },
      select: { id: true, currency: true, timeZone: true, createdAt: true },
      orderBy: { id: "asc" },
      take: 20,
    });
  let users = await fetch(state.cursor);
  if (!users.length && state.cursor) users = await fetch(null);
  let scanned = 0,
    failed = 0;
  for (const user of users) {
    if (Date.now() >= deadline) break;
    try {
      await syncBudgetWarnings(user.id, user.timeZone, now);
      await summaries(user, now);
    } catch {
      failed++;
    }
    scanned++;
    await prisma.budgetCronState.update({ where: { id }, data: { cursor: user.id } });
  }
  if (!users.length) await prisma.budgetCronState.update({ where: { id }, data: { cursor: null } });
  return { scanned, failed };
}
