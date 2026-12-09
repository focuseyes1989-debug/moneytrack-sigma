import type { Currency, DashboardContext } from "@/lib/dashboard/types";
import {
  getDashboardAccounts,
  getDashboardBudgets,
  getDashboardExpenses,
  getDashboardRecent,
  getDashboardSummary,
  getDashboardTrend,
} from "@/lib/queries/dashboard";
import { TopBar } from "./top-bar";
import { SummaryCards } from "./summary-cards";
import { TrendChart } from "./trend-chart";
import { ExpenseChart } from "./expense-chart";
import { RecentTransactions } from "./recent-transactions";
import { BudgetProgress } from "./budget-progress";
import { DebtSummary } from "./debt-summary";
import { getDebtTotals } from "@/lib/queries/debt-totals";

export async function DebtSummarySection({ ctx }: { ctx: DashboardContext }) {
  return <DebtSummary totals={await getDebtTotals(ctx.userId)} />;
}

export async function TopBarSection({ ctx }: { ctx: DashboardContext }) {
  return (
    <TopBar name={ctx.name} selected={!!ctx.accountId} accounts={await getDashboardAccounts(ctx)} />
  );
}
export async function SummarySection({
  ctx,
  currencies = [ctx.currency],
}: {
  ctx: DashboardContext;
  currencies?: Currency[];
}) {
  const rows = await Promise.all(
    currencies.map(async (currency) => ({
      currency,
      data: await getDashboardSummary({ ...ctx, currency }),
    })),
  );
  return <SummaryCards rows={rows} />;
}
const dashboardCurrencies: Currency[] = ["MMK", "THB", "USD"];
export async function TrendSection({ ctx }: { ctx: DashboardContext }) {
  const datasets = await Promise.all(
    dashboardCurrencies.map(async (currency) => ({
      currency,
      data: await getDashboardTrend({ ...ctx, currency }),
    })),
  );
  return <TrendChart datasets={datasets} userId={ctx.userId} preferredCurrency={ctx.currency} />;
}
export async function ExpensesSection({ ctx }: { ctx: DashboardContext }) {
  const datasets = await Promise.all(
    dashboardCurrencies.map(async (currency) => ({
      currency,
      data: await getDashboardExpenses({ ...ctx, currency }),
    })),
  );
  return <ExpenseChart datasets={datasets} userId={ctx.userId} preferredCurrency={ctx.currency} />;
}
export async function RecentSection({ ctx }: { ctx: DashboardContext }) {
  const datasets = await Promise.all(
    dashboardCurrencies.map(async (currency) => ({
      currency,
      data: await getDashboardRecent({ ...ctx, currency }),
    })),
  );
  return (
    <RecentTransactions
      datasets={datasets}
      userId={ctx.userId}
      preferredCurrency={ctx.currency}
      timeZone={ctx.timeZone}
    />
  );
}
export async function BudgetsSection({ ctx }: { ctx: DashboardContext }) {
  const datasets = await Promise.all(
    dashboardCurrencies.map(async (currency) => ({
      currency,
      data: await getDashboardBudgets({ ...ctx, currency }),
    })),
  );
  return (
    <BudgetProgress datasets={datasets} userId={ctx.userId} preferredCurrency={ctx.currency} />
  );
}
