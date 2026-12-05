"use client";
import { formatCurrencyMoney as formatMoney } from "@/lib/currency-display";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import type { BudgetStatus } from "@/lib/budgets/types";

import { useBudgetLanguage } from "./messages";
export function DashboardBudgetAlert({ budgets }: { budgets: BudgetStatus[] }) {
  const { t, language } = useBudgetLanguage();
  if (!budgets.length) return null;
  return (
    <aside
      role="status"
      className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-amber-950 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-100"
    >
      <div className="flex items-center gap-2">
        <AlertTriangle size={19} aria-hidden="true" />
        <h2 className="text-sm font-semibold leading-loose">{t("alert")}</h2>
      </div>
      <p className="mt-2 text-xs leading-loose">{t("alertHint")}</p>
      <ul className="mt-3 space-y-2">
        {budgets.slice(0, 3).map((budget) => (
          <li key={budget.id} className="text-xs leading-loose">
            {budget.categoryId ? (language === "my" ? budget.nameMy : budget.name) : t("overall")}:{" "}
            {budget.percent}% · {formatMoney(budget.spent, budget.currency, language)} /{" "}
            {formatMoney(budget.limit, budget.currency, language)}
          </li>
        ))}
      </ul>
      <Link
        href="/budgets"
        className="mt-3 inline-block text-xs font-semibold underline underline-offset-4"
      >
        {t("view")}
      </Link>
    </aside>
  );
}
