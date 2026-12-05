import { UTCDate } from "@date-fns/utc";
import {
  addDays,
  addMonths,
  addYears,
  addMinutes,
  differenceInCalendarDays,
  differenceInCalendarMonths,
  differenceInCalendarYears,
} from "date-fns";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";

export type Schedule = {
  anchorDate: string | null;
  startsAt: Date;
  frequency: string;
  interval: number;
  timeZone: string;
  scheduleTime: string;
};
export function anchorOf(rule: Schedule) {
  return rule.anchorDate ?? formatInTimeZone(rule.startsAt, rule.timeZone, "yyyy-MM-dd");
}
function wallDate(rule: Schedule) {
  return new UTCDate(`${anchorOf(rule)}T12:00:00Z`);
}
export function occurrenceAt(rule: Schedule, index: number): Date {
  const base = wallDate(rule),
    step = index * rule.interval;
  const date =
    rule.frequency === "DAILY"
      ? addDays(base, step)
      : rule.frequency === "WEEKLY"
        ? addDays(base, step * 7)
        : rule.frequency === "MONTHLY"
          ? addMonths(base, step)
          : addYears(base, step);
  let wall = new UTCDate(`${date.toISOString().slice(0, 10)}T${rule.scheduleTime}:00Z`);
  // A nonexistent DST wall time moves to the first valid minute. Always derive
  // subsequent months from the original anchor (Jan 31 -> Feb 28 -> Mar 31).
  for (let i = 0; i <= 1440; i++, wall = addMinutes(wall, 1)) {
    const intended = wall.toISOString().slice(0, 19);
    const instant = fromZonedTime(intended, rule.timeZone);
    if (formatInTimeZone(instant, rule.timeZone, "yyyy-MM-dd'T'HH:mm:ss") === intended)
      return instant;
  }
  throw new Error("Invalid recurring timezone");
}
export function futureOccurrence(rule: Schedule, now: Date, minimum = 0) {
  const local = new UTCDate(`${formatInTimeZone(now, rule.timeZone, "yyyy-MM-dd")}T12:00:00Z`),
    base = wallDate(rule);
  const distance =
    rule.frequency === "DAILY"
      ? differenceInCalendarDays(local, base)
      : rule.frequency === "WEEKLY"
        ? Math.floor(differenceInCalendarDays(local, base) / 7)
        : rule.frequency === "MONTHLY"
          ? differenceInCalendarMonths(local, base)
          : differenceInCalendarYears(local, base);
  let index = Math.max(minimum, Math.floor(distance / rule.interval));
  let at = occurrenceAt(rule, index);
  while (at <= now) at = occurrenceAt(rule, ++index);
  return { index, at };
}
export function inclusiveEnd(date: string, timeZone: string) {
  const next = addDays(new UTCDate(`${date}T12:00:00Z`), 1)
    .toISOString()
    .slice(0, 10);
  return new Date(fromZonedTime(`${next}T00:00:00`, timeZone).getTime() - 1);
}
