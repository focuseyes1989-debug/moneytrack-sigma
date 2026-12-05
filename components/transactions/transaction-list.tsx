"use client";
import { formatCurrencyMoney as formatMoney, currencyFlag } from "@/lib/currency-display";
import Link from "next/link";
import { useAutoFilters } from "@/components/ui/use-auto-filters";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import { MobileDisclosure } from "@/components/ui/mobile-disclosure";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Download,
  Filter,
  Plus,
  Trash2,
  Paperclip,
} from "lucide-react";
import type { TransactionRow } from "@/lib/transactions/types";
import type { TransactionFilters } from "@/lib/transactions/validation";
import type { Currency } from "@/lib/dashboard/types";
import type { TransactionOptions } from "@/lib/queries/transactions";
import { deleteTransactionsAction } from "@/app/transactions/actions";

import { useDisplayPreferences } from "@/components/settings/display-preferences";
import { CategoryName, EmptyState, panelClass } from "@/components/dashboard/ui";
import { CategoryIcon } from "@/components/dashboard/category-icon";
import { useTransactionLanguage } from "./messages";
import { DeleteDialog } from "./delete-dialog";
import { filterInputClass, buttonClass } from "./ui";
import { CategoryFilter } from "./category-filter";

type ListData = {
  rows: TransactionRow[];
  totals: { currency: Currency; income: string; expense: string; net: string }[];
  total: number;
  page: number;
  pages: number;
  filters: TransactionFilters;
};
export function TransactionList({
  data,
  options,
  timeZone,
}: {
  data: ListData;
  options: TransactionOptions;
  timeZone: string;
}) {
  const { t, language } = useTransactionLanguage(),
    router = useRouter();
  const display = useDisplayPreferences();
  const [selected, setSelected] = useState<Set<string>>(new Set()),
    [busy, setBusy] = useState(false),
    [confirm, setConfirm] = useState(false),
    [message, setMessage] = useState("");
  const activeFilterCount = Object.entries(data.filters).filter(
    ([key, value]) => !["page", "sort"].includes(key) && value !== undefined && value !== "",
  ).length;
  const allRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (allRef.current)
      allRef.current.indeterminate = selected.size > 0 && selected.size < data.rows.length;
  }, [selected, data.rows.length]);
  const toggle = (id: string) =>
    setSelected((current) => {
      const result = new Set(current);
      if (result.has(id)) result.delete(id);
      else result.add(id);
      return result;
    });
  const go = (page: number) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(data.filters))
      if (value !== undefined && value !== "") params.set(key, String(value));
    params.set("page", String(page));
    router.push(`/transactions?${params}`);
  };
  const dateLabel = (row: TransactionRow) => display.date(row.date, timeZone);
  const amountLabel = (row: TransactionRow) =>
    `${row.type === "INCOME" ? "+" : "−"}${formatMoney(row.amount, row.currency, language)}`;
  const typeLabel = (row: TransactionRow) =>
    t(row.kind === "TRANSFER" ? "transfer" : row.type === "INCOME" ? "income" : "expense");
  const { formRef, pending: rangePending, apply, onChange } = useAutoFilters("/transactions");
  const [dateRange, setDateRange] = useState({
    from: data.filters.from ?? "",
    to: data.filters.to ?? "",
  });
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold leading-loose">{t("transactions")}</h1>
          <p className="mt-1 text-sm leading-loose text-slate-500 dark:text-slate-400">
            {t("titleHint")}
          </p>
        </div>
        <Link
          href="/transactions/new"
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-800 px-4 py-3 text-sm font-semibold text-white"
        >
          <Plus size={18} />
          {t("new")}
        </Link>
      </div>
      <MobileDisclosure
        defaultOpen={activeFilterCount > 0}
        className={`${panelClass} px-4 pb-4 pt-1`}
        title={
          <>
            <Filter size={16} className="mr-2 inline" aria-hidden="true" />
            {t("filters")}
            {activeFilterCount > 0 && (
              <span className="ml-2 rounded-full bg-emerald-100 px-2 py-1 text-xs text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200">
                {activeFilterCount}
              </span>
            )}
          </>
        }
      >
        <form
          ref={formRef}
          onChange={onChange}
          className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
          onSubmit={(event) => {
            event.preventDefault();
            apply();
          }}
        >
          <DateRangePicker
            from={dateRange.from}
            to={dateRange.to}
            busy={rangePending}
            onChange={(from, to) => {
              setDateRange({ from, to });
              apply({ from, to });
            }}
            timeZone={timeZone}
          />
          <label className="block min-w-0 text-xs font-medium text-slate-600 dark:text-slate-400">
            {t("type")}
            <select name="type" defaultValue={data.filters.type} className={filterInputClass}>
              {["", "INCOME", "EXPENSE", "TRANSFER"].map((value) => (
                <option key={value} value={value}>
                  {t(
                    value === ""
                      ? "all"
                      : value === "INCOME"
                        ? "income"
                        : value === "EXPENSE"
                          ? "expense"
                          : "transfer",
                  )}
                </option>
              ))}
            </select>
          </label>
          <label className="block min-w-0 text-xs font-medium text-slate-600 dark:text-slate-400">
            {t("currency")}
            <select
              name="currency"
              defaultValue={data.filters.currency}
              className={filterInputClass}
            >
              <option value="">{t("allCurrencies")}</option>
              {["MMK", "USD", "THB"].map((code) => (
                <option key={code} value={code} aria-label={code}>
                  {currencyFlag(code)}
                </option>
              ))}
            </select>
          </label>
          <CategoryFilter
            categories={options.categories}
            initialValue={data.filters.category}
            onChange={(category) => apply({ category })}
          />
          <label className="block min-w-0 text-xs font-medium text-slate-600 dark:text-slate-400">
            {t("account")}
            <select name="account" defaultValue={data.filters.account} className={filterInputClass}>
              <option value="">{t("all")}</option>
              {options.accounts.map((account) => (
                <option key={account.id} value={account.id}>
                  {account.name} · {currencyFlag(account.currency)}
                </option>
              ))}
            </select>
          </label>
          <label className="block min-w-0 text-xs font-medium text-slate-600 dark:text-slate-400">
            {t("search")}
            <input
              type="search"
              name="search"
              defaultValue={data.filters.search}
              maxLength={100}
              className={filterInputClass}
            />
          </label>
          {(["min", "max"] as const).map((name) => (
            <label
              key={name}
              className="block min-w-0 text-xs font-medium text-slate-600 dark:text-slate-400"
            >
              {t(name)}
              <input
                name={name}
                defaultValue={data.filters[name]}
                inputMode="decimal"
                className={filterInputClass}
              />
            </label>
          ))}

          <label className="block min-w-0 text-xs font-medium text-slate-600 dark:text-slate-400">
            {t("sort")}
            <select name="sort" defaultValue={data.filters.sort} className={filterInputClass}>
              {(["date_desc", "date_asc", "amount_desc", "amount_asc"] as const).map((value) => (
                <option key={value} value={value}>
                  {t(value)}
                </option>
              ))}
            </select>
          </label>
          <div className="flex min-w-0 items-end gap-2">
            <Link
              href="/transactions"
              className={`${buttonClass} inline-flex h-11 items-center justify-center rounded-lg`}
            >
              {t("clear")}
            </Link>
          </div>
        </form>
      </MobileDisclosure>
      <section
        aria-label={language === "my" ? "စစ်ထုတ်ထားသော စာရင်းစုစုပေါင်း" : "Filtered totals"}
        className="space-y-3"
      >
        {data.totals.map((total) => (
          <div
            key={total.currency}
            aria-label={`Filtered totals · ${total.currency}`}
            role="group"
            className={`${panelClass} p-4`}
          >
            <p className="mb-3 text-xs font-semibold text-slate-500 dark:text-slate-400">
              {currencyFlag(total.currency)}
            </p>
            <div className="grid gap-3 sm:grid-cols-3">
              {[
                [
                  language === "my" ? "ဝင်ငွေစုစုပေါင်း" : "Total income",
                  total.income,
                  "text-emerald-700 dark:text-emerald-400",
                ],
                [
                  language === "my" ? "ထွက်ငွေစုစုပေါင်း" : "Total expense",
                  total.expense,
                  "text-rose-700 dark:text-rose-400",
                ],
                [
                  language === "my" ? "အသားတင်လက်ကျန်" : "Net balance",
                  total.net,
                  "text-slate-900 dark:text-slate-100",
                ],
              ].map(([label, amount, tone]) => (
                <div key={label} className="min-w-0 rounded-xl bg-slate-50 p-3 dark:bg-slate-950">
                  <h3 className="text-xs text-slate-500 dark:text-slate-400">{label}</h3>
                  <p className={`mt-1 break-words text-lg font-semibold tabular-nums ${tone}`}>
                    {formatMoney(amount, total.currency, language)}
                  </p>
                </div>
              ))}
            </div>
          </div>
        ))}
      </section>
      <section className={`${panelClass} overflow-hidden`}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4 dark:border-slate-800">
          <label className="flex items-center gap-2 text-xs">
            <input
              ref={allRef}
              type="checkbox"
              disabled={busy || !data.rows.length}
              aria-label={t("selectAll")}
              checked={data.rows.length > 0 && selected.size === data.rows.length}
              onChange={(event) =>
                setSelected(
                  event.target.checked ? new Set(data.rows.map((row) => row.id)) : new Set(),
                )
              }
              className="h-4 w-4 accent-emerald-700"
            />
            {selected.size} {t("selected")}
          </label>
          <div className="flex flex-wrap gap-2">
            <button
              disabled={!selected.size || busy}
              onClick={async () => {
                setBusy(true);
                setMessage("");
                try {
                  const response = await fetch("/api/transactions/export", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ ids: [...selected] }),
                  });
                  if (!response.ok) {
                    const error = await response.json();
                    setMessage(error.code ?? "failed");
                    return;
                  }
                  const url = URL.createObjectURL(await response.blob());
                  const link = document.createElement("a");
                  link.href = url;
                  link.download = "moneytrack-transactions.csv";
                  link.click();
                  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
                } catch {
                  setMessage("failed");
                } finally {
                  setBusy(false);
                }
              }}
              className={`${buttonClass} inline-flex items-center gap-2`}
            >
              <Download size={15} />
              {t("export")}
            </button>
            <button
              disabled={!selected.size || busy}
              onClick={() => setConfirm(true)}
              className={`${buttonClass} inline-flex items-center gap-2 text-red-700 dark:text-red-400`}
            >
              <Trash2 size={15} />
              {t("bulkDelete")}
            </button>
          </div>
        </div>
        {message && (
          <p
            role="alert"
            className="px-5 py-3 text-sm leading-loose text-red-700 dark:text-red-400"
          >
            {t(message)}
          </p>
        )}
        {data.rows.length === 0 ? (
          <EmptyState title={t("noEntries")} hint={t("noEntriesHint")} />
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <caption className="sr-only">{t("transactions")}</caption>
                <thead className="bg-slate-50 text-xs text-slate-500 dark:bg-slate-950 dark:text-slate-400">
                  <tr>
                    <th className="p-4">
                      <span className="sr-only">{t("selected")}</span>
                    </th>
                    {["date", "category", "account", "note", "amount"].map((name) => (
                      <th
                        key={name}
                        scope="col"
                        className={`p-4 font-medium ${name === "amount" ? "text-right" : ""}`}
                      >
                        {t(name)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {data.rows.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                      <td className="p-4">
                        <input
                          type="checkbox"
                          checked={selected.has(row.id)}
                          disabled={busy}
                          onChange={() => toggle(row.id)}
                          aria-label={`${t("selectEntry")} ${dateLabel(row)} ${row.amount} ${row.currency}`}
                          className="h-4 w-4 accent-emerald-700"
                        />
                      </td>
                      <td className="whitespace-nowrap p-4 text-xs text-slate-500 dark:text-slate-400">
                        {dateLabel(row)}
                      </td>
                      <td className="p-4">
                        <Link
                          href={`/transactions/${row.id}`}
                          className="flex items-center gap-2 font-medium"
                        >
                          <span className="rounded-lg bg-slate-100 p-2 dark:bg-slate-800">
                            <CategoryIcon
                              icon={row.category.icon}
                              transfer={row.kind === "TRANSFER"}
                            />
                          </span>
                          <span>
                            {row.kind === "TRANSFER" ? (
                              t("transfer")
                            ) : (
                              <CategoryName category={row.category} />
                            )}
                            <small className="mt-1 block text-xs font-normal text-slate-500">
                              {typeLabel(row)}
                            </small>
                          </span>
                        </Link>
                      </td>
                      <td className="p-4 text-xs">{row.accountName}</td>
                      <td className="max-w-xs p-4">
                        <p className="max-w-[16rem] truncate text-xs text-slate-500 dark:text-slate-400">
                          {row.note || "—"}
                          {row.attachmentId && <Paperclip size={12} className="ml-1 inline" />}
                        </p>
                        {row.tags.length > 0 && (
                          <p className="mt-1 max-w-[16rem] truncate text-[10px] text-emerald-700 dark:text-emerald-400">
                            {row.tags.join(" · ")}
                          </p>
                        )}
                      </td>
                      <td
                        className={`whitespace-nowrap p-4 text-right text-sm font-semibold tabular-nums ${row.type === "INCOME" ? "text-emerald-700 dark:text-emerald-400" : ""}`}
                      >
                        {amountLabel(row)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="divide-y divide-slate-100 dark:divide-slate-800 md:hidden">
              {data.rows.map((row) => {
                const Icon =
                  row.kind === "TRANSFER"
                    ? ArrowLeftRight
                    : row.type === "INCOME"
                      ? ArrowDownLeft
                      : ArrowUpRight;
                return (
                  <li key={row.id} className="flex gap-3 p-4">
                    <input
                      type="checkbox"
                      checked={selected.has(row.id)}
                      disabled={busy}
                      onChange={() => toggle(row.id)}
                      aria-label={`${t("selectEntry")} ${dateLabel(row)} ${row.amount} ${row.currency}`}
                      className="mt-1 h-4 w-4 shrink-0 accent-emerald-700"
                    />
                    <Link href={`/transactions/${row.id}`} className="min-w-0 flex-1">
                      <div className="flex justify-between gap-2">
                        <span className="flex items-center gap-2 text-sm font-medium">
                          <Icon size={16} />
                          {row.kind === "TRANSFER" ? (
                            t("transfer")
                          ) : (
                            <CategoryName category={row.category} />
                          )}
                        </span>
                        <span
                          className={`text-right text-sm font-semibold tabular-nums ${row.type === "INCOME" ? "text-emerald-700 dark:text-emerald-400" : ""}`}
                        >
                          {amountLabel(row)}
                        </span>
                      </div>
                      <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                        {row.accountName} · {dateLabel(row)}
                      </p>
                      {row.note && <p className="mt-2 truncate text-xs">{row.note}</p>}
                      {row.tags.length > 0 && (
                        <p className="mt-2 truncate text-xs text-emerald-700 dark:text-emerald-400">
                          {row.tags.join(" · ")}
                        </p>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 p-4 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
          <span>
            {data.total} {t("results")} · {t("page")} {data.page} {t("of")} {data.pages}
          </span>
          <div className="flex gap-2">
            <button
              disabled={data.page <= 1 || busy}
              onClick={() => go(data.page - 1)}
              className={buttonClass}
            >
              {t("previous")}
            </button>
            <button
              disabled={data.page >= data.pages || busy}
              onClick={() => go(data.page + 1)}
              className={buttonClass}
            >
              {t("next")}
            </button>
          </div>
        </div>
      </section>
      {confirm && (
        <DeleteDialog
          busy={busy}
          onClose={() => setConfirm(false)}
          onConfirm={async () => {
            setBusy(true);
            const result = await deleteTransactionsAction([...selected]).catch(() => ({
              ok: false as const,
              code: "failed",
            }));
            if (result.ok) {
              setSelected(new Set());
              router.refresh();
            } else setMessage(result.code);
            setConfirm(false);
            setBusy(false);
          }}
        />
      )}
    </div>
  );
}
