import "server-only";
import { categoryPath, categoryParentSelect } from "@/lib/categories/hierarchy";
import { cache } from "react";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getBudgetSnapshot } from "@/lib/queries/budgets";
import { Money } from "@/lib/dashboard/math";
import { dashboardPeriod, fillTrend, summaryTotals } from "@/lib/dashboard/math";
import type {
  ActionOptions,
  BudgetProgress,
  DashboardContext,
  ExpenseSlice,
  RecentTransaction,
  SummaryData,
  TrendPoint,
} from "@/lib/dashboard/types";

// React cache deduplicates within a server request; no shared financial-data cache.
export const getDashboardContext = cache(async (): Promise<DashboardContext> => {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!session.user.mfaVerified) redirect("/two-factor");
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      name: true,
      currency: true,
      language: true,
      timeZone: true,
    },
  });
  if (!user) redirect("/login");
  const now = new Date();
  return {
    userId: user.id,
    name: user.name ?? "",
    currency: user.currency,
    language: user.language,
    now,
    ...dashboardPeriod(now, user.timeZone),
  };
});

const dashboardSummary = cache(
  async (
    userId: string,
    currency: DashboardContext["currency"],
    monthStart: Date,
    now: Date,
  ): Promise<SummaryData> => {
    const [totals, accounts] = await Promise.all([
      prisma.transaction.groupBy({
        by: ["type"],
        where: {
          userId: userId,
          currency: currency,
          deletedAt: null,
          transferGroupId: null,
          date: { gte: monthStart, lte: now },
        },
        _sum: { amount: true },
        _count: { _all: true },
      }),
      prisma.financialAccount.aggregate({
        where: { userId: userId, currency: currency, isArchived: false },
        _sum: { balance: true },
      }),
    ]);
    const amount = (type: string) =>
      totals.find((row) => row.type === type)?._sum.amount?.toString() ?? "0";
    return {
      ...summaryTotals(amount("INCOME"), amount("EXPENSE")),
      currentBalance: accounts._sum.balance?.toFixed(2) ?? "0.00",
      count: totals.reduce((count, row) => count + row._count._all, 0),
    };
  },
);

export const getDashboardSummary = (ctx: DashboardContext) =>
  dashboardSummary(ctx.userId, ctx.currency, ctx.monthStart, ctx.now);

export async function getDashboardBalances(ctx: DashboardContext) {
  const currencies = ["MMK", "THB", "USD"] as const;
  const [accounts, history] = await Promise.all([
    prisma.financialAccount.groupBy({
      by: ["currency"],
      where: { userId: ctx.userId, isArchived: false },
      _sum: { balance: true },
    }),
    Promise.all(
      currencies.map((currency) =>
        prisma.transaction.findFirst({
          where: { userId: ctx.userId, currency, deletedAt: null, date: { lte: ctx.now } },
          select: { id: true },
        }),
      ),
    ),
  ]);
  return currencies.flatMap((currency, index) => {
    const balance =
      accounts.find((account) => account.currency === currency)?._sum.balance?.toFixed(2) ?? "0.00";
    return history[index] || !new Money(balance).isZero() ? [{ currency, balance }] : [];
  });
}

export async function getDashboardTrend(ctx: DashboardContext): Promise<TrendPoint[]> {
  const rows = await prisma.$queryRaw<{ month: string; type: string; amount: Prisma.Decimal }[]>`
    SELECT to_char("date" AT TIME ZONE ${ctx.timeZone}, 'YYYY-MM') AS month,
           "type"::text AS type, SUM("amount") AS amount
    FROM "Transaction"
    WHERE "userId" = ${ctx.userId} AND "currency" = ${ctx.currency}::"Currency"
      AND "deletedAt" IS NULL AND "transferGroupId" IS NULL
      AND "date" >= ${ctx.trendStart} AND "date" <= ${ctx.now}
    GROUP BY month, "type" ORDER BY month`;
  return fillTrend(
    ctx.months,
    rows.map((row) => ({ ...row, amount: row.amount.toFixed(2) })),
  );
}

