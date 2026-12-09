import { prisma } from "@/lib/prisma";
import { AccountTabs } from "@/components/dashboard/account-tabs";
import { restoreDateRange } from "@/lib/restore-date-range";
import { selectedCurrencies, reportCurrencies } from "@/lib/currency-selection";
import { Suspense } from "react";
import { getDashboardContext } from "@/lib/queries/dashboard";
import {
  TopBarSection,
  SummarySection,
  DebtSummarySection,
  TrendSection,
  ExpensesSection,
  RecentSection,
  BudgetsSection,
} from "@/components/dashboard/sections";
import { SectionSkeleton, SummarySkeleton, TopBarSkeleton } from "@/components/dashboard/skeletons";
import { DashboardBudgetAlertSection } from "@/components/budgets/dashboard-alert-section";
import { UpcomingSection } from "@/components/recurring/upcoming";

import { getCategoryTotals } from "@/lib/queries/category-totals";
import { CategoryTotals } from "@/components/categories/category-totals";

async function CategoryTotalsSection({
  ctx,
  params,
}: {
  ctx: Awaited<ReturnType<typeof getDashboardContext>>;
  params: Record<string, string | string[] | undefined>;
}) {
  const currencies = reportCurrencies(params.currency, ctx.currency);
  const totals = await Promise.all(
    currencies.map((currency) =>
      getCategoryTotals({ ...ctx, id: ctx.userId }, { ...params, currency }, ctx.accountId),
    ),
  );
  return (
    <CategoryTotals
      accountId={ctx.accountId}
      userId={ctx.userId}
      key={JSON.stringify(
        totals.map(({ currency, from, to, preset }) => ({ currency, from, to, preset })),
      )}
      datasets={totals}
      filterCurrency={typeof params.currency === "string" ? params.currency : "all"}
    />
  );
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const baseCtx = await getDashboardContext();
  const params = await searchParams;
  await restoreDateRange(baseCtx.userId, "/dashboard", params);
  const accounts = await prisma.financialAccount.findMany({
    where: { userId: baseCtx.userId, isArchived: false },
    select: { id: true, name: true, currency: true, type: true },
    orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }, { id: "asc" }],
  });
  const account = accounts.find((row) => row.id === params.account);
  const ctx = {
    ...baseCtx,
    accountId: account?.id,
    currency: account?.currency ?? baseCtx.currency,
  };
  const currencies = account
    ? [account.currency]
    : selectedCurrencies(params.currency, ctx.currency);
  return (
    <>
      <AccountTabs accounts={accounts} selected={account?.id} />
      <Suspense fallback={<TopBarSkeleton />}>
        <TopBarSection ctx={ctx} />
      </Suspense>
      <div key={account?.id ?? "all"} className="space-y-6">
        <Suspense
          fallback={
            <div
              className="h-12 animate-pulse rounded-xl bg-slate-200/60 dark:bg-slate-800"
              aria-hidden="true"
            />
          }
        >
          {!account && <DashboardBudgetAlertSection ctx={ctx} />}
        </Suspense>
        <Suspense fallback={<SummarySkeleton />}>
          <SummarySection ctx={ctx} currencies={currencies} />
        </Suspense>
        <Suspense
          fallback={
            <div className="grid grid-cols-2 gap-3" aria-hidden="true">
              <div className="h-36 animate-pulse rounded-2xl bg-muted" />
              <div className="h-36 animate-pulse rounded-2xl bg-muted" />
            </div>
          }
        >
          {!account && <DebtSummarySection ctx={ctx} />}
        </Suspense>
        <Suspense fallback={<SectionSkeleton list />}>
          <CategoryTotalsSection ctx={ctx} params={params} />
        </Suspense>
        <section
          aria-label="Overview charts"
          className="grid grid-cols-1 gap-6 lg:grid-cols-2 xl:grid-cols-3"
        >
          <div className="min-w-0 xl:col-span-2">
            <Suspense fallback={<SectionSkeleton />}>
              <TrendSection ctx={ctx} />
            </Suspense>
          </div>
          <Suspense fallback={<SectionSkeleton />}>
            <ExpensesSection ctx={ctx} />
          </Suspense>
        </section>
        <section
          aria-label="Overview activity"
          className="grid grid-cols-1 items-start gap-6 md:grid-cols-2 lg:grid-cols-3"
        >
          <div className="min-w-0 xl:col-span-2">
            <Suspense fallback={<SectionSkeleton list />}>
              <RecentSection ctx={ctx} />
            </Suspense>
          </div>
          <Suspense fallback={<SectionSkeleton list />}>
            {!account && <BudgetsSection ctx={ctx} />}
          </Suspense>
        </section>
        <Suspense fallback={<SectionSkeleton list />}>
          {!account && <UpcomingSection ctx={ctx} />}
        </Suspense>
      </div>
    </>
  );
}
