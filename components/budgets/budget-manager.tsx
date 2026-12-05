"use client";
import { formatCurrencyMoney as formatMoney, currencyFlag } from "@/lib/currency-display";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Archive, ArchiveRestore, Pencil, Plus, Repeat2, Wallet } from "lucide-react";
import type { BudgetSnapshot, BudgetStatus } from "@/lib/budgets/types";
import type { Currency } from "@/lib/dashboard/types";
import { Money, localeFor } from "@/lib/dashboard/math";
import { periodDates, previousMonth } from "@/lib/budget";
import { CategoryGlyph } from "@/components/categories/category-glyph";
import { EmptyState, panelClass } from "@/components/dashboard/ui";
import { BudgetForm, type BudgetCategoryOption } from "./budget-form";
import { useBudgetLanguage } from "./messages";
import { budgetRequest } from "./api";

const tones = {
  green: "text-emerald-600 dark:text-emerald-400",
  amber: "text-amber-600 dark:text-amber-400",
  red: "text-red-600 dark:text-red-400",
};
function Confirm({
  budget,
  busy,
  onClose,
  onConfirm,
}: {
  budget: BudgetStatus;
  busy: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const { t } = useBudgetLanguage(),
    ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = ref.current;
    node?.showModal();
    return () => node?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      onClose={() => {
        if (!ref.current?.open) onClose();
      }}
      onCancel={(e) => {
        if (busy) e.preventDefault();
      }}
      aria-labelledby="budget-confirm-title"
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border bg-white p-6 text-slate-900 shadow-xl backdrop:bg-slate-950/50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
    >
      <h2 id="budget-confirm-title" className="font-semibold">
        {t(budget.isArchived ? "restore" : "archive")}
      </h2>
      <p className="mt-4 text-sm leading-loose">
        {t(budget.isArchived ? "confirmRestore" : "confirmArchive")}
      </p>
      <div className="mt-6 flex justify-end gap-3">
        <button
          autoFocus
          type="button"
          disabled={busy}
          onClick={() => ref.current?.close()}
          className="rounded-xl border px-4 py-3 text-sm dark:border-slate-700"
        >
          {t("cancel")}
        </button>
        <button
          disabled={busy}
          type="button"
          onClick={onConfirm}
          className="rounded-xl bg-emerald-800 px-4 py-3 text-sm text-white disabled:opacity-50"
        >
          {t(busy ? "saving" : "confirm")}
        </button>
      </div>
    </dialog>
  );
}
function BudgetCard({
  budget,
  today,
  busy,
  onEdit,
  onArchive,
}: {
  budget: BudgetStatus;
  today: string;
  busy: boolean;
  onEdit: () => void;
  onArchive: () => void;
}) {
  const { t, language } = useBudgetLanguage();
  const money = (value: string) => formatMoney(value, budget.currency, language);
  const name = budget.categoryId ? (language === "my" ? budget.nameMy : budget.name) : t("overall");
  return (
    <article className={`${panelClass} p-5 sm:p-6`}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="rounded-xl bg-emerald-50 p-2.5 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
            {budget.categoryId ? <CategoryGlyph value={budget.icon} /> : <Wallet size={20} />}
          </span>
          <h2 className="break-words text-sm font-semibold leading-loose">{name}</h2>
        </div>
        <span className="shrink-0 rounded-full bg-slate-100 px-2 py-1 text-[10px] dark:bg-slate-800">
          {currencyFlag(budget.currency)}
        </span>
      </div>
      <p className="mt-4 text-xs leading-loose text-slate-500 dark:text-slate-400">
        {t(budget.period)} · {budget.startDate} → {budget.endDate}
      </p>
      {budget.startDate > today && (
        <p className="mt-2 text-xs text-blue-600 dark:text-blue-400">{t("upcoming")}</p>
      )}
      <div className="mt-5 flex items-end justify-between gap-3">
        <div>
          <p className="text-xs text-slate-500">{t("spent")}</p>
          <p className="mt-1 break-words text-xl font-semibold tabular-nums">
            {money(budget.spent)}
          </p>
        </div>
        <span className={`shrink-0 text-sm font-semibold ${tones[budget.state]}`}>
          {new Intl.NumberFormat(localeFor(language), {
            style: "percent",
            maximumFractionDigits: 2,
          }).format(Number(budget.percent) / 100)}
        </span>
      </div>
      <progress
        aria-label={name}
        max={100}
        value={Math.min(100, Number(budget.percent))}
        className={`budget-bar mt-4 h-2.5 w-full ${tones[budget.state]}`}
      />
      <dl className="mt-4 space-y-2 text-xs leading-loose">
        <div className="flex flex-wrap justify-between gap-2 text-slate-500 dark:text-slate-400">
          <dt>{t("amount")}</dt>
          <dd className="tabular-nums">{money(budget.amount)}</dd>
        </div>
        <div className="flex flex-wrap justify-between gap-2 text-slate-500 dark:text-slate-400">
          <dt>{t("carryIn")}</dt>
          <dd className="tabular-nums">{money(budget.carryIn)}</dd>
        </div>
        <div className="flex flex-wrap justify-between gap-2 font-medium">
          <dt>{t("limit")}</dt>
          <dd className="tabular-nums">{money(budget.limit)}</dd>
        </div>
        <div
          className={`flex flex-wrap justify-between gap-2 ${new Money(budget.remaining).lt(0) ? tones.red : ""}`}
        >
          <dt>{t(new Money(budget.remaining).lt(0) ? "over" : "remaining")}</dt>
          <dd className="font-semibold tabular-nums">
            {money(new Money(budget.remaining).abs().toFixed(2))}
          </dd>
        </div>
      </dl>
      {budget.startDate > today && budget.previousBudgetId && (
        <p className="mt-3 text-[10px] leading-loose text-slate-500">{t("projected")}</p>
      )}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
        <span className="flex items-center gap-1 text-[10px] text-slate-500">
          {budget.repeat && <Repeat2 size={12} />}
          {t(budget.repeat ? "renews" : "onePeriod")}
        </span>
        <div className="flex gap-1">
          {!budget.isArchived && budget.endDate > today && (
            <button
              type="button"
              disabled={busy}
              onClick={onEdit}
              aria-label={t("edit")}
              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Pencil size={16} />
            </button>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={onArchive}
            aria-label={t(budget.isArchived ? "restore" : "archive")}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {budget.isArchived ? <ArchiveRestore size={16} /> : <Archive size={16} />}
          </button>
        </div>
      </div>
    </article>
  );
}
export function BudgetManager({
  data,
  categories,
  today,
  currency,
}: {
  data: BudgetSnapshot;
  categories: BudgetCategoryOption[];
  today: string;
  currency: Currency;
}) {
  const { t, language } = useBudgetLanguage(),
    router = useRouter();
  const [tab, setTab] = useState<"active" | "history" | "archivedTab">("active"),
    [month, setMonth] = useState(previousMonth(today));
  const [form, setForm] = useState<{ budget?: BudgetStatus } | null>(null),
    [confirm, setConfirm] = useState<BudgetStatus | null>(null);
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [ok, setOk] = useState(false);
  const selectedMonth = /^\d{4}-(0[1-9]|1[0-2])$/.test(month) ? month : previousMonth(today);
  const range = periodDates(`${selectedMonth}-01`, "MONTHLY");
  const rows = data.rows
    .filter((row) =>
      tab === "archivedTab"
        ? row.isArchived
        : tab === "active"
          ? !row.isArchived && row.endDate > today
          : row.endDate > range.startDate && row.endDate <= range.endDate && row.endDate <= today,
    )
    .sort((a, b) => b.startDate.localeCompare(a.startDate) || a.name.localeCompare(b.name));
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold leading-loose">{t("title")}</h1>
          <p className="mt-1 text-sm leading-loose text-slate-500 dark:text-slate-400">
            {t("subtitle")}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setForm({})}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-800 px-4 py-3 text-sm font-semibold text-white"
        >
          <Plus size={18} />
          {t("add")}
        </button>
      </header>
      <div role="tablist" aria-label={t("title")} className="flex flex-wrap gap-2">
        {(["active", "history", "archivedTab"] as const).map((value) => (
          <button
            key={value}
            role="tab"
            type="button"
            aria-selected={tab === value}
            aria-controls="budget-panel"
            id={`budget-tab-${value}`}
            onClick={() => setTab(value)}
            className={`rounded-xl border px-4 py-2.5 text-sm ${tab === value ? "border-emerald-700 bg-emerald-50 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-300" : "border-slate-200 text-slate-500 dark:border-slate-700"}`}
          >
            {t(value)}
          </button>
        ))}
      </div>
      {data.pendingRenewals && (
        <p
          role="status"
          className="rounded-xl bg-blue-50 p-4 text-sm leading-loose text-blue-800 dark:bg-blue-950 dark:text-blue-200"
        >
          {t("catchup")}{" "}
          <button type="button" onClick={() => router.refresh()} className="underline">
            {t("reload")}
          </button>
        </p>
      )}
      {message && (
        <p
          role={ok ? "status" : "alert"}
          className={`rounded-xl p-4 text-sm leading-loose ${ok ? "bg-emerald-50 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200" : "bg-red-50 text-red-800 dark:bg-red-950 dark:text-red-200"}`}
        >
          {t(message)}
        </p>
      )}
      <section id="budget-panel" role="tabpanel" aria-labelledby={`budget-tab-${tab}`}>
        {tab === "history" && (
          <div className="mb-5">
            <label className="text-sm">
              {t("month")}
              <input
                type="month"
                value={month}
                max={today.slice(0, 7)}
                onChange={(event) => setMonth(event.target.value)}
                className="ml-3 rounded-xl border border-slate-300 bg-transparent px-3 py-2 dark:border-slate-700"
              />
            </label>
            <p className="mt-3 text-xs leading-loose text-slate-500 dark:text-slate-400">
              {t("historyHint")}
            </p>
          </div>
        )}
        {rows.length === 0 ? (
          <div className={panelClass}>
            <EmptyState
              title={t(
                tab === "history" ? "noHistory" : tab === "archivedTab" ? "noArchived" : "empty",
              )}
              hint={t("emptyHint")}
            />
          </div>
        ) : tab !== "history" ? (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {rows.map((row) => (
              <BudgetCard
                key={row.id}
                budget={row}
                today={today}
                busy={busy}
                onEdit={() => setForm({ budget: row })}
                onArchive={() => setConfirm(row)}
              />
            ))}
          </div>
        ) : (
          <div className={`${panelClass} overflow-x-auto`}>
            <table className="w-full text-left text-xs">
              <caption className="sr-only">{t("history")}</caption>
              <thead className="bg-slate-50 text-slate-500 dark:bg-slate-950">
                <tr>
                  {["scope", "period", "limit", "spent", "remaining"].map((key) => (
                    <th key={key} scope="col" className="p-4 font-medium">
                      {t(key)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {rows.map((row) => (
                  <tr key={row.id}>
                    <th className="p-4 text-left font-medium leading-loose">
                      {row.categoryId ? (language === "my" ? row.nameMy : row.name) : t("overall")}
                      <span className="mt-1 block text-[10px] font-normal text-slate-500">
                        {currencyFlag(row.currency)}
                      </span>
                    </th>
                    <td className="whitespace-nowrap p-4 leading-loose">
                      {t(row.period)}
                      <span className="block text-[10px] text-slate-500">
                        {row.startDate} → {row.endDate}
                      </span>
                    </td>
                    <td className="whitespace-nowrap p-4 tabular-nums">
                      {formatMoney(row.limit, row.currency, language)}
                    </td>
                    <td className={`whitespace-nowrap p-4 tabular-nums ${tones[row.state]}`}>
                      {formatMoney(row.spent, row.currency, language)}
                      <span className="mt-1 block text-[10px]">
                        {new Intl.NumberFormat(localeFor(language), {
                          style: "percent",
                          maximumFractionDigits: 2,
                        }).format(Number(row.percent) / 100)}
                      </span>
                    </td>
                    <td className="whitespace-nowrap p-4 tabular-nums">
                      {formatMoney(row.remaining, row.currency, language)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {form && (
        <BudgetForm
          budget={form.budget}
          categories={categories}
          today={today}
          currency={currency}
          onClose={() => setForm(null)}
          onSaved={() => {
            setForm(null);
            setOk(true);
            setMessage("saved");
            router.refresh();
          }}
        />
      )}
      {confirm && (
        <Confirm
          budget={confirm}
          busy={busy}
          onClose={() => setConfirm(null)}
          onConfirm={async () => {
            setBusy(true);
            const result = await budgetRequest(`/${confirm.id}`, "PATCH", {
              isArchived: !confirm.isArchived,
              version: confirm.version,
            });
            setMessage(result.code);
            setOk(result.ok);
            setConfirm(null);
            setBusy(false);
            router.refresh();
          }}
        />
      )}
    </div>
  );
}
