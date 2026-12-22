"use client";
import { ComboBox } from "@/components/ui/combo-box";
import { formatCurrencyMoney as formatMoney, currencyOptionLabel } from "@/lib/currency-display";
import { useAutoFilters } from "@/components/ui/use-auto-filters";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import { useId, useState } from "react";
import { useLanguage } from "@/components/auth/language";

import type { CategoryTotalsData } from "@/lib/queries/category-totals";

export function CategoryTotals({
  userId,
  datasets,
  filterCurrency = "all",
  accountId,
  shop,
}: {
  userId: string;
  accountId?: string;
  shop?: string;
  datasets: CategoryTotalsData[];
  filterCurrency?: string;
}) {
  const data = datasets[0];
  const visible = datasets.filter((item) => item.rows.some((row) => row.count > 0));
  const empty = visible.length === 0;
  const byCurrency = visible.map((item) => ({
    currency: item.currency,
    rows: new Map(item.rows.map((row) => [row.id, row])),
  }));
  const rows = Array.from(
    new Map(datasets.flatMap((item) => item.rows.map((row) => [row.id, row] as const))).values(),
  ).map((row) => {
    const amounts = byCurrency.flatMap(({ currency, rows }) => {
      const item = rows.get(row.id);
      return item && item.count > 0 ? [{ currency, amount: item.amount, count: item.count }] : [];
    });
    return { ...row, amounts, count: amounts.reduce((sum, item) => sum + item.count, 0) };
  });
  const titleId = useId();
  const { language } = useLanguage();
  const my = language === "my";
  const [preset, setPreset] = useState(data.preset);
  const { formRef, pending: rangePending, apply, onChange } = useAutoFilters("/dashboard", userId);
  const [range, setRange] = useState({
    from: data.from,
    to: data.preset === "all-time" ? "" : data.to,
  });
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const control =
    "mt-1.5 h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-base sm:text-sm dark:border-slate-700 dark:bg-slate-900";
  return (
    <section
      aria-labelledby={titleId}
      className="mb-8 space-y-5 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-6"
    >
      <h2 id={titleId} className="text-xl font-semibold leading-loose">
        {my ? "အမျိုးအစားအလိုက် ဝင်ငွေ၊ ထွက်ငွေ စုစုပေါင်း" : "Income & expense by category"}
      </h2>
      <form
        ref={formRef}
        onChange={onChange}
        onSubmit={(event) => {
          event.preventDefault();
          apply();
        }}
        className="grid min-w-0 items-end gap-3 sm:grid-cols-2 lg:grid-cols-3"
      >
        {accountId && <input type="hidden" name="account" value={accountId} />}
        {shop && <input type="hidden" name="shop" value={shop} />}
        <input type="hidden" hidden name="preset" value={preset} />
        <DateRangePicker
          from={range.from}
          to={range.to}
          max={data.today}
          timeZone={data.timeZone}
          allowAllTime
          busy={rangePending}
          onChange={(from, to) => {
            setRange({ from, to });
            const nextPreset = from && to ? "custom" : "all-time";
            setPreset(nextPreset);
            apply({ from, to, preset: nextPreset });
          }}
        />
        <label className="block min-w-0 text-xs font-medium text-slate-600 dark:text-slate-400">
          {my ? "ငွေကြေး" : "Currency"}
          <ComboBox
            name="currency"
            defaultValue={filterCurrency === "both" ? "all" : filterCurrency}
            className={control}
          >
            <option value="all">All</option>
            {["MMK", "USD", "THB"].map((currency) => (
              <option key={currency} value={currency} aria-label={currency}>
                {currencyOptionLabel(currency)}
              </option>
            ))}
          </ComboBox>
        </label>
      </form>
      {data.invalidRange && (
        <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">
          {my
            ? "ရက်အပိုင်းအခြား မမှန်ပါ။ ဒီလစာရင်းကို ပြထားပါသည်။ ရက်ကို ပြန်ရွေးပေးပါ။"
            : "Invalid date range. Showing this month; please choose valid dates."}
        </p>
      )}
      {empty ? (
        <p role="status" className="text-sm text-slate-500 dark:text-slate-400">
          {my
            ? "ရွေးထားသောကာလနှင့် ငွေကြေးအတွက် မှတ်တမ်းမရှိပါ။"
            : "No entries for this period and currency."}
        </p>
      ) : (
        <>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {data.from || (my ? "အစမှ" : "All time")} – {data.to}
          </p>
          <div aria-label="Category totals summary" className="grid gap-3 sm:grid-cols-3">
            {(
              [
                {
                  key: "income",
                  label: my ? "ဝင်ငွေစုစုပေါင်း" : "Total income",
                  tone: "text-emerald-700 dark:text-emerald-400",
                },
                {
                  key: "expense",
                  label: my ? "ထွက်ငွေစုစုပေါင်း" : "Total expense",
                  tone: "text-rose-700 dark:text-rose-400",
                },
                { key: "net", label: my ? "အသားတင်" : "Net savings", tone: "" },
              ] as const
            ).map(({ key, label, tone }) => (
              <div key={key} className="min-w-0 rounded-xl bg-slate-50 p-4 dark:bg-slate-950">
                <h3 className="text-sm">{label}</h3>
                <div className="mt-2 space-y-2">
                  {visible.map((item) => (
                    <p
                      key={item.currency}
                      role="group"
                      aria-label={item.currency}
                      className={`break-words text-xl font-semibold ${tone}`}
                    >
                      {formatMoney(item[key], item.currency, language, "code")}
                    </p>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <p className="text-xs leading-loose text-slate-500 dark:text-slate-400">
            {my
              ? "Group စုစုပေါင်းတွင် အောက်ပါအုပ်စုခွဲများ ပါဝင်သည်။ စုစုပေါင်းကတ်များတွင် နှစ်ခါထပ်မတွက်ပါ။ ငွေလွှဲနှင့် ဖျက်ထားသောမှတ်တမ်းများ မပါဝင်ပါ။"
              : "Group totals include their subcategories. Summary cards count each entry once. Transfers and deleted entries are excluded."}
          </p>
          <div className="grid gap-6 lg:grid-cols-2">
            {(["INCOME", "EXPENSE"] as const).map((type) => (
              <section key={type} className="min-w-0">
                <h3
                  className={`mb-3 font-semibold ${type === "INCOME" ? "text-emerald-700 dark:text-emerald-400" : "text-rose-700 dark:text-rose-400"}`}
                >
                  {type === "INCOME" ? (my ? "ဝင်ငွေ" : "Income") : my ? "ထွက်ငွေ" : "Expense"}
                </h3>
                <ul className="divide-y divide-slate-200 dark:divide-slate-800">
                  {rows
                    .filter((row) => row.type === type && !row.parentId && row.count > 0)
                    .map((row) => {
                      const children = rows.filter(
                        (child) => child.parentId === row.id && child.count > 0,
                      );
                      const open = expanded.has(row.id);
                      const label = (item: typeof row) => (
                        <>
                          <div className="min-w-0 flex-1">
                            <p className={`break-words ${item.childCount ? "font-semibold" : ""}`}>
                              {my ? item.nameMy : item.name}
                              {item.isArchived && (
                                <span className="ml-2 text-xs text-slate-500">
                                  {my ? "သိမ်းထားသည်" : "Archived"}
                                </span>
                              )}
                            </p>
                            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                              {item.count} {my ? "မှတ်တမ်း" : "entries"}
                              {item.childCount > 0
                                ? my
                                  ? " · အုပ်စုခွဲများအပါအဝင်"
                                  : " · includes subcategories"
                                : ""}
                            </p>
                          </div>
                          <span className="max-w-full break-words text-right text-sm font-medium tabular-nums">
                            {item.amounts.map((value) => (
                              <span
                                key={value.currency}
                                role="group"
                                aria-label={value.currency}
                                className="block"
                              >
                                {formatMoney(value.amount, value.currency, language, "code")}
                              </span>
                            ))}
                          </span>
                        </>
                      );
                      return (
                        <li key={row.id} className="min-w-0 py-3">
                          <div className="flex min-w-0 flex-wrap items-start justify-between gap-2">
                            {label(row)}
                          </div>
                          {children.length > 0 && (
                            <>
                              <button
                                type="button"
                                aria-expanded={open}
                                aria-controls={`category-total-children-${row.id}`}
                                onClick={() =>
                                  setExpanded((current) => {
                                    const next = new Set(current);
                                    if (next.has(row.id)) next.delete(row.id);
                                    else next.add(row.id);
                                    return next;
                                  })
                                }
                                className="mt-2 rounded-lg px-2 py-2 text-xs font-medium text-emerald-800 hover:bg-emerald-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-600 dark:text-emerald-300 dark:hover:bg-emerald-950"
                              >
                                {open
                                  ? my
                                    ? "အုပ်စုခွဲများ ဖျောက်ရန်"
                                    : "Hide subcategories"
                                  : my
                                    ? "အုပ်စုခွဲများ ပြရန်"
                                    : "Show subcategories"}{" "}
                                ({children.length})
                              </button>
                              <ul
                                id={`category-total-children-${row.id}`}
                                hidden={!open}
                                className="ml-4 mt-2 divide-y divide-slate-200 border-l-2 border-emerald-500 pl-3 dark:divide-slate-800"
                              >
                                {children.map((child) => (
                                  <li
                                    key={child.id}
                                    className="flex min-w-0 flex-wrap items-start justify-between gap-2 py-3"
                                  >
                                    {label(child)}
                                  </li>
                                ))}
                              </ul>
                            </>
                          )}
                        </li>
                      );
                    })}
                </ul>
                {!rows.some((row) => row.type === type && row.count > 0) && (
                  <p className="text-sm text-slate-500">
                    {my
                      ? "ရွေးထားသောကာလနှင့် ငွေကြေးအတွက် မှတ်တမ်းမရှိပါ။"
                      : "No entries for this period and currency."}
                  </p>
                )}
              </section>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
