import { UTCDate } from "@date-fns/utc";
import {
  startOfWeek,
  subDays,
  startOfMonth,
  endOfMonth,
  subMonths,
  startOfQuarter,
  endOfQuarter,
  subQuarters,
  startOfYear,
} from "date-fns";
export function calendarDay(value?: string) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const date = new UTCDate(`${value}T12:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
    ? date
    : undefined;
}
export const calendarDayValue = (date: Date) => date.toISOString().slice(0, 10);
export type RangePreset =
  | "today"
  | "yesterday"
  | "last-7-days"
  | "last-week"
  | "this-month"
  | "last-month"
  | "last-3-months"
  | "last-quarter"
  | "this-year";
export function presetDateRange(preset: RangePreset, today: string, weekStartsOn: 0 | 1) {
  const date = calendarDay(today);
  if (!date) throw new Error("Invalid current date");
  let from: Date = date,
    to: Date = date;
  if (preset === "yesterday") from = to = subDays(date, 1);
  if (preset === "last-7-days") from = subDays(date, 6);
  if (preset === "last-week") {
    to = subDays(startOfWeek(date, { weekStartsOn }), 1);
    from = subDays(to, 6);
  }
  if (preset === "this-month") from = startOfMonth(date);
  if (preset === "last-3-months") from = startOfMonth(subMonths(date, 2));
  if (preset === "last-month") {
    from = startOfMonth(subMonths(date, 1));
    to = endOfMonth(from);
  }
  if (preset === "last-quarter") {
    from = startOfQuarter(subQuarters(date, 1));
    to = endOfQuarter(from);
  }
  if (preset === "this-year") from = startOfYear(date);
  return { from: calendarDayValue(from), to: calendarDayValue(to) };
}
