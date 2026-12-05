"use client";
import { formatCurrencyMoney as formatMoney, currencyFlag } from "@/lib/currency-display";
import { useLanguage } from "@/components/auth/language";
import type { Currency } from "@/lib/dashboard/types";

import { receivedAmount, reciprocalRate } from "@/lib/transactions/exchange";

export function TransferRate({
  from,
  to,
  amount,
  rate,
  inverse = false,
  onChange,
  className,
}: {
  from: Currency;
  to?: Currency;
  amount: string;
  rate: string;
  inverse?: boolean;
  onChange: (value: string, inverse: boolean) => void;
  className: string;
}) {
  const { language } = useLanguage();
  if (!to || from === to) return null;
  const inverseQuote = from === "MMK" && (to === "THB" || to === "USD");
  const quoteFrom = inverseQuote ? to : from;
  const quoteTo = inverseQuote ? from : to;
  // Convert the display of legacy rates, retaining the original value until edited.
  let displayRate = rate;
  if (rate && inverseQuote !== inverse) {
    try {
      displayRate = reciprocalRate(rate);
    } catch {
      displayRate = "";
    }
  }
  let preview = "—";
  try {
    preview = formatMoney(receivedAmount(amount, rate, inverse), to, language, "code");
  } catch {
    /* Incomplete input. */
  }
  const my = language === "my";
  return (
    <div className="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 dark:border-emerald-900 dark:bg-emerald-950/30">
      <label className="block text-sm font-medium">
        {my ? "ငွေလဲနှုန်း" : "Exchange rate"} · 1 {currencyFlag(quoteFrom)} = ?{" "}
        {currencyFlag(quoteTo)}
        <input
          name="exchangeRate"
          aria-label={my ? "ငွေလဲနှုန်း" : "Exchange rate"}
          inputMode="decimal"
          autoComplete="off"
          required
          value={displayRate}
          onChange={(e) => onChange(e.target.value, inverseQuote)}
          maxLength={49}
          placeholder={inverseQuote ? (to === "THB" ? "125" : "4000") : "0.008"}
          className={className}
        />
      </label>
      <input type="hidden" name="exchangeRateInverse" value={inverseQuote ? "true" : "false"} />
      <p className="text-xs text-slate-600 dark:text-slate-300">
        1 {currencyFlag(quoteFrom)} = {displayRate || "—"} {currencyFlag(quoteTo)}
      </p>
      <p
        role="status"
        aria-live="polite"
        className="text-sm font-semibold text-emerald-800 dark:text-emerald-200"
      >
        {my ? "လက်ခံရရှိမည့်ငွေ" : "Amount received"}: {preview}
      </p>
      <p className="text-xs text-slate-500 dark:text-slate-400">
        {my
          ? "လက်ခံငွေကို ဒဿမ ၂ နေရာအထိ ဝိုင်းထားသည်။"
          : "Received amount is rounded to 2 decimal places."}
      </p>
    </div>
  );
}
