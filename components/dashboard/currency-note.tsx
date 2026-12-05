"use client";
import { currencyFlag } from "@/lib/currency-display";
import type { Currency } from "@/lib/dashboard/types";
import { useDashboardLanguage } from "./messages";
export function CurrencyNote({ currency }: { currency: Currency }) {
  const { d } = useDashboardLanguage();
  return (
    <p className="mt-3 text-xs leading-loose text-slate-500 dark:text-slate-400">
      {d("currencyNote")} <span className="font-semibold">{currencyFlag(currency)}</span>{" "}
      {d("currencyNoteEnd")}
    </p>
  );
}
