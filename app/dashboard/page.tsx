import { selectedCurrencies, reportCurrencies } from "@/lib/currency-selection";
import { Suspense } from "react";
import { getDashboardContext } from "@/lib/queries/dashboard";
import {
  TopBarSection,
  SummarySection,
  TrendSection,
  ExpensesSection,
  RecentSection,
  BudgetsSection,
} from "@/components/dashboard/sections";
import { SectionSkeleton, SummarySkeleton, TopBarSkeleton } from "@/components/dashboard/skeletons";
import { QuickActions } from "@/components/dashboard/quick-entry";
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
      getCategoryTotals({ ...ctx, id: ctx.userId }, { ...params, currency }),
    ),
  );
  return (
    <CategoryTotals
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
  const ctx = await getDashboardContext();
  const params = await searchParams;
  const currencies = selectedCurrencies(params.currency, ctx.currency);
  return (
    <>
      <Suspense fallback={<TopBarSkeleton />}>
        <TopBarSection ctx={ctx} />
      </Suspense>
      <div className="space-y-6">
        <Suspense
          fallback={
            <div
              className="h-12 animate-pulse rounded-xl bg-slate-200/60 dark:bg-slate-800"
              aria-hidden="true"
            />
          }
        >
          <DashboardBudgetAlertSection ctx={ctx} />
        </Suspense>
        <Suspense fallback={<SummarySkeleton />}>
          <SummarySection ctx={ctx} currencies={currencies} />
        </Suspense>
        <Suspense fallback={<SectionSkeleton list />}>
          <CategoryTotalsSection ctx={ctx} params={params} />
        </Suspense>
        <section
          aria-label="Overview charts"
          className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3"
        >
          <div className="min-w-0 lg:col-span-2">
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
          <div className="min-w-0 lg:col-span-2">
            <Suspense fallback={<SectionSkeleton list />}>
              <RecentSection ctx={ctx} />
            </Suspense>
          </div>
          <Suspense fallback={<SectionSkeleton list />}>
            <BudgetsSection ctx={ctx} />
          </Suspense>
        </section>
        <QuickActions />
        <Suspense fallback={<SectionSkeleton list />}>
          <UpcomingSection ctx={ctx} />
        </Suspense>
      </div>
    </>
  );
}