export async function getDashboardExpenses(ctx: DashboardContext): Promise<ExpenseSlice[]> {
  const totals = await prisma.transaction.groupBy({
    by: ["categoryId"],
    where: {
      userId: ctx.userId,
      currency: ctx.currency,
      type: "EXPENSE",
      deletedAt: null,
      transferGroupId: null,
      date: { gte: ctx.monthStart, lte: ctx.now },
    },
    _sum: { amount: true },
    orderBy: { _sum: { amount: "desc" } },
  });
  const categories = await prisma.category.findMany({
    where: { userId: ctx.userId, id: { in: totals.map((row) => row.categoryId) } },
    select: {
      id: true,
      name: true,
      nameMy: true,
      icon: true,
      color: true,
      parent: { select: categoryParentSelect },
    },
  });
  return totals.flatMap((row) => {
    const category = categories.find((item) => item.id === row.categoryId);
    return category
      ? [{ ...categoryPath(category), amount: row._sum.amount?.toFixed(2) ?? "0.00" }]
      : [];
  });
}

export async function getDashboardRecent(ctx: DashboardContext): Promise<RecentTransaction[]> {
  const rows = await prisma.transaction.findMany({
    where: { userId: ctx.userId, currency: ctx.currency, deletedAt: null, date: { lte: ctx.now } },
    take: 10,
    orderBy: [{ date: "desc" }, { createdAt: "desc" }, { id: "desc" }],
    select: {
      id: true,
      amount: true,
      currency: true,
      type: true,
      note: true,
      date: true,
      transferGroupId: true,
      account: { select: { name: true } },
      category: {
        select: {
          name: true,
          nameMy: true,
          icon: true,
          color: true,
          parent: { select: categoryParentSelect },
        },
      },
    },
  });
  return rows.map((row) => ({
    ...row,
    amount: row.amount.toFixed(2),
    date: row.date.toISOString(),
    account: row.account.name,
    category: categoryPath(row.category),
    isTransfer: row.transferGroupId !== null,
  }));
}

export async function getDashboardBudgets(ctx: DashboardContext): Promise<BudgetProgress[]> {
  const data = await getBudgetSnapshot(ctx.userId, ctx.timeZone, ctx.now.toISOString());
  const seen = new Set<string>();
  return data.rows
    .filter(
      (row) =>
        !row.isArchived &&
        row.currency === ctx.currency &&
        row.startDate <= ctx.today &&
        row.endDate > ctx.today,
    )
    .sort((a, b) => new Money(b.spent).div(b.limit).cmp(new Money(a.spent).div(a.limit)))
    .filter((row) => {
      const key = row.categoryId ?? "overall";
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 3)
    .map((row) => ({
      id: row.id,
      name: row.name,
      nameMy: row.nameMy,
      icon: row.icon,
      color: null,
      amount: row.limit,
      spent: row.spent,
      percent: row.percent,
      startDate: row.startDate,
      endDate: row.endDate,
    }));
}

export async function getDashboardActionOptions(ctx: DashboardContext): Promise<ActionOptions> {
  const [accounts, categories] = await Promise.all([
    prisma.financialAccount.findMany({
      where: { userId: ctx.userId, isArchived: false },
      select: { id: true, name: true, currency: true },
      orderBy: [{ isDefault: "desc" }, { name: "asc" }],
    }),
    prisma.category.findMany({
      where: { userId: ctx.userId, isArchived: false },
      select: {
        id: true,
        parentId: true,
        name: true,
        nameMy: true,
        type: true,
        icon: true,
        color: true,
        parent: { select: categoryParentSelect },
      },
      orderBy: [{ position: "asc" }, { name: "asc" }],
    }),
  ]);
  return {
    accounts,
    categories: categories.map((category) => ({
      ...categoryPath(category),
      shortName: category.name,
      shortNameMy: category.nameMy,
    })),
  };
}
