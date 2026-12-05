"use client";
import { formatCurrencyMoney as formatMoney } from "@/lib/currency-display";
import { Inbox } from "lucide-react";
import { localeFor } from "@/lib/dashboard/math";
import { formatMoney as accessibleMoney } from "@/lib/dashboard/math";
import type { Currency, CategoryLabel } from "@/lib/dashboard/types";
import { useDashboardLanguage } from "./messages";
import { useDisplayPreferences } from "@/components/settings/display-preferences";

export const panelClass =
  "min-w-0 rounded-2xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900";
export function MoneyText({ value, currency }: { value: string; currency: Currency }) {
  const { language } = useDashboardLanguage();
  return (
    <span title={currency}>
      <span aria-hidden="true">{formatMoney(value, currency, language)}</span>
      <span className="sr-only">{accessibleMoney(value, currency, language, "code")}</span>
    </span>
  );
}
export function CategoryName({ category }: { category: CategoryLabel }) {
  const { language } = useDashboardLanguage();
  return <>{language === "my" ? category.nameMy || category.name : category.name}</>;
}
export function SectionHeading({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="mb-5">
      <h2 className="text-base font-semibold leading-relaxed">{title}</h2>
      {hint && (
        <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{hint}</p>
      )}
    </div>
  );
}
export function EmptyState({ title, hint }: { title: string; hint: string }) {
  return (
    <div className="flex min-h-52 flex-col items-center justify-center px-5 py-8 text-center">
      <span className="mb-4 rounded-2xl bg-slate-50 p-3 text-emerald-700 dark:bg-slate-800 dark:text-emerald-400">
        <Inbox size={24} aria-hidden="true" />
      </span>
      <p className="text-sm font-medium leading-loose">{title}</p>
      <p className="mt-1 max-w-xs text-xs leading-loose text-slate-500 dark:text-slate-400">
        {hint}
      </p>
    </div>
  );
}
export function DateText({
  value,
  timeZone,
  monthOnly = false,
}: {
  value: string;
  timeZone: string;
  monthOnly?: boolean;
}) {
  const { language } = useDashboardLanguage();
  const display = useDisplayPreferences();
  if (!monthOnly) return <>{display.date(value, timeZone)}</>;
  return (
    <>
      {new Intl.DateTimeFormat(localeFor(language), {
        timeZone,
        month: "short",
        ...(monthOnly ? { year: "numeric" } : { day: "numeric" }),
      }).format(new Date(value))}
    </>
  );
}
