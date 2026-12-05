import { z } from "zod";
import { fromZonedTime } from "date-fns-tz";
import { dateInput } from "@/lib/transactions/validation";
export const reportFilterSchema = z.object({
  preset: z
    .enum(["this-month", "last-month", "last-3-months", "this-year", "custom"])
    .default("this-month"),
  from: z.preprocess((value) => (value === "" ? undefined : value), dateInput.optional()),
  to: z.preprocess((value) => (value === "" ? undefined : value), dateInput.optional()),
  currency: z.enum(["MMK", "USD", "THB"]).optional(),
  format: z.enum(["json", "csv", "xlsx", "pdf"]).default("json"),
  language: z.enum(["my", "en"]).optional(),
});
export type ReportFilters = z.infer<typeof reportFilterSchema>;
const date = (value: string) => new Date(`${value}T12:00:00Z`);
const iso = (value: Date) => value.toISOString().slice(0, 10);
export function shiftDate(value: string, days: number) {
  const result = date(value);
  result.setUTCDate(result.getUTCDate() + days);
  return iso(result);
}
export function calendarDays(from: string, to: string) {
  return Math.round((date(to).getTime() - date(from).getTime()) / 86400000) + 1;
}
export function resolveReportRange(filters: ReportFilters, today: string, timeZone: string) {
  let from = `${today.slice(0, 7)}-01`,
    to = today;
  if (filters.preset === "last-month") {
    const previous = date(from);
    previous.setUTCMonth(previous.getUTCMonth() - 1);
    from = iso(previous);
    to = shiftDate(`${today.slice(0, 7)}-01`, -1);
  }
  if (filters.preset === "last-3-months") {
    const start = date(from);
    start.setUTCMonth(start.getUTCMonth() - 2);
    from = iso(start);
  }
  if (filters.preset === "this-year") from = `${today.slice(0, 4)}-01-01`;
  if (filters.preset === "custom") {
    if (!filters.from || !filters.to) throw new Error("invalidRange");
    from = filters.from;
    to = filters.to;
  }
  const days = calendarDays(from, to);
  if (from > to || to > today || days > 1096 || from < "1900-01-01")
    throw new Error("invalidRange");
  const previousFrom = shiftDate(from, -days),
    previousTo = shiftDate(from, -1);
  return {
    from,
    to,
    previousFrom,
    previousTo,
    days,
    start: fromZonedTime(`${from}T00:00:00`, timeZone),
    end: fromZonedTime(`${shiftDate(to, 1)}T00:00:00`, timeZone),
    previousStart: fromZonedTime(`${previousFrom}T00:00:00`, timeZone),
    previousEnd: fromZonedTime(`${from}T00:00:00`, timeZone),
  };
}
