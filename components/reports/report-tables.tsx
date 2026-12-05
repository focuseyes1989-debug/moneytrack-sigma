"use client";
import { formatCurrencyMoney as formatMoney, currencyFlag } from "@/lib/currency-display";
import Link from "next/link";
import type { ReportData, ReportCategory } from "@/lib/reports/types";
import { localeFor } from "@/lib/dashboard/math";
import { panelClass } from "@/components/dashboard/ui";
import { useReportLanguage } from "./language";

function Table({
  title,
  heads,
  children,
}: {
  title: string;
  heads: string[];
  children: React.ReactNode;
}) {
  return (
    <section className={`${panelClass} report-panel overflow-hidden`}>
      <h2 className="px-5 pb-4 pt-5 text-base font-semibold leading-loose">{title}</h2>
      <div className="report-table-wrap overflow-x-auto">
        <table className="w-full text-left text-xs">
          <caption className="sr-only">{title}</caption>
          <thead className="bg-slate-50 text-slate-500 dark:bg-slate-950 dark:text-slate-400">
            <tr>
              {heads.map((head) => (
                <th key={head} scope="col" className="p-4 font-medium">
                  {head}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">{children}</tbody>
        </table>
      </div>
    </section>
  );
}
const cell = "p-4 leading-loose tabular-nums";
type CategoryValues = {
  row: ReportCategory;
  values: { currency: ReportData["range"]["currency"]; row: ReportCategory }[];
};
function groupedCategories(reports: ReportData[], groups = false): CategoryValues[] {
  const result = new Map<string, CategoryValues>();
  for (const report of reports)
    for (const row of groups ? (report.categoryGroups ?? []) : report.categories) {
      const entry = result.get(row.id) ?? { row, values: [] };
      entry.values.push({ currency: report.range.currency, row });
      result.set(row.id, entry);
    }
  return Array.from(result.values());
}
export function ReportTables({ reports }: { reports: ReportData[] }) {
  const { t, language } = useReportLanguage();
  const categories = groupedCategories(reports),
    groups = groupedCategories(reports, true);
  const accounts = reports.flatMap((report) =>
    report.accounts.map((row) => ({ row, currency: report.range.currency })),
  );
  const empty = (columns: number) => (
    <tr>
      <td colSpan={columns} className="p-6 text-center text-slate-500">
        {t.noActivity}
      </td>
    </tr>
  );
  const lines = (
    values: CategoryValues["values"],
    field: "amount" | "average" | "percent" | "count",
  ) => (
    <div className="space-y-2">
      {values.map(({ currency, row }) => (
        <div role="group" aria-label={currency} key={currency} className="whitespace-nowrap">
          {field === "amount" || field === "average" ? (
            formatMoney(row[field], currency, language, "code")
          ) : (
            <>
              <span className="text-[10px] text-slate-500">{currencyFlag(currency)}</span>{" "}
              {field === "percent"
                ? new Intl.NumberFormat(localeFor(language), {
                    style: "percent",
                    maximumFractionDigits: 2,
                  }).format(Number(row.percent) / 100)
                : row.count}
            </>
          )}
        </div>
      ))}
    </div>
  );
  return (
    <div className="space-y-6">
      {groups.length > 0 && (
        <Table
          title={
            language === "my"
              ? "Group အလိုက် စုစုပေါင်း (Subcategories ပါဝင်သည်)"
              : "Group totals (including subcategories)"
          }
          heads={[t.category, t.amount, t.count]}
        >
          {groups.map(({ row, values }) => (
            <tr key={row.id}>
              <th scope="row" className={`${cell} text-left font-medium`}>
                {language === "my" ? row.nameMy : row.name}
              </th>
              <td className={cell}>{lines(values, "amount")}</td>
              <td className={cell}>{lines(values, "count")}</td>
            </tr>
          ))}
        </Table>
      )}
      <Table title={t.categoryTable} heads={[t.category, t.amount, t.percent, t.count, t.average]}>
        {categories.length
          ? categories.map(({ row, values }) => (
              <tr key={row.id}>
                <th scope="row" className={`${cell} text-left font-medium`}>
                  {language === "my" ? row.nameMy : row.name}
                </th>
                <td className={cell}>{lines(values, "amount")}</td>
                <td className={cell}>{lines(values, "percent")}</td>
                <td className={cell}>{lines(values, "count")}</td>
                <td className={cell}>{lines(values, "average")}</td>
              </tr>
            ))
          : empty(5)}
      </Table>
      <Table title={t.accountTable} heads={[t.account, t.in, t.out, t.net, t.count]}>
        {accounts.length
          ? accounts.map(({ row, currency }) => (
              <tr key={row.id}>
                <th scope="row" className={`${cell} text-left font-medium`}>
                  {row.name}
                </th>
                <td className={cell}>{formatMoney(row.income, currency, language, "code")}</td>
                <td className={cell}>{formatMoney(row.expense, currency, language, "code")}</td>
                <td className={cell}>{formatMoney(row.net, currency, language, "code")}</td>
                <td className={cell}>{row.count}</td>
              </tr>
            ))
          : empty(5)}
      </Table>
      <Table title={t.topTen} heads={[t.date, t.type, t.category, t.account, t.amount, t.note]}>
        {reports.flatMap((report) =>
          report.transactions.length
            ? [
                <tr key={`${report.range.currency}-title`}>
                  <th
                    colSpan={6}
                    scope="rowgroup"
                    className="bg-slate-50 px-4 py-2 text-left font-semibold dark:bg-slate-950"
                  >
                    {currencyFlag(report.range.currency)}
                  </th>
                </tr>,
                ...report.transactions.map((row) => (
                  <tr key={row.id}>
                    <td className={`${cell} whitespace-nowrap`}>{row.date}</td>
                    <td className={cell}>{row.type === "INCOME" ? t.in : t.out}</td>
                    <td className={cell}>
                      <Link
                        href={`/transactions/${row.id}`}
                        className="text-emerald-700 underline underline-offset-4 dark:text-emerald-400"
                      >
                        {language === "my" ? row.categoryMy : row.category}
                      </Link>
                    </td>
                    <td className={cell}>{row.account}</td>
                    <td className={`${cell} whitespace-nowrap`}>
                      {formatMoney(row.amount, report.range.currency, language, "code")}
                    </td>
                    <td className={`${cell} min-w-[10rem] max-w-xs break-words`}>
                      {row.note || "—"}
                    </td>
                  </tr>
                )),
              ]
            : [],
        )}
      </Table>
    </div>
  );
}
