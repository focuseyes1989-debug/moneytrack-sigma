"use client";
import { ComboBox } from "@/components/ui/combo-box";
import {
  formatCurrencyMoney as formatMoney,
  currencyFlag,
  currencyOptionLabel,
} from "@/lib/currency-display";
import { useAutoFilters } from "@/components/ui/use-auto-filters";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import { DebtPaymentSummary } from "./debt-payment-summary";
import { AccountLoanSummary } from "./account-loan-summary";
import type { AccountLoanTotals } from "@/lib/queries/account-loan-totals";
import type { DebtPaymentTotals } from "@/lib/queries/debt-payment-totals";
import { useState } from "react";
import { ArrowDown, ArrowUp, Download, Printer } from "lucide-react";
import type { ReportData, Comparison } from "@/lib/reports/types";
import { localeFor } from "@/lib/dashboard/math";
import { panelClass } from "@/components/dashboard/ui";
import { useReportLanguage } from "./language";
import {
  MonthlyReportChart,
  CategoryReportChart,
  DailyReportChart,
  StackedCategoryChart,
} from "./report-charts";
import { ReportTables } from "./report-tables";

function ComparisonText({ value, expense = false }: { value: Comparison; expense?: boolean }) {
  const { t, language } = useReportLanguage();
  if (value.change === null) return <span className="text-xs text-slate-500">{t.noBaseline}</span>;
  const change = Number(value.change),
    good = expense ? change <= 0 : change >= 0;
  const Icon = change < 0 ? ArrowDown : ArrowUp;
  return (
    <span
      className={`inline-flex items-center gap-1 text-xs ${change === 0 ? "text-slate-500" : good ? "text-emerald-700 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}`}
    >
      <Icon size={12} aria-hidden="true" />
      {new Intl.NumberFormat(localeFor(language), { maximumFractionDigits: 2 }).format(
        Math.abs(change),
      )}
      % · {t.previous}
    </span>
  );
}
type Metric = "income" | "expense" | "net" | "averageDaily" | "topCategory" | "biggestExpense";
function metricValue(report: ReportData, key: Metric) {
  if (key === "topCategory") return report.summary.topCategory?.amount ?? "0";
  if (key === "biggestExpense") return report.summary.biggestExpense?.amount ?? "0";
  return report.summary[key];
}
export function ReportsView({
  debtPayments = [],
  accountLoans = [],
  userId,
  reports,
  today,
  filterCurrency = "all",
}: {
  userId: string;
  debtPayments?: DebtPaymentTotals;
  accountLoans?: AccountLoanTotals;
  reports: ReportData[];
  today: string;
  filterCurrency?: string;
}) {
  const { t, language } = useReportLanguage();
  const base = reports[0];
  const visible = reports.filter((report) => report.summary.count > 0);
  const exportable = reports.filter(
    (report) =>
      report.summary.count > 0 ||
      accountLoans.some((row) => row.currency === report.range.currency),
  );
  const [detailCurrency, setDetailCurrency] = useState(
    exportable[0]?.range.currency ?? base.range.currency,
  );
  const report =
    exportable.find((item) => item.range.currency === detailCurrency) ?? exportable[0] ?? base;
  const currency = report.range.currency;
  const [preset, setPreset] = useState(base.range.preset);
  const [range, setRange] = useState({ from: base.range.from, to: base.range.to });
  const [downloading, setDownloading] = useState("");
  const [error, setError] = useState("");
  const { formRef, pending, apply, onChange } = useAutoFilters("/reports", userId);
  const cards = [
    { key: "income", title: t.income },
    { key: "expense", title: t.expense },
    { key: "net", title: t.net },
    { key: "averageDaily", title: t.averageDaily },
    { key: "topCategory", title: t.topCategory },
    { key: "biggestExpense", title: t.biggestExpense },
  ] as const;
  const input =
    "mt-1.5 h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-transparent px-3 py-2 text-base sm:text-sm dark:border-slate-700";
  return (
    <section aria-label="Reports" className="report-root space-y-6">
      <h1 className="sr-only">{t.title}</h1>
      <header
        className={
          exportable.length > 0 ? "flex flex-wrap items-center justify-end gap-4" : "hidden"
        }
      >
        {exportable.length > 0 && (
          <div className="no-print flex flex-wrap items-end gap-2">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              {language === "my" ? "Chart / Export ငွေကြေး" : "Chart / Export currency"}
              <ComboBox
                aria-label={
                  language === "my" ? "Chart နှင့် Export ငွေကြေး" : "Chart and export currency"
                }
                value={currency}
                onChange={(event) => setDetailCurrency(event.target.value as typeof currency)}
                className={input}
              >
                {exportable.map((item) => (
                  <option
                    key={item.range.currency}
                    value={item.range.currency}
                    aria-label={item.range.currency}
                  >
                    {currencyOptionLabel(item.range.currency)}
                  </option>
                ))}
              </ComboBox>
            </label>
            {(["csv", "xlsx", "pdf"] as const).map((format) => (
              <button
                key={format}
                type="button"
                disabled={!!downloading}
                onClick={async () => {
                  setDownloading(format);
                  setError("");
                  try {
                    const params = new URLSearchParams({
                      preset: "custom",
                      from: report.range.from,
                      to: report.range.to,
                      currency,
                      format,
                      language,
                    });
                    const response = await fetch(`/api/reports?${params}`);
                    if (!response.ok) {
                      const body = await response.json();
                      setError(body.code ?? "exportFailed");
                      return;
                    }
                    const url = URL.createObjectURL(await response.blob());
                    const link = document.createElement("a");
                    link.href = url;
                    link.download = `moneytrack-${report.range.from}-${report.range.to}-${currency}.${format}`;
                    link.click();
                    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
                  } catch {
                    setError("exportFailed");
                  } finally {
                    setDownloading("");
                  }
                }}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-2.5 text-xs font-medium disabled:opacity-50 dark:border-slate-700"
              >
                <Download size={14} aria-hidden="true" />
                {downloading === format ? t.downloading : t[format]}
              </button>
            ))}
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-emerald-800 px-3 py-2.5 text-xs text-white"
            >
              <Printer size={14} aria-hidden="true" />
              {t.print}
            </button>
          </div>
        )}
      </header>
      <form
        ref={formRef}
        onChange={onChange}
        onSubmit={(event) => {
          event.preventDefault();
          apply();
        }}
        className={`${panelClass} report-controls no-print grid grid-cols-1 items-end gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3`}
      >
        <input type="hidden" hidden name="preset" value={preset} />
        <DateRangePicker
          from={range.from}
          to={range.to}
          max={today}
          timeZone={base.range.timeZone}
          busy={pending}
          onChange={(from, to) => {
            setRange({ from, to });
            const nextPreset = from && to ? "custom" : "this-month";
            setPreset(nextPreset);
            apply({ from, to, preset: nextPreset });
          }}
        />
        <label className="block min-w-0 text-xs font-medium text-slate-600 dark:text-slate-400">
          {t.currency}
          <ComboBox
            name="currency"
            defaultValue={filterCurrency === "both" ? "all" : filterCurrency}
            className={input}
          >
            <option value="all">All</option>
            {["MMK", "THB", "USD"].map((value) => (
              <option key={value} value={value} aria-label={value}>
                {currencyOptionLabel(value)}
              </option>
            ))}
          </ComboBox>
        </label>
      </form>
      {error && (
        <p role="alert" className="no-print rounded-xl bg-red-50 p-4 text-sm text-red-800">
          {t[error as keyof typeof t] ?? t.exportFailed}
        </p>
      )}
      <DebtPaymentSummary totals={debtPayments} />
      <AccountLoanSummary totals={accountLoans} />
      {visible.length === 0 ? (
        <p role="status" className={`${panelClass} p-5 text-sm text-slate-500 dark:text-slate-400`}>
          {debtPayments.length > 0 || accountLoans.length > 0
            ? language === "my"
              ? "ရွေးထားသောကာလနှင့် ငွေကြေးအတွက် ဝင်ငွေ/ထွက်ငွေမှတ်တမ်း မရှိပါ။"
              : "No income or expense entries for this period and currency."
            : language === "my"
              ? "ရွေးထားသောကာလနှင့် ငွေကြေးအတွက် မှတ်တမ်းမရှိပါ။"
              : "No entries for this period and currency."}
        </p>
      ) : (
        <>
          <section
            aria-label="Report summary"
            className="report-summary-grid grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3"
          >
            {cards.map((card) => (
              <article key={card.key} className={`${panelClass} report-panel min-w-0 p-5`}>
                <h2 className="text-xs font-medium leading-loose text-slate-500 dark:text-slate-400">
                  {card.title}
                </h2>
                <div className="mt-4 space-y-3">
                  {visible.map((item) => {
                    const hint =
                      card.key === "topCategory"
                        ? language === "my"
                          ? item.summary.topCategory?.nameMy
                          : item.summary.topCategory?.name
                        : card.key === "biggestExpense"
                          ? language === "my"
                            ? item.summary.biggestExpense?.categoryMy
                            : item.summary.biggestExpense?.category
                          : card.key === "averageDaily"
                            ? `${item.range.days} ${language === "my" ? "ရက်" : "days"}`
                            : "";
                    return (
                      <div
                        key={item.range.currency}
                        role="group"
                        aria-label={item.range.currency}
                        className="min-w-0 border-b border-slate-100 pb-3 last:border-0 last:pb-0 dark:border-slate-800"
                      >
                        <p className="break-words text-xl font-semibold tabular-nums">
                          {formatMoney(
                            metricValue(item, card.key),
                            item.range.currency,
                            language,
                            "code",
                          )}
                        </p>
                        {hint && (
                          <p className="mt-1 break-words text-xs text-slate-500 dark:text-slate-400">
                            {hint}
                          </p>
                        )}
                        <div className="mt-2">
                          <ComparisonText
                            value={item.comparison[card.key]}
                            expense={card.key !== "income" && card.key !== "net"}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </article>
            ))}
          </section>
          <section aria-label="Report charts" className="space-y-3">
            <h2 className="text-sm font-semibold">
              {language === "my" ? "ဇယားများ" : "Charts"} · {currencyFlag(currency)}
            </h2>
            <div className="report-chart-grid grid grid-cols-1 gap-6 lg:grid-cols-2">
              <MonthlyReportChart report={report} />
              <CategoryReportChart report={report} />
              <DailyReportChart report={report} />
              <StackedCategoryChart report={report} />
            </div>
          </section>
          <ReportTables reports={visible} />
          <p className="text-[10px] leading-loose text-slate-500">
            {t.generated}:{" "}
            {new Intl.DateTimeFormat(localeFor(language), {
              timeZone: base.range.timeZone,
              dateStyle: "medium",
              timeStyle: "short",
            }).format(new Date(base.generatedAt))}
          </p>
        </>
      )}
    </section>
  );
}
