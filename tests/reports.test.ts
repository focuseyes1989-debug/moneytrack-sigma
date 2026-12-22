import { test } from "vitest";
import assert from "node:assert/strict";
import * as XLSX from "xlsx";
import { parse } from "csv-parse/sync";
import { reportFilterSchema, resolveReportRange, calendarDays } from "../lib/reports/range";
import { percentChange, reportPlotSeries, monthKeys, dayKeys } from "../lib/reports/math";
import { exportReportCsv, reportTables } from "../lib/reports/export-tables";
import { exportReportXlsx } from "../lib/reports/export-xlsx";
import { sampleReport } from "./fixtures/report";
const filters = (preset: string, extra = {}) => reportFilterSchema.parse({ preset, ...extra });
test("report presets have explicit month/year semantics and equal-day comparisons", () => {
  const range = resolveReportRange(filters("last-month"), "2026-03-15", "Asia/Yangon");
  assert.equal(range.from, "2026-02-01");
  assert.equal(range.to, "2026-02-28");
  assert.equal(range.days, 28);
  assert.equal(range.previousFrom, "2026-01-04");
  assert.equal(range.previousTo, "2026-01-31");
  assert.equal(
    resolveReportRange(filters("last-3-months"), "2026-01-15", "Asia/Yangon").from,
    "2025-11-01",
  );
  assert.equal(resolveReportRange(filters("this-year"), "2026-11-29", "UTC").from, "2026-01-01");
});
test("local range endpoints are DST-safe and count zero-spend calendar days", () => {
  const range = resolveReportRange(
    filters("custom", { from: "2026-03-07", to: "2026-03-09" }),
    "2026-11-29",
    "America/New_York",
  );
  assert.equal(range.days, 3);
  assert.equal(range.start.toISOString(), "2026-03-07T05:00:00.000Z");
  assert.equal(range.end.toISOString(), "2026-03-10T04:00:00.000Z");
  assert.equal(calendarDays("2024-02-28", "2024-03-01"), 3);
});
test("report ranges reject missing, reversed, future and excessively long ranges", () => {
  for (const extra of [
    {},
    { from: "2026-12-01", to: "2026-11-01" },
    { from: "2026-11-01", to: "2026-12-01" },
    { from: "2020-01-01", to: "2026-11-29" },
  ]) {
    assert.throws(
      () => resolveReportRange(filters("custom", extra), "2026-11-29", "UTC"),
      /invalidRange/,
    );
  }
  assert.equal(reportFilterSchema.safeParse({ currency: "EUR" }).success, false);
});
test("comparison handles zero baselines and negative net savings without sign reversal", () => {
  assert.equal(percentChange("10", "0"), null);
  assert.equal(percentChange("0", "0"), "0.00");
  assert.equal(percentChange("-5", "-10"), "50.00");
  assert.equal(percentChange("75", "100"), "-25.00");
  assert.equal(percentChange("1000000000000000000.00", "999999999999999999.99"), "0.00");
});
test("bucket helpers fill calendar gaps and chart Other preserves exact totals", () => {
  assert.deepEqual(monthKeys("2025-12-20", "2026-02-01"), ["2025-12", "2026-01", "2026-02"]);
  assert.deepEqual(dayKeys("2024-02-28", "2024-03-01"), ["2024-02-28", "2024-02-29", "2024-03-01"]);
  const report = structuredClone(sampleReport);
  report.categories = Array.from({ length: 7 }, (_, i) => ({
    ...report.categories[0],
    id: `c${i}`,
    amount: "0.10",
  }));
  report.categoryTrends = [
    {
      month: "2026-11",
      values: Object.fromEntries(report.categories.map((row) => [row.id, row.amount])),
    },
  ];
  const series = reportPlotSeries(report, "Other");
  assert.equal(series.series.length, 6);
  assert.equal(series.series[5].amount, "0.20");
  assert.equal(series.trends[0].values.v5, "0.20");
});
test("report CSV is Unicode-safe and neutralizes formula-like notes", () => {
  const csv = exportReportCsv(sampleReport, "my");
  assert.ok(csv.startsWith("\uFEFF"));
  assert.ok(csv.includes("အစားအသောက်"));
  assert.ok(csv.includes("'=1+1"));
});
test("Excel export preserves exact money and stores formula-like notes as string cells", () => {
  const report = structuredClone(sampleReport);
  report.categories[0].amount = "999999999999999999.99";
  const buffer = exportReportXlsx(report, "en"),
    workbook = XLSX.read(buffer, { type: "buffer" });
  assert.equal(workbook.SheetNames.length, 7);
  assert.equal(workbook.Sheets.Categories.B2.v, "999999999999999999.99");
  assert.equal(workbook.Sheets.Categories.B2.t, "s");
  const top = workbook.Sheets["Top 10"];
  assert.equal(top.G5.v, "=1+1");
  assert.equal(top.G5.t, "s");
  assert.equal(top.G5.f, undefined);
});
test("CSV and Excel put internal loan totals in a separate section and leave all income/expense values unchanged", () => {
  const report = structuredClone(sampleReport);
  const summary = structuredClone(report.summary);
  report.accountLoans = [
    { type: "LOAN", currency: "MMK", amount: "999999999999999999.99", count: 1 },
    { type: "REPAYMENT", currency: "MMK", amount: "2500.25", count: 2 },
    { type: "LOAN", currency: "THB", amount: "99.00", count: 1 },
  ];
  const tables = reportTables(report, "en");
  const loans = tables.find((table) => table.name === "Account loans")!;
  assert.equal(loans.rows.length, 3);
  assert.deepEqual(loans.rows[1], ["Account loans lent", "999999999999999999.99", 1, "MMK"]);
  assert.deepEqual(loans.rows[2], ["Account loan repayments", "2500.25", 2, "MMK"]);
  const csv = exportReportCsv(report, "en");
  assert.ok(csv.includes("Internal account loans"));
  const rows = parse(csv, { bom: true, relax_column_count: true }) as string[][];
  assert.deepEqual(
    rows.find((row) => row[0] === "Account loan repayments"),
    ["Account loan repayments", "2500.25", "2", "MMK"],
  );
  assert.ok(!rows.some((row) => row[3] === "THB"));
  assert.ok(exportReportCsv(report, "my").includes("Account ချေးပေးငွေစုစုပေါင်း"));
  const workbook = XLSX.read(exportReportXlsx(report, "en"), { type: "buffer" });
  assert.equal(workbook.SheetNames.length, 8);
  const sheet = workbook.Sheets["Account loans"];
  assert.equal(sheet.B2.v, "999999999999999999.99");
  assert.equal(sheet.B2.t, "s");
  assert.equal(sheet.B3.v, "2500.25");
  assert.equal(workbook.Sheets.Summary.B6.v, sampleReport.summary.income);
  assert.equal(workbook.Sheets.Summary.B7.v, sampleReport.summary.expense);
  assert.deepEqual(report.summary, summary);
});
