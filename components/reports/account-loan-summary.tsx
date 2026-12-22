"use client";
import { HandCoins, Repeat2 } from "lucide-react";
import { useLanguage } from "@/components/auth/language";
import { formatCurrencyMoney } from "@/lib/currency-display";
import { panelClass } from "@/components/dashboard/ui";
import type { AccountLoanTotals } from "@/lib/queries/account-loan-totals";

export function AccountLoanSummary({ totals }: { totals: AccountLoanTotals }) {
  const { language } = useLanguage();
  const my = language === "my";
  if (!totals.length) return null;
  return (
    <section
      aria-label={my ? "Account ချေး/ပြန်ဆပ် စုစုပေါင်း" : "Account loan totals"}
      className="grid grid-cols-2 gap-3 sm:gap-4"
    >
      {(["LOAN", "REPAYMENT"] as const).map((type) => {
        const rows = (["MMK", "THB", "USD"] as const).flatMap((currency) =>
          totals.filter((row) => row.type === type && row.currency === currency),
        );
        if (!rows.length) return null;
        const loan = type === "LOAN";
        const title = loan
          ? my
            ? "Account ချေးပေးငွေစုစုပေါင်း"
            : "Account loans lent"
          : my
            ? "Account ပြန်ဆပ်ငွေစုစုပေါင်း"
            : "Account loan repayments";
        const Icon = loan ? HandCoins : Repeat2;
        return (
          <article
            key={type}
            aria-label={title}
            className={`${panelClass} report-panel min-w-0 p-4 sm:p-5`}
          >
            <div className="flex items-start justify-between gap-2">
              <h2 className="min-w-0 break-words text-xs font-medium leading-relaxed text-muted-foreground">
                {title}
              </h2>
              <span
                className={`shrink-0 rounded-full p-2 ${loan ? "bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300" : "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"}`}
              >
                <Icon size={16} aria-hidden="true" />
              </span>
            </div>
            <div className="mt-4 space-y-3">
              {rows.map((row) => (
                <p
                  key={row.currency}
                  className="break-words text-base font-semibold tabular-nums sm:text-xl"
                >
                  {formatCurrencyMoney(row.amount, row.currency, language)}
                </p>
              ))}
            </div>
          </article>
        );
      })}
    </section>
  );
}
