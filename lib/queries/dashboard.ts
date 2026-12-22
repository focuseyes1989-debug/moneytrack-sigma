import "server-only";
import { categoryPath, categoryParentSelect } from "@/lib/categories/hierarchy";
import { cache } from "react";
import { formatInTimeZone } from "date-fns-tz";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { mapDebtPayment, paymentInclude } from "@/lib/transactions/ledger";
import {
  loanLedgerInclude,
  loanPaymentLedgerInclude,
  mapAccountLoanEvent,
} from "@/lib/transactions/account-loan-ledger";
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
    accountId?: string,
    shop?: string,
  ): Promise<SummaryData> => {
    const [totals, accounts] = await Promise.all([
      prisma.transaction.groupBy({
        by: ["type"],
        where: {
          userId: userId,
          accountId,
          ...(shop ? { account: { shop } } : {}),
          currency: currency,
          deletedAt: null,
          ...(accountId
            ? { OR: [{ transferGroupId: null }, { type: "INCOME" as const }] }
            : { transferGroupId: null }),
          date: { gte: monthStart, lte: now },
        },
        _sum: { amount: true },
        _count: { _all: true },
      }),
      prisma.financialAccount.aggregate({
        where: {
          userId: userId,
          id: accountId,
          ...(shop ? { shop } : {}),
          currency: currency,
          isArchived: false,
        },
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
  dashboardSummary(ctx.userId, ctx.currency, ctx.monthStart, ctx.now, ctx.accountId, ctx.shop);

export async function getDashboardAccounts(ctx: DashboardContext) {
  const accounts = await prisma.financialAccount.findMany({
    where: {
      userId: ctx.userId,
      id: ctx.accountId,
      ...(ctx.shop ? { shop: ctx.shop } : {}),
      balance: { not: 0 },
    },
    select: {
      id: true,
      name: true,
      type: true,
      currency: true,
      balance: true,
      isArchived: true,
      shop: true,
    },
    orderBy: [{ isArchived: "asc" }, { isDefault: "desc" }, { createdAt: "asc" }, { id: "asc" }],
  });
  return accounts.map((account) => ({ ...account, balance: account.balance.toFixed(2) }));
}

export async function getDashboardTrend(ctx: DashboardContext): Promise<TrendPoint[]> {
  const rows = await prisma.$queryRaw<{ month: string; type: string; amount: Prisma.Decimal }[]>`
    SELECT to_char("date" AT TIME ZONE ${ctx.timeZone}, 'YYYY-MM') AS month,
           "type"::text AS type, SUM("amount") AS amount
    FROM "Transaction"
    WHERE "userId" = ${ctx.userId} AND "currency" = ${ctx.currency}::"Currency"
      ${ctx.shop ? Prisma.sql`AND "accountId" IN (SELECT id FROM "FinancialAccount" WHERE "userId"=${ctx.userId} AND shop=${ctx.shop})` : Prisma.empty}
      ${ctx.accountId ? Prisma.sql`AND "accountId" = ${ctx.accountId}` : Prisma.empty}
      AND "deletedAt" IS NULL
      ${ctx.accountId ? Prisma.sql`AND ("transferGroupId" IS NULL OR "type" = 'INCOME')` : Prisma.sql`AND "transferGroupId" IS NULL`}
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
      accountId: ctx.accountId,
      ...(ctx.shop ? { account: { shop: ctx.shop } } : {}),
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
  // At most ten events per source; expand loan cash-flow legs before the shared last ten.
  const [rows, payments, loans, loanPayments] = await prisma.$transaction(
    [
      prisma.transaction.findMany({
        where: {
          userId: ctx.userId,
          accountId: ctx.accountId,
          ...(ctx.shop ? { account: { shop: ctx.shop } } : {}),
          currency: ctx.currency,
          deletedAt: null,
          date: { lte: ctx.now },
        },
        take: 10,
        orderBy: [{ date: "desc" }, { createdAt: "desc" }, { id: "desc" }],
        select: {
          id: true,
          amount: true,
          currency: true,
          type: true,
          note: true,
          date: true,
          createdAt: true,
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
      }),
      prisma.debtPayment.findMany({
        where: {
          userId: ctx.userId,
          accountId: ctx.accountId,
          ...(ctx.shop ? { account: { shop: ctx.shop } } : {}),
          currency: ctx.currency,
          voidedAt: null,
          date: { lte: new Date(`${ctx.today}T00:00:00Z`) },
          debt: { userId: ctx.userId, deletedAt: null },
        },
        take: 10,
        orderBy: [{ date: "desc" }, { createdAt: "desc" }, { id: "desc" }],
        include: paymentInclude,
      }),
      prisma.accountLoan.findMany({
        where: {
          userId: ctx.userId,
          currency: ctx.currency,
          cancelledAt: null,
          date: { lte: new Date(`${ctx.today}T00:00:00Z`) },
          ...(ctx.shop
            ? { OR: [{ lender: { shop: ctx.shop } }, { borrower: { shop: ctx.shop } }] }
            : {}),
          ...(ctx.accountId
            ? { OR: [{ lenderAccountId: ctx.accountId }, { borrowerAccountId: ctx.accountId }] }
            : {}),
        },
        take: 10,
        orderBy: [{ date: "desc" }, { createdAt: "desc" }, { id: "desc" }],
        include: loanLedgerInclude,
      }),
      prisma.accountLoanPayment.findMany({
        where: {
          userId: ctx.userId,
          voidedAt: null,
          date: { lte: new Date(`${ctx.today}T00:00:00Z`) },
          loan: {
            userId: ctx.userId,
            currency: ctx.currency,
            cancelledAt: null,
            ...(ctx.shop
              ? { OR: [{ lender: { shop: ctx.shop } }, { borrower: { shop: ctx.shop } }] }
              : {}),
            ...(ctx.accountId
              ? { OR: [{ lenderAccountId: ctx.accountId }, { borrowerAccountId: ctx.accountId }] }
              : {}),
          },
        },
        take: 10,
        orderBy: [{ date: "desc" }, { createdAt: "desc" }, { id: "desc" }],
        include: loanPaymentLedgerInclude,
      }),
    ],
    { isolationLevel: "RepeatableRead" },
  );
  const normal = rows.map(({ createdAt, ...row }) => ({
    createdAt,
    data: {
      ...row,
      amount: row.amount.toFixed(2),
      date: row.date.toISOString(),
      account: row.account.name,
      category: categoryPath(row.category),
      isTransfer: row.transferGroupId !== null,
    } satisfies RecentTransaction,
  }));
  const debt = payments.map((row) => {
    const mapped = mapDebtPayment(row, ctx.timeZone);
    return {
      createdAt: row.createdAt,
      data: {
        id: mapped.id,
        amount: mapped.amount,
        currency: mapped.currency,
        type: mapped.type,
        note: mapped.note,
        date:
          formatInTimeZone(row.createdAt, ctx.timeZone, "yyyy-MM-dd") === mapped.localDate
            ? row.createdAt.toISOString()
            : mapped.date,
        account: mapped.accountName,
        category: mapped.category,
        isTransfer: false,
        debtId: row.debtId,
        debtKind: row.debt.type,
      } satisfies RecentTransaction,
    };
  });
  type Loan = Prisma.AccountLoanGetPayload<{ include: typeof loanLedgerInclude }>;
  const loanRows = (
    event: { id: string; date: Date; amount: Prisma.Decimal; note: string; createdAt: Date },
    loan: Loan,
    repayment: boolean,
  ) =>
    (["out", "in"] as const).flatMap((direction) => {
      const mapped = mapAccountLoanEvent(event, loan, repayment, direction, ctx.timeZone);
      if (ctx.accountId && mapped.accountId !== ctx.accountId) return [];
      if (ctx.shopAccountIds && !ctx.shopAccountIds.includes(mapped.accountId)) return [];
      return [
        {
          createdAt: event.createdAt,
          data: {
            id: mapped.id,
            amount: mapped.amount,
            currency: mapped.currency,
            type: mapped.type,
            note: mapped.note,
            date:
              formatInTimeZone(event.createdAt, ctx.timeZone, "yyyy-MM-dd") === mapped.localDate
                ? event.createdAt.toISOString()
                : mapped.date,
            account: mapped.accountName,
            category: mapped.category,
            isTransfer: false,
            loanId: loan.id,
            loanKind: repayment ? "ACCOUNT_REPAYMENT" : "ACCOUNT_LOAN",
          } satisfies RecentTransaction,
        },
      ];
    });
  const internal = [
    ...loans.flatMap((row) => loanRows(row, row, false)),
    ...loanPayments.flatMap((row) => loanRows(row, row.loan, true)),
  ];
  return [...normal, ...debt, ...internal]
    .sort(
      (a, b) =>
        Date.parse(b.data.date) - Date.parse(a.data.date) ||
        b.createdAt.getTime() - a.createdAt.getTime() ||
        b.data.id.localeCompare(a.data.id),
    )
    .slice(0, 10)
    .map((row) => row.data);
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
      select: { id: true, name: true, currency: true, shop: true },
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
