import type { Language } from "@/lib/dashboard/types";
import type { ReportData } from "./types";
import { reportLabels } from "./labels";
import { buildCsv } from "@/lib/transactions/pure";
export type ExportCell = string | number;
export function reportTables(
  report: ReportData,
  language: Language,
): { name: string; title: string; rows: ExportCell[][]; note?: string }[] {
  const t = reportLabels(language),
    currency = report.range.currency;
  const metrics = ["income", "expense", "net", "averageDaily"] as const;
  const loans = (report.accountLoans ?? []).filter((row) => row.currency === currency);
  return [
    {
      name: "Summary",
      title: t.summary,
      rows: [
        [t.range, report.range.from, report.range.to, currency],
        [t.previous, report.range.previousFrom, report.range.previousTo],
        [t.timezone, report.range.timeZone],
        [t.generated, report.generatedAt],
        [t.summary, t.amount, t.previousValue, t.change],
        ...metrics.map((key) => [
          t[key],
          report.summary[key],
          report.comparison[key].previous,
          report.comparison[key].change ?? t.noBaseline,
        ]),
        [
          t.topCategory,
          language === "my"
            ? (report.summary.topCategory?.nameMy ?? "")
            : (report.summary.topCategory?.name ?? ""),
          report.summary.topCategory?.amount ?? "0.00",
        ],
        [t.biggestExpense, report.summary.biggestExpense?.amount ?? "0.00"],
      ],
    },
    ...(loans.length
      ? [
          {
            name: "Account loans",
            title: t.accountLoans,
            note: t.accountLoansExcluded,
            rows: [
              [t.type, t.amount, t.count, t.currency],
              ...(["LOAN", "REPAYMENT"] as const).flatMap((type) =>
                loans
                  .filter((row) => row.type === type)
                  .map((row) => [
                    type === "LOAN" ? t.accountLoansLent : t.accountLoanRepayments,
                    row.amount,
                    row.count,
                    row.currency,
                  ]),
              ),
            ],
          },
        ]
      : []),
    {
      name: "Categories",
      title: t.categoryTable,
      rows: [
        [t.category, t.amount, t.percent, t.count, t.average, t.currency],
        ...report.categories.map((row) => [
          language === "my" ? row.nameMy : row.name,
          row.amount,
          row.percent,
          row.count,
          row.average,
          currency,
        ]),
      ],
    },
    {
      name: "Accounts",
      title: t.accountTable,
      rows: [
        [t.account, t.in, t.out, t.net, t.count, t.currency],
        ...report.accounts.map((row) => [
          row.name,
          row.income,
          row.expense,
          row.net,
          row.count,
          currency,
        ]),
      ],
    },
    {
      name: "Top 10",
      title: t.topTen,
      rows: [
        [t.date, t.type, t.category, t.account, t.amount, t.currency, t.note],
        ...report.transactions.map((row) => [
          row.date,
          row.type === "INCOME" ? t.in : t.out,
          language === "my" ? row.categoryMy : row.category,
          row.account,
          row.amount,
          currency,
          row.note,
        ]),
      ],
    },
    {
      name: "Monthly",
      title: t.monthly,
      rows: [
        [t.month, t.in, t.out, t.currency],
        ...report.monthly.map((row) => [row.month, row.income, row.expense, currency]),
      ],
    },
    {
      name: "Daily",
      title: t.daily,
      rows: [
        [t.date, t.out, t.currency],
        ...report.daily.map((row) => [row.date, row.expense, currency]),
      ],
    },
    {
      name: "Category trends",
      title: t.trends,
      rows: [
        [
          t.month,
          ...report.categories.map((c) => (language === "my" ? c.nameMy : c.name)),
          t.currency,
        ],
        ...report.categoryTrends.map((row) => [
          row.month,
          ...report.categories.map((c) => row.values[c.id] ?? "0.00"),
          currency,
        ]),
      ],
    },
  ];
}
export const exportReportCsv = (report: ReportData, language: Language) =>
  buildCsv(
    reportTables(report, language).flatMap((table) => [
      [table.title],
      ...table.rows.map((row) => row.map(String)),
      ...(table.note ? [[table.note]] : []),
      [],
    ]),
  );
