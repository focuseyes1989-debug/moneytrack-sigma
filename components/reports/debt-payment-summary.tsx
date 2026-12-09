"use client";
import { HandCoins } from "lucide-react";
import { useLanguage } from "@/components/auth/language";
import { formatCurrencyMoney } from "@/lib/currency-display";
import type { DebtPaymentTotals } from "@/lib/queries/debt-payment-totals";
import { panelClass } from "@/components/dashboard/ui";

export function DebtPaymentSummary({ totals }: { totals: DebtPaymentTotals }) {
  const { language } = useLanguage();
  const my = language === "my";
  if (!totals.length) return null;
  return (
    <section
      aria-label={my ? "အကြွေးပေးဆပ်/ပြန်ရ စုစုပေါင်း" : "Debt payment totals"}
      className="grid grid-cols-2 gap-3 sm:gap-4"
    >
      {(["PAYABLE", "RECEIVABLE"] as const).map((type) => {
        const rows = ["MMK", "THB", "USD"].flatMap((currency) =>
          totals.filter((row) => row.type === type && row.currency === currency),
        );
        if (!rows.length) return null;
        const payable = type === "PAYABLE";
        const title = payable
          ? my
            ? "အကြွေးပေးဆပ်ငွေစုစုပေါင်း"
            : "Debt payments"
          : my
            ? "အကြွေးပြန်ရငွေစုစုပေါင်း"
            : "Debt collections";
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
                className={`shrink-0 rounded-full p-2 ${payable ? "bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-rose-300" : "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"}`}
              >
                <HandCoins size={16} aria-hidden="true" />
              </span>
            </div>
            <div className="mt-4 space-y-3">
              {rows.map((row) => (
                <p
                  key={row.currency}
                  className={`break-words text-base font-semibold tabular-nums sm:text-xl ${payable ? "text-rose-700 dark:text-rose-300" : "text-emerald-700 dark:text-emerald-300"}`}
                >
                  {formatCurrencyMoney(row.amount, row.currency, language, "code")}
                </p>
              ))}
            </div>
          </article>
        );
      })}
    </section>
  );
}
