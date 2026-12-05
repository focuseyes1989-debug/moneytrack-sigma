"use client";
import { useOverviewCurrency } from "./use-overview-currency";
import { ChartCurrencySelect } from "./chart-currency-select";
import type { BudgetProgress as BudgetData, Currency } from "@/lib/dashboard/types";
import { budgetState } from "@/lib/budget";
import { Money, localeFor } from "@/lib/dashboard/math";
import { useDashboardLanguage } from "./messages";
import { CategoryName, EmptyState, MoneyText, SectionHeading, panelClass } from "./ui";

export function BudgetProgress({
  datasets,
  preferredCurrency,
  userId,
}: {
  datasets: { currency: Currency; data: BudgetData[] }[];
  preferredCurrency: Currency;
  userId: string;
}) {
  const available = datasets.filter((item) => item.data.length > 0);
  const [selected, setSelected] = useOverviewCurrency(userId, "budgets", preferredCurrency);
  const current = available.find((item) => item.currency === selected) ?? available[0];
  const data = current?.data ?? [];
  const currency = current?.currency ?? preferredCurrency;
  const { d, language } = useDashboardLanguage();
  return (
    <section aria-label={d("budgets")} className={`${panelClass} min-w-0 p-5 sm:p-6`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <SectionHeading title={d("budgets")} hint={d("closestLimit")} />
        <ChartCurrencySelect
          title={d("budgets")}
          currencies={available.map((item) => item.currency)}
          value={currency}
          onChange={setSelected}
        />
      </div>
      {data.length === 0 ? (
        <EmptyState title={d("noBudgets")} hint={d("noBudgetsHint")} />
      ) : (
        <ul className="space-y-6">
          {data.map((budget) => {
            const percent = Number(budget.percent);
            const state = budgetState(budget.spent, budget.amount);
            const over = new Money(budget.spent).gt(budget.amount);
            return (
              <li key={budget.id}>
                <div className="flex items-start justify-between gap-3 text-sm">
                  <h3 className="font-medium leading-loose">
                    <CategoryName category={budget} />
                  </h3>
                  <span
                    className={`shrink-0 text-xs font-semibold ${state === "red" ? "text-red-600 dark:text-red-400" : state === "amber" ? "text-amber-600 dark:text-amber-400" : "text-emerald-700 dark:text-emerald-400"}`}
                  >
                    {new Intl.NumberFormat(localeFor(language), {
                      style: "percent",
                      maximumFractionDigits: 1,
                    }).format(percent / 100)}
                  </span>
                </div>
                <progress
                  max={100}
                  value={Math.min(100, Math.max(0, percent))}
                  aria-label={language === "my" ? budget.nameMy : budget.name}
                  className={`budget-bar my-2 h-2 w-full ${state === "red" ? "text-red-500" : state === "amber" ? "text-amber-500" : "text-emerald-600"}`}
                />
                <p className="break-words text-xs leading-loose text-slate-500 dark:text-slate-400">
                  <MoneyText value={budget.spent} currency={currency} /> /{" "}
                  <MoneyText value={budget.amount} currency={currency} />
                </p>
                <p
                  className={`mt-1 text-xs leading-loose ${over ? "text-red-600 dark:text-red-400" : "text-slate-500 dark:text-slate-400"}`}
                >
                  {over ? (
                    d("overBudget")
                  ) : (
                    <>
                      <MoneyText
                        value={new Money(budget.amount).minus(budget.spent).toFixed(2)}
                        currency={currency}
                      />{" "}
                      {d("left")}
                    </>
                  )}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
