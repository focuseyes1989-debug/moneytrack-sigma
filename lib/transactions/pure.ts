import { fromZonedTime } from "date-fns-tz";
import { Money } from "@/lib/dashboard/math";
export function balanceDelta(type: "INCOME" | "EXPENSE", amount: string, reverse = false): string {
  return new Money(amount).times((type === "INCOME" ? 1 : -1) * (reverse ? -1 : 1)).toFixed(2);
}
export function csvCell(value: string): string {
  // Prevent spreadsheet formula execution, even after leading whitespace.
  const safe = /^[\s]*[=+\-@\t\r\n]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}
export function buildCsv(rows: string[][]): string {
  return "\uFEFF" + rows.map((row) => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
}
export function nextOccurrence(
  anchor: string,
  frequency: string,
  timeZone: string,
  now: Date,
): Date {
  const base = new Date(`${anchor}T12:00:00Z`);
  const year = base.getUTCFullYear(),
    month = base.getUTCMonth(),
    day = base.getUTCDate();
  const days = Math.floor((now.getTime() - base.getTime()) / 86400000);
  let step = Math.max(
    1,
    frequency === "DAILY"
      ? days
      : frequency === "WEEKLY"
        ? Math.floor(days / 7)
        : frequency === "MONTHLY"
          ? (now.getUTCFullYear() - year) * 12 + now.getUTCMonth() - month
          : now.getUTCFullYear() - year,
  );
  for (;;) {
    let local: Date;
    if (frequency === "DAILY" || frequency === "WEEKLY")
      local = new Date(base.getTime() + step * (frequency === "DAILY" ? 1 : 7) * 86400000);
    else {
      const target = new Date(
        Date.UTC(
          year + (frequency === "YEARLY" ? step : 0),
          month + (frequency === "MONTHLY" ? step : 0),
          1,
          12,
        ),
      );
      const lastDay = new Date(
        Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
      ).getUTCDate();
      target.setUTCDate(Math.min(day, lastDay));
      local = target;
    }
    const instant = fromZonedTime(`${local.toISOString().slice(0, 10)}T12:00:00`, timeZone);
    if (instant > now) return instant;
    step++;
  }
}
