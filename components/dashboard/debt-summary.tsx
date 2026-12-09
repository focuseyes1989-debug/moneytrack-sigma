"use client";
import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight, ChevronRight } from "lucide-react";
import { useLanguage } from "@/components/auth/language";
import { formatCurrencyMoney } from "@/lib/currency-display";
import type { DebtTotals } from "@/lib/queries/debt-totals";

export function DebtSummary({ totals }: { totals: DebtTotals }) {
  const { language } = useLanguage();
  const my = language === "my";
  if (!totals.length) return null;
  return (
    <section
      aria-label={my ? "ကျန်အကြွေးစုစုပေါင်း" : "Outstanding debts"}
      className="grid grid-cols-2 gap-3 sm:gap-4"
    >
      {(["PAYABLE", "RECEIVABLE"] as const).map((type) => {
        const payable = type === "PAYABLE";
        const title = payable ? (my ? "ပေးရန်အကြွေး" : "To pay") : my ? "ရရန်အကြွေး" : "To receive";
        const rows = ["MMK", "THB", "USD"].flatMap((currency) =>
          totals.filter((row) => row.type === type && row.currency === currency),
        );
        if (!rows.length) return null;
        const count = rows.reduce((sum, row) => sum + row.count, 0);
        const Icon = payable ? ArrowUpRight : ArrowDownLeft;
        return (
          <Link
            key={type}
            href={`/debts?type=${type}&status=OPEN`}
            prefetch={false}
            aria-label={`${title} · ${my ? "အကြွေးစာရင်းကြည့်ရန်" : "View debts"}`}
            className="min-w-0 rounded-2xl border bg-card p-4 text-card-foreground shadow-sm transition-colors hover:border-emerald-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 sm:p-5"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-medium text-muted-foreground">{title}</h2>
              <span
                className={`rounded-full p-2 ${payable ? "bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-rose-300" : "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"}`}
              >
                <Icon size={16} aria-hidden="true" />
              </span>
            </div>
            <div className="mt-3 space-y-2">
              {rows.map((row) => (
                <p
                  key={row.currency}
                  className={`break-words text-base font-semibold tabular-nums sm:text-xl ${payable ? "text-rose-700 dark:text-rose-300" : "text-emerald-700 dark:text-emerald-300"}`}
                >
                  {formatCurrencyMoney(row.remaining, row.currency, language, "code")}
                </p>
              ))}
              {!rows.length && <p className="text-xl font-semibold">—</p>}
            </div>
            <p className="mt-3 flex items-center justify-between gap-1 text-xs text-muted-foreground">
              <span>
                {count
                  ? `${count} ${my ? "ကျန်အကြွေး" : "outstanding"}`
                  : my
                    ? "ကျန်အကြွေးမရှိပါ"
                    : "No outstanding debt"}
              </span>
              <ChevronRight size={14} className="shrink-0" aria-hidden="true" />
            </p>
          </Link>
        );
      })}
    </section>
  );
}
