"use client";
import { ComboBox } from "@/components/ui/combo-box";
import { currencyOptionLabel } from "@/lib/currency-display";
import type { Currency } from "@/lib/dashboard/types";
import { useDashboardLanguage } from "./messages";

export function ChartCurrencySelect({
  title,
  currencies,
  value,
  onChange,
}: {
  title: string;
  currencies: Currency[];
  value: Currency;
  onChange: (value: Currency) => void;
}) {
  const { d } = useDashboardLanguage();
  if (!currencies.length) return null;
  return (
    <label className="block shrink-0 text-xs font-medium text-slate-500 dark:text-slate-400">
      {d("currency")}
      <ComboBox
        aria-label={`${title} · ${d("currency")}`}
        value={value}
        onChange={(event) => onChange(event.target.value as Currency)}
        className="mt-1 block h-11 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
      >
        {currencies.map((currency) => (
          <option key={currency} value={currency} aria-label={currency}>
            {currencyOptionLabel(currency)}
          </option>
        ))}
      </ComboBox>
    </label>
  );
}
