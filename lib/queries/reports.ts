import "server-only";
import { categoryPath, categoryParentSelect } from "@/lib/categories/hierarchy";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { Prisma } from "@prisma/client";
import { formatInTimeZone } from "date-fns-tz";
import { prisma } from "@/lib/prisma";
import { Money } from "@/lib/dashboard/math";
import { resolveReportRange, reportFilterSchema } from "@/lib/reports/range";
import { dayKeys, monthKeys, percentChange } from "@/lib/reports/math";
import type { ReportData, ReportTransaction } from "@/lib/reports/types";
import { transactionUser } from "@/lib/transactions/access";
import { TransactionError } from "@/lib/transactions/errors";
import type { Currency } from "@/lib/dashboard/types";

export const reportUser = cache(async () => {
  const user = await transactionUser();
  const versions = await prisma.user.findUnique({
    where: { id: user.id },
    select: { reportVersion: true, categoryOrderVersion: true },
  });
  if (!versions) throw new TransactionError("unauthorized", 401);
  return { ...user, ...versions };
});

type QueryScope = {
  userId: string;
  currency: Currency;
  timeZone: string;
  from: string;
  to: string;
  previousFrom: string;
  previousTo: string;
  days: number;
};
// Versions and minute are explicit cache-key arguments. Authorization is outside
// the cache; every DB filter still scopes to the authenticated user's ID.
const cachedReport = unstable_cache(
  async (
    scope: QueryScope,
    _revision: number,
    _metadataRevision: number,
    _minute: number,
  ): Promise<Omit<ReportData, "range">> => {
    const now = new Date();
    const current = resolveReportRange(
      { preset: "custom", from: scope.from, to: scope.to, format: "json" },
      scope.to,
      scope.timeZone,
    );
    const base = {
      userId: scope.userId,
      currency: scope.currency,
      deletedAt: null,
      transferGroupId: null,
    } satisfies Prisma.TransactionWhereInput;
    const where = { ...base, date: { gte: current.start, lt: current.end, lte: now } };
    const previous = { ...base, date: { gte: current.previousStart, lt: current.previousEnd } };
    const txSelect = {
      id: true,
      type: true,
      amount: true,
      date: true,
      note: true,
      category: { select: { name: true, nameMy: true, parent: { select: categoryParentSelect } } },
      account: { select: { name: true } },
    } satisfies Prisma.TransactionSelect;
    return prisma.$transaction(
      async (tx) => {
        const [
          totals,
          prior,
          categories,
          priorCategories,
          accounts,
          categoryNames,
          accountNames,
          top,
          biggest,
          monthly,
          daily,
        ] = await Promise.all([
          tx.transaction.groupBy({
            by: ["type"],
            where,
            _sum: { amount: true },
            _count: { _all: true },
            _max: { amount: true },
          }),
          tx.transaction.groupBy({
            by: ["type"],
            where: previous,
            _sum: { amount: true },
            _max: { amount: true },
          }),
          tx.transaction.groupBy({
            by: ["categoryId"],
            where: { ...where, type: "EXPENSE" },
            _sum: { amount: true },
            _count: { _all: true },
            orderBy: { _sum: { amount: "desc" } },
          }),
          tx.transaction.groupBy({
            by: ["categoryId"],
            where: { ...previous, type: "EXPENSE" },
            _sum: { amount: true },
          }),
          tx.transaction.groupBy({
            by: ["accountId", "type"],
            where,
            _sum: { amount: true },
            _count: { _all: true },
          }),
          tx.category.findMany({
            where: { userId: scope.userId },
            select: {
              id: true,
              name: true,
              nameMy: true,
              color: true,
              icon: true,
              parentId: true,
              parent: { select: categoryParentSelect },
            },
          }),
          tx.financialAccount.findMany({
            where: { userId: scope.userId, currency: scope.currency },
            select: { id: true, name: true },
          }),
          tx.transaction.findMany({
            where,
            select: txSelect,
            take: 10,
            orderBy: [{ amount: "desc" }, { date: "desc" }, { id: "asc" }],
          }),
          tx.transaction.findFirst({
            where: { ...where, type: "EXPENSE" },
            select: txSelect,
            orderBy: [{ amount: "desc" }, { date: "desc" }, { id: "asc" }],
          }),
          tx.$queryRaw<
            { month: string; type: string; categoryId: string; amount: Prisma.Decimal }[]
          >`
        SELECT to_char(date AT TIME ZONE ${scope.timeZone}, 'YYYY-MM') AS month, type::text AS type, "categoryId", SUM(amount) AS amount
        FROM "Transaction" WHERE "userId" = ${scope.userId} AND currency = ${scope.currency}::"Currency"
          AND "deletedAt" IS NULL AND "transferGroupId" IS NULL AND date >= ${current.start} AND date < ${current.end} AND date <= ${now}
        GROUP BY month, type, "categoryId" ORDER BY month, "categoryId"`,
          tx.$queryRaw<{ day: string; amount: Prisma.Decimal }[]>`
        SELECT to_char(date AT TIME ZONE ${scope.timeZone}, 'YYYY-MM-DD') AS day, SUM(amount) AS amount
        FROM "Transaction" WHERE "userId" = ${scope.userId} AND currency = ${scope.currency}::"Currency"
          AND type = 'EXPENSE' AND "deletedAt" IS NULL AND "transferGroupId" IS NULL
          AND date >= ${current.start} AND date < ${current.end} AND date <= ${now} GROUP BY day ORDER BY day`,
        ]);
        const amount = (rows: typeof prior, type: string) =>
          rows.find((row) => row.type === type)?._sum.amount?.toFixed(2) ?? "0.00";
        const income = amount(totals, "INCOME"),
          expense = amount(totals, "EXPENSE");
        const net = new Money(income).minus(expense).toFixed(2),
          averageDaily = new Money(expense).div(scope.days).toFixed(2);
        const categoryRows = categories.map((row) => {
          const metadata = categoryNames.find((item) => item.id === row.categoryId)!;
          const value = row._sum.amount?.toFixed(2) ?? "0.00";
          return {
            ...categoryPath(metadata),
            amount: value,
            count: row._count._all,
            average: new Money(value).div(row._count._all).toFixed(2),
            percent: new Money(expense).gt(0)
              ? new Money(value).div(expense).times(100).toFixed(2)
              : "0.00",
            previousAmount:
              priorCategories
                .find((item) => item.categoryId === row.categoryId)
                ?._sum.amount?.toFixed(2) ?? "0.00",
          };
        });
        const mapped = (row: NonNullable<typeof biggest>): ReportTransaction => ({
          id: row.id,
          type: row.type,
          amount: row.amount.toFixed(2),
          date: formatInTimeZone(row.date, scope.timeZone, "yyyy-MM-dd"),
          category: categoryPath(row.category).name,
          categoryMy: categoryPath(row.category).nameMy,
          account: row.account.name,
          note: row.note ?? "",
        });
        const previousIncome = amount(prior, "INCOME"),
          previousExpense = amount(prior, "EXPENSE");
        const previousNet = new Money(previousIncome).minus(previousExpense).toFixed(2),
          previousDaily = new Money(previousExpense).div(scope.days).toFixed(2);
        const comparison = (value: string, priorValue: string) => ({
          previous: priorValue,
          change: percentChange(value, priorValue),
        });
        const keys = monthKeys(scope.from, scope.to);
        return {
          generatedAt: now.toISOString(),
          summary: {
            income,
            expense,
            net,
            averageDaily,
            count: totals.reduce((sum, row) => sum + row._count._all, 0),
            topCategory: categoryRows[0] ?? null,
            biggestExpense: biggest ? mapped(biggest) : null,
          },
          comparison: {
            income: comparison(income, previousIncome),
            expense: comparison(expense, previousExpense),
            net: comparison(net, previousNet),
            averageDaily: comparison(averageDaily, previousDaily),
            topCategory: comparison(
              categoryRows[0]?.amount ?? "0",
              categoryRows[0]?.previousAmount ?? "0",
            ),
            biggestExpense: comparison(
              biggest?.amount.toString() ?? "0",
              prior.find((row) => row.type === "EXPENSE")?._max.amount?.toString() ?? "0",
            ),
          },
          categories: categoryRows,
          categoryGroups: categoryNames
            .filter((group) => categoryNames.some((child) => child.parentId === group.id))
            .flatMap((group) => {
              const members = categoryRows.filter(
                (row) => row.id === group.id || row.parentId === group.id,
              );
              const count = members.reduce((sum, row) => sum + row.count, 0);
              if (!count) return [];
              const value = members.reduce((sum, row) => sum.plus(row.amount), new Money(0));
              return [
                {
                  ...group,
                  amount: value.toFixed(2),
                  count,
                  average: value.div(count).toFixed(2),
                  percent: new Money(expense).gt(0)
                    ? value.div(expense).times(100).toFixed(2)
                    : "0.00",
                  previousAmount: priorCategories
                    .filter(
                      (row) =>
                        row.categoryId === group.id ||
                        categoryNames.some(
                          (child) => child.id === row.categoryId && child.parentId === group.id,
                        ),
                    )
                    .reduce(
                      (sum, row) => sum.plus(row._sum.amount?.toString() ?? "0"),
                      new Money(0),
                    )
                    .toFixed(2),
                },
              ];
            }),
          accounts: accountNames.flatMap((account) => {
            const rows = accounts.filter((row) => row.accountId === account.id);
            if (!rows.length) return [];
            const incoming =
              rows.find((row) => row.type === "INCOME")?._sum.amount?.toFixed(2) ?? "0.00";
            const outgoing =
              rows.find((row) => row.type === "EXPENSE")?._sum.amount?.toFixed(2) ?? "0.00";
            return [
              {
                id: account.id,
                name: account.name,
                income: incoming,
                expense: outgoing,
                net: new Money(incoming).minus(outgoing).toFixed(2),
                count: rows.reduce((sum, row) => sum + row._count._all, 0),
              },
            ];
          }),
          transactions: top.map(mapped),
          monthly: keys.map((month) => ({
            month,
            income: monthly
              .filter((row) => row.month === month && row.type === "INCOME")
              .reduce((sum, row) => sum.plus(row.amount.toString()), new Money(0))
              .toFixed(2),
            expense: monthly
              .filter((row) => row.month === month && row.type === "EXPENSE")
              .reduce((sum, row) => sum.plus(row.amount.toString()), new Money(0))
              .toFixed(2),
          })),
          daily: dayKeys(scope.from, scope.to).map((day) => ({
            date: day,
            expense: daily.find((row) => row.day === day)?.amount.toFixed(2) ?? "0.00",
          })),
          categoryTrends: keys.map((month) => ({
            month,
            values: Object.fromEntries(
              monthly
                .filter((row) => row.month === month && row.type === "EXPENSE")
                .map((row) => [row.categoryId, row.amount.toFixed(2)]),
            ),
          })),
        };
      },
      { isolationLevel: "RepeatableRead", timeout: 20000 },
    );
  },
  ["moneytrack-reports-v2-category-groups"],
  { revalidate: 60 },
);

export async function getReportData(
  user: Awaited<ReturnType<typeof reportUser>>,
  input: unknown,
): Promise<ReportData> {
  const parsed = reportFilterSchema.safeParse(input);
  if (!parsed.success) throw new TransactionError("invalidRange");
  const filters = parsed.data;
  let range: ReturnType<typeof resolveReportRange>;
  try {
    range = resolveReportRange(filters, user.today, user.timeZone);
  } catch {
    throw new TransactionError("invalidRange");
  }
  const currency = filters.currency ?? user.currency;
  const { from, to, previousFrom, previousTo, days } = range;
  const data = await cachedReport(
    {
      userId: user.id,
      currency,
      timeZone: user.timeZone,
      from,
      to,
      previousFrom,
      previousTo,
      days,
    },
    user.reportVersion,
    user.categoryOrderVersion,
    Math.floor(Date.now() / 60000),
  );
  return {
    ...data,
    range: {
      from,
      to,
      previousFrom,
      previousTo,
      days,
      timeZone: user.timeZone,
      currency,
      preset: filters.preset,
    },
  };
}
