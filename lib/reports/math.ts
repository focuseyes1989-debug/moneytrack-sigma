import { Money } from "@/lib/dashboard/math";
import { shiftDate } from "./range";
import type { ReportData } from "./types";
export function percentChange(current: string, previous: string): string | null {
  const base = new Money(previous),
    value = new Money(current);
  if (base.isZero()) return value.isZero() ? "0.00" : null;
  return value.minus(base).div(base.abs()).times(100).toFixed(2);
}
export function monthKeys(from: string, to: string): string[] {
  const result: string[] = [];
  const date = new Date(`${from.slice(0, 7)}-01T12:00:00Z`);
  while (date.toISOString().slice(0, 7) <= to.slice(0, 7)) {
    result.push(date.toISOString().slice(0, 7));
    date.setUTCMonth(date.getUTCMonth() + 1);
  }
  return result;
}
export function dayKeys(from: string, to: string): string[] {
  const result: string[] = [];
  for (let day = from; day <= to; day = shiftDate(day, 1)) result.push(day);
  return result;
}
export const reportPalette = ["#059669", "#38bdf8", "#f59e0b", "#8b5cf6", "#f97316", "#ec4899"];
export function reportPlotSeries(report: ReportData, otherLabel: string) {
  const selected = report.categories.slice(0, 5);
  const remaining = report.categories.slice(5);
  const series = selected.map((category, index) => ({
    key: `v${index}`,
    id: category.id,
    name: category.name,
    nameMy: category.nameMy,
    color:
      category.color && /^#[a-f0-9]{6}$/i.test(category.color)
        ? category.color
        : reportPalette[index],
    amount: category.amount,
  }));
  if (remaining.length)
    series.push({
      key: "v5",
      id: "other",
      name: otherLabel,
      nameMy: otherLabel,
      color: "#64748b",
      amount: remaining.reduce((sum, row) => sum.plus(row.amount), new Money(0)).toFixed(2),
    });
  return {
    series,
    trends: report.categoryTrends.map((row) => ({
      month: row.month,
      values: Object.fromEntries(
        series.map((item) => [
          item.key,
          item.id === "other"
            ? remaining
                .reduce((sum, category) => sum.plus(row.values[category.id] ?? "0"), new Money(0))
                .toFixed(2)
            : (row.values[item.id] ?? "0.00"),
        ]),
      ),
    })),
  };
}
