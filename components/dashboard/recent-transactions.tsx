"use client";
import Link from "next/link";
import { HandCoins } from "lucide-react";
import { useOverviewCurrency } from "./use-overview-currency";
import { ChartCurrencySelect } from "./chart-currency-select";
import type { RecentTransaction, Currency } from "@/lib/dashboard/types";
import { useDashboardLanguage } from "./messages";
import { CategoryIcon } from "./category-icon";
import { CategoryName, DateText, EmptyState, MoneyText, SectionHeading, panelClass } from "./ui";

export function RecentTransactions({
  datasets,
  preferredCurrency,
  userId,
  timeZone,
}: {
  datasets: { currency: Currency; data: RecentTransaction[] }[];
  preferredCurrency: Currency;
  userId: string;
  timeZone: string;
}) {
  const available = datasets.filter((item) => item.data.length > 0);
  const [selected, setSelected] = useOverviewCurrency(userId, "recent", preferredCurrency);
  const current = available.find((item) => item.currency === selected) ?? available[0];
  const data = current?.data ?? [];
  const currency = current?.currency ?? preferredCurrency;
  const { d } = useDashboardLanguage();
  return (
    <section aria-label={d("recent")} className={`${panelClass} min-w-0 p-5 sm:p-6`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <SectionHeading title={d("recent")} hint={d("latestTen")} />
        <ChartCurrencySelect
          title={d("recent")}
          currencies={available.map((item) => item.currency)}
          value={currency}
          onChange={setSelected}
        />
      </div>
      {data.length === 0 ? (
        <EmptyState title={d("noTransactions")} hint={d("firstEntry")} />
      ) : (
        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {data.map((row) => (
            <li key={row.id} className="py-4 first:pt-0 last:pb-0">
              <Link
                href={
                  row.loanId
                    ? `/debts?view=accounts&status=ALL#loan-${row.loanId}`
                    : row.debtId
                      ? `/debts?type=${row.debtKind}&status=ALL#debt-${row.debtId}`
                      : `/transactions/${row.id}`
                }
                prefetch={false}
                className="flex min-w-0 items-center gap-3 rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-700"
              >
                <span
                  className={`shrink-0 rounded-xl p-2.5 ${row.isTransfer || row.debtId || row.loanId ? "bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300" : row.type === "INCOME" ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300" : "bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-rose-300"}`}
                >
                  {row.debtId || row.loanId ? (
                    <HandCoins size={18} aria-hidden="true" />
                  ) : (
                    <CategoryIcon icon={row.category.icon} transfer={row.isTransfer} />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium leading-loose">
                    {row.isTransfer ? (
                      d(row.type === "INCOME" ? "transferIncome" : "transferExpense")
                    ) : (
                      <CategoryName category={row.category} />
                    )}
                  </p>
                  {row.debtKind && (
                    <p className="text-xs font-medium leading-relaxed text-blue-700 dark:text-blue-300">
                      {d(row.debtKind === "PAYABLE" ? "debtPayment" : "debtCollection")}
                    </p>
                  )}
                  {row.loanKind && (
                    <p className="text-xs font-medium leading-relaxed text-blue-700 dark:text-blue-300">
                      {d(row.loanKind === "ACCOUNT_LOAN" ? "accountLoan" : "accountRepayment")}
                    </p>
                  )}
                  <p className="truncate text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                    {row.note || row.account}
                  </p>
                </div>
                <div className="max-w-[55%] text-right">
                  <p
                    className={`inline-flex max-w-full items-baseline justify-end gap-x-1.5 break-words text-sm font-semibold tabular-nums ${row.type === "INCOME" ? "text-emerald-700 dark:text-emerald-400" : "text-rose-700 dark:text-rose-400"}`}
                  >
                    <span className="shrink-0">{row.type === "INCOME" ? "+" : "−"}</span>
                    <span className="min-w-0">
                      <MoneyText value={row.amount} currency={row.currency} />
                    </span>
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    <DateText value={row.date} timeZone={timeZone} />
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
