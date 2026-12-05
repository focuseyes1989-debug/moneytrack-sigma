"use client";
import { currencyFlag } from "@/lib/currency-display";
import { ArrowDownLeft, ArrowUpRight, PiggyBank, Wallet } from "lucide-react";
import type { Currency, SummaryData } from "@/lib/dashboard/types";
import { localeFor, Money } from "@/lib/dashboard/math";
import { useDashboardLanguage } from "./messages";
import { MoneyText, panelClass } from "./ui";

export function SummaryCards({ rows }: { rows: { currency: Currency; data: SummaryData }[] }) {
  const { d, language } = useDashboardLanguage();
  const visibleRows = rows.filter(
    ({ currency, data }) =>
      currency === "MMK" ||
      data.count > 0 ||
      !new Money(data.currentBalance).isZero() ||
      !new Money(data.income).isZero() ||
      !new Money(data.expense).isZero(),
  );
  const cards = [
    {
      key: "income",
      label: d("monthIncome"),
      icon: ArrowDownLeft,
      tone: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
      hint: d("monthToDate"),
    },
    {
      key: "expense",
      label: d("monthExpense"),
      icon: ArrowUpRight,
      tone: "bg-orange-50 text-orange-700 dark:bg-orange-950 dark:text-orange-300",
      hint: d("monthToDate"),
    },
    {
      key: "balance",
      label: d("monthBalance"),
      icon: Wallet,
      tone: "bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300",
      hint: d("netIncome"),
    },
    {
      key: "savingsRate",
      label: d("savingsRate"),
      icon: PiggyBank,
      tone: "bg-violet-50 text-violet-700 dark:bg-violet-950 dark:text-violet-300",
      hint: visibleRows.every(({ data }) => data.savingsRate === null)
        ? d("noIncome")
        : d("savedIncome"),
    },
  ] as const;
  return (
    <section aria-label="Summary">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => (
          <article key={card.key} className={`${panelClass} p-5`}>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-medium leading-loose text-slate-500 dark:text-slate-400">
                {card.label}
              </h2>
              <span className={`rounded-xl p-2 ${card.tone}`}>
                <card.icon size={18} aria-hidden="true" />
              </span>
            </div>
            <div className="mt-4 space-y-3">
              {visibleRows.length === 0 && <p className="text-xl font-semibold">—</p>}
              {visibleRows.map(({ currency, data }) => (
                <div
                  key={currency}
                  role="group"
                  aria-label={currency}
                  className="min-w-0 border-b border-slate-100 pb-3 last:border-0 last:pb-0 dark:border-slate-800"
                >
                  <p className="break-words text-xl font-semibold tracking-tight tabular-nums">
                    {card.key !== "savingsRate" ? (
                      <MoneyText value={data[card.key]} currency={currency} />
                    ) : (
                      <>
                        <span className="mr-3 text-xs font-medium tracking-wide text-slate-500 dark:text-slate-400">
                          {currencyFlag(currency)}
                        </span>
                        {data.savingsRate === null
                          ? "—"
                          : new Intl.NumberFormat(localeFor(language), {
                              style: "percent",
                              maximumFractionDigits: 1,
                            }).format(Number(data.savingsRate) / 100)}
                      </>
                    )}
                  </p>
                </div>
              ))}
            </div>
            <p className="mt-3 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              {card.hint}
            </p>
          </article>
        ))}
      </div>
      {rows.every(({ data }) => data.count === 0) && (
        <p className="mt-3 text-xs leading-loose text-slate-500 dark:text-slate-400">
          {d("noActivity")}
        </p>
      )}
    </section>
  );
}
