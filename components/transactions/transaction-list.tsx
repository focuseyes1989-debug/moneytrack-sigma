"use client";
import { AccountTabs } from "@/components/dashboard/account-tabs";
import { ComboBox } from "@/components/ui/combo-box";
import {
  formatCurrencyMoney as formatMoney,
  currencyFlag,
  currencyOptionLabel,
} from "@/lib/currency-display";
import Link from "next/link";
import { useAutoFilters } from "@/components/ui/use-auto-filters";
import { rememberDateRange } from "@/lib/date-range-memory";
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
  Trash2,
  Paperclip,
} from "lucide-react";
import type { TransactionListRow as TransactionRow } from "@/lib/transactions/types";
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
  userId,
  data,
  options,
  timeZone,
}: {
  userId: string;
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
  const advancedFilterCount = [
    data.filters.min,
    data.filters.max,
    data.filters.sort !== "date_desc" ? data.filters.sort : "",
  ].filter((value) => value !== undefined && value !== "").length;
  const [moreFiltersOpen, setMoreFiltersOpen] = useState(advancedFilterCount > 0);
  const selectable = data.rows.filter((row) => !row.debtId && !row.loanId);
  const allRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (allRef.current)
      allRef.current.indeterminate = selected.size > 0 && selected.size < selectable.length;
  }, [selected, selectable.length]);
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
  const typeTone = (row: { kind: string; type: string }) =>
    row.kind !== "INCOME" && row.kind !== "EXPENSE"
      ? "text-blue-700 dark:text-blue-300"
      : row.type === "INCOME"
        ? "text-emerald-700 dark:text-emerald-300"
        : "text-rose-700 dark:text-rose-300";
  const iconTone = (row: { kind: string; type: string }) =>
    `${typeTone(row)} ${row.kind !== "INCOME" && row.kind !== "EXPENSE" ? "bg-blue-50 dark:bg-blue-950" : row.type === "INCOME" ? "bg-emerald-50 dark:bg-emerald-950" : "bg-rose-50 dark:bg-rose-950"}`;
  const amountLabel = (row: TransactionRow) =>
    `${row.type === "INCOME" ? "+" : "−"}\u00a0\u00a0${formatMoney(row.amount, row.currency, language)}`;
  const typeLabel = (row: TransactionRow) =>
    row.kind === "ACCOUNT_LOAN"
      ? t("accountLoan")
      : row.kind === "ACCOUNT_REPAYMENT"
        ? t("accountRepayment")
        : row.kind === "DEBT_PAYMENT"
          ? t("debtPayment")
          : row.kind === "DEBT_COLLECTION"
            ? t("debtCollection")
            : t(
                row.kind === "TRANSFER" ? "transfer" : row.type === "INCOME" ? "income" : "expense",
              );
  const rowHref = (row: TransactionRow) =>
    row.loanId
      ? `/debts?view=accounts&status=ALL#loan-${row.loanId}`
      : row.debtId
        ? `/debts?type=${row.kind === "DEBT_PAYMENT" ? "PAYABLE" : "RECEIVABLE"}&status=ALL#debt-${row.debtId}`
        : `/transactions/${row.id}`;
  const {
    formRef,
    pending: rangePending,
    apply,
    onChange,
  } = useAutoFilters("/transactions", userId);
  const [dateRange, setDateRange] = useState({
    from: data.filters.from ?? "",
    to: data.filters.to ?? "",
  });
  return (
    <div className="space-y-6">
      <h1 className="sr-only">{t("transactions")}</h1>
      <AccountTabs
        accounts={options.accounts}
        selected={data.filters.account}
        path="/transactions"
      />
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
          <input type="hidden" name="account" value={data.filters.account ?? ""} />
          <input type="hidden" name="shop" value={data.filters.shop ?? ""} />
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
            <ComboBox name="type" defaultValue={data.filters.type} className={filterInputClass}>
              {(
                [
                  ["", "all"],
                  ["INCOME", "income"],
                  ["EXPENSE", "expense"],
                  ["TRANSFER", "transfer"],
                  ["DEBT_PAYMENT", "debtPayment"],
                  ["DEBT_COLLECTION", "debtCollection"],
                  ["ACCOUNT_LOAN", "accountLoan"],
                  ["ACCOUNT_REPAYMENT", "accountRepayment"],
                ] as const
              ).map(([value, label]) => (
                <option key={value} value={value}>
                  {t(label)}
                </option>
              ))}
            </ComboBox>
          </label>
          <label className="block min-w-0 text-xs font-medium text-slate-600 dark:text-slate-400">
            {t("currency")}
            <ComboBox
              name="currency"
              defaultValue={data.filters.currency}
              className={filterInputClass}
            >
              <option value="">{t("allCurrencies")}</option>
              {["MMK", "USD", "THB"].map((code) => (
                <option key={code} value={code} aria-label={code}>
                  {currencyOptionLabel(code)}
                </option>
              ))}
            </ComboBox>
          </label>
          <CategoryFilter
            categories={options.categories}
            initialValue={data.filters.category}
            onChange={(category) => apply({ category })}
          />
          <label className="block min-w-0 text-xs font-medium text-slate-600 dark:text-slate-400 lg:col-span-2">
            {t("search")}
            <input
              type="search"
              name="search"
              defaultValue={data.filters.search}
              maxLength={100}
              className={filterInputClass}
            />
          </label>
          <div className="flex min-w-0 items-end gap-2">
            <Link
              href="/transactions"
              prefetch={false}
              onClick={() => rememberDateRange(userId, "/transactions", {})}
              className={`${buttonClass} inline-flex h-11 items-center justify-center rounded-lg`}
            >
              {t("clear")}
            </Link>
          </div>
          <details
            open={moreFiltersOpen}
            className="col-span-full border-t border-slate-100 pt-2 dark:border-slate-800"
          >
            <summary
              onClick={(event) => {
                event.preventDefault();
                setMoreFiltersOpen(!moreFiltersOpen);
              }}
              className="min-h-11 cursor-pointer py-2.5 text-sm font-medium marker:text-emerald-700"
            >
              {language === "my" ? "နောက်ထပ် စစ်ထုတ်ရန်" : "More filters"}
              {advancedFilterCount > 0 && (
                <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-xs text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200">
                  {advancedFilterCount}
                </span>
              )}
            </summary>
            <div className="grid grid-cols-1 gap-3 pb-1 pt-2 sm:grid-cols-2 lg:grid-cols-4">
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
                <ComboBox name="sort" defaultValue={data.filters.sort} className={filterInputClass}>
                  {(["date_desc", "date_asc", "amount_desc", "amount_asc"] as const).map(
                    (value) => (
                      <option key={value} value={value}>
                        {t(value)}
                      </option>
                    ),
                  )}
                </ComboBox>
              </label>
            </div>
          </details>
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
              disabled={busy || !selectable.length}
              aria-label={t("selectAll")}
              checked={selectable.length > 0 && selected.size === selectable.length}
              onChange={(event) =>
                setSelected(
                  event.target.checked ? new Set(selectable.map((row) => row.id)) : new Set(),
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
            <div className="hidden overflow-x-auto lg:block">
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
                          disabled={busy || !!row.debtId || !!row.loanId}
                          title={
                            row.loanId ? t("manageLoan") : row.debtId ? t("manageDebt") : undefined
                          }
                          onChange={() => toggle(row.id)}
                          aria-label={`${t("selectEntry")} ${dateLabel(row)} ${row.amount} ${row.currency}`}
                          className="h-4 w-4 accent-emerald-700"
                        />
                      </td>
                      <td className="whitespace-nowrap p-4 text-xs text-slate-500 dark:text-slate-400">
                        {dateLabel(row)}
                      </td>
                      <td className="p-4">
                        <Link href={rowHref(row)} className="flex items-center gap-2 font-medium">
                          <span className={`rounded-lg p-2 ${iconTone(row)}`}>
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
                            <small className={`mt-1 block text-xs font-medium ${typeTone(row)}`}>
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
                        className={`whitespace-nowrap p-4 text-right text-sm font-semibold tabular-nums ${row.type === "INCOME" ? "text-emerald-700 dark:text-emerald-400" : "text-rose-700 dark:text-rose-400"}`}
                      >
                        {amountLabel(row)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="divide-y divide-slate-100 dark:divide-slate-800 lg:hidden">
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
                      disabled={busy || !!row.debtId || !!row.loanId}
                      title={
                        row.loanId ? t("manageLoan") : row.debtId ? t("manageDebt") : undefined
                      }
                      onChange={() => toggle(row.id)}
                      aria-label={`${t("selectEntry")} ${dateLabel(row)} ${row.amount} ${row.currency}`}
                      className="mt-1 h-4 w-4 shrink-0 accent-emerald-700"
                    />
                    <Link href={rowHref(row)} className="min-w-0 flex-1">
                      <div className="flex justify-between gap-2">
                        <span className="flex items-center gap-2 text-sm font-medium">
                          <span className={`rounded-lg p-2 ${iconTone(row)}`}>
                            <Icon size={16} aria-hidden="true" />
                          </span>
                          {row.kind === "TRANSFER" ? (
                            t("transfer")
                          ) : (
                            <CategoryName category={row.category} />
                          )}
                        </span>
                        <span
                          className={`text-right text-sm font-semibold tabular-nums ${row.type === "INCOME" ? "text-emerald-700 dark:text-emerald-400" : "text-rose-700 dark:text-rose-400"}`}
                        >
                          {amountLabel(row)}
                        </span>
                      </div>
                      <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                        {row.accountName} · {dateLabel(row)}
                        {(row.debtId || row.loanId) && (
                          <span className="mt-1 block font-medium text-blue-700 dark:text-blue-300">
                            {typeLabel(row)}
                          </span>
                        )}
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
