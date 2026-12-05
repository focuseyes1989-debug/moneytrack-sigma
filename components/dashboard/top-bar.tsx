"use client";
import { useOverviewCurrency } from "./use-overview-currency";
import { currencyFlag } from "@/lib/currency-display";
import { Wallet } from "lucide-react";
import type { Currency } from "@/lib/dashboard/types";
import { useDashboardLanguage } from "./messages";
import { MoneyText } from "./ui";

export function TopBar({
  name,
  balances,
  preferredCurrency,
  userId,
}: {
  name: string;
  balances: { currency: Currency; balance: string }[];
  preferredCurrency: Currency;
  userId: string;
}) {
  const [selected, setSelected] = useOverviewCurrency(userId, "balance", preferredCurrency);
  const current = balances.find((item) => item.currency === selected) ?? balances[0];
  const { d } = useDashboardLanguage();
  return (
    <section
      aria-label={d("currentBalance")}
      className="relative mb-6 overflow-hidden rounded-3xl border border-emerald-800 bg-gradient-to-br from-emerald-950 via-emerald-900 to-teal-800 text-white shadow-sm"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full border-[32px] border-white/5"
      />
      <div className="relative grid min-w-0 gap-5 p-5 sm:p-7 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center lg:gap-8">
        <div className="min-w-0">
          <div className="mb-3 hidden items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-medium text-emerald-50 sm:inline-flex">
            <Wallet size={15} aria-hidden="true" />
            {d("overview")}
          </div>
          <h1 className="break-words text-xl font-semibold leading-relaxed tracking-tight sm:text-2xl">
            {d("greeting")}
            {name ? `, ${name}` : ""}.
          </h1>
          <p className="mt-1.5 hidden text-sm leading-relaxed text-emerald-100 sm:block">
            {d("subtitle")}
          </p>
        </div>
        <div className="min-w-0 border-t border-white/20 pt-5 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
            <div className="min-w-0 flex-1 basis-48">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs font-medium text-emerald-100">{d("currentBalance")}</p>
                {current && (
                  <label className="block shrink-0">
                    <span className="sr-only">{d("currency")}</span>
                    <select
                      aria-label={`${d("currentBalance")} · ${d("currency")}`}
                      value={current.currency}
                      onChange={(event) => setSelected(event.target.value as Currency)}
                      className="h-11 rounded-lg border border-white/30 bg-white px-3 text-sm font-semibold text-emerald-950 [color-scheme:light]"
                    >
                      {balances.map((item) => (
                        <option
                          key={item.currency}
                          value={item.currency}
                          aria-label={item.currency}
                        >
                          {currencyFlag(item.currency)}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
              <p
                role="status"
                aria-label={d("currentBalance")}
                aria-atomic="true"
                className="mt-2 break-words text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl"
              >
                {current ? <MoneyText value={current.balance} currency={current.currency} /> : "—"}
              </p>
              <p className="mt-1.5 text-xs text-emerald-100">{d("activeAccounts")}</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
