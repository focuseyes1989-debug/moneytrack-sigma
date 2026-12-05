import { test } from "vitest";
import assert from "node:assert/strict";
import { formatInTimeZone } from "date-fns-tz";
import { occurrenceAt, futureOccurrence, inclusiveEnd } from "../lib/recurring/schedule";
import { recurringSchema, preferencesSchema } from "../lib/recurring/validation";
const schedule = (extra = {}) => ({
  anchorDate: "2024-01-31",
  startsAt: new Date("2024-01-31T05:30Z"),
  frequency: "MONTHLY",
  interval: 1,
  timeZone: "Asia/Yangon",
  scheduleTime: "12:00",
  ...extra,
});
test("calendar recurrence preserves month-end and leap-day anchors across intervals", () => {
  const r = schedule();
  assert.equal(occurrenceAt(r, 1).toISOString(), "2024-02-29T05:30:00.000Z");
  assert.equal(occurrenceAt(r, 2).toISOString(), "2024-03-31T05:30:00.000Z");
  assert.equal(
    occurrenceAt(schedule({ interval: 2 }), 1).toISOString(),
    "2024-03-31T05:30:00.000Z",
  );
  const leap = schedule({ anchorDate: "2024-02-29", frequency: "YEARLY" });
  assert.equal(occurrenceAt(leap, 1).toISOString().slice(0, 10), "2025-02-28");
  assert.equal(occurrenceAt(leap, 4).toISOString().slice(0, 10), "2028-02-29");
});
test("DST gaps move to first valid minute; folds resolve to one stable instant", () => {
  const r = schedule({
    anchorDate: "2026-03-07",
    frequency: "DAILY",
    timeZone: "America/New_York",
    scheduleTime: "02:30",
  });
  assert.equal(
    formatInTimeZone(occurrenceAt(r, 1), r.timeZone, "yyyy-MM-dd HH:mm"),
    "2026-03-08 03:00",
  );
  assert.equal(
    formatInTimeZone(occurrenceAt(r, 2), r.timeZone, "yyyy-MM-dd HH:mm"),
    "2026-03-09 02:30",
  );
  const fold = schedule({ anchorDate: "2026-11-01", timeZone: r.timeZone, scheduleTime: "01:30" });
  assert.equal(occurrenceAt(fold, 0).getTime(), occurrenceAt(fold, 0).getTime());
  assert.equal(formatInTimeZone(occurrenceAt(fold, 0), fold.timeZone, "HH:mm"), "01:30");
});
test("resume and preview find the first future occurrence without replaying paused dates", () => {
  const r = schedule({ anchorDate: "2020-01-01", frequency: "DAILY" });
  const now = new Date("2026-11-29T06:00Z");
  const next = futureOccurrence(r, now);
  assert.equal(next.at.toISOString(), "2026-11-30T05:30:00.000Z");
  assert.equal(futureOccurrence(r, next.at, next.index).index, next.index + 1);
  assert.ok(futureOccurrence(r, now, next.index + 20).index >= next.index + 20);
});
test("end dates include the full local day even across DST", () => {
  assert.equal(
    inclusiveEnd("2026-03-08", "America/New_York").toISOString(),
    "2026-03-09T03:59:59.999Z",
  );
});
test("rules reject invalid dates, timezones, nonpositive money and mismatched ends", () => {
  const input = {
    name: "Rent",
    type: "EXPENSE",
    amount: "10.00",
    currency: "MMK",
    accountId: "a",
    categoryId: "c",
    frequency: "MONTHLY",
    startDate: "2026-01-31",
    scheduleTime: "12:00",
    timeZone: "Asia/Yangon",
  };
  assert.ok(recurringSchema.safeParse(input).success);
  for (const change of [
    { startDate: "2026-02-30" },
    { timeZone: "Mars/Orbit" },
    { scheduleTime: "24:01" },
    { amount: "0" },
    { interval: 0 },
    { endDate: "2025-01-01" },
  ])
    assert.equal(recurringSchema.safeParse({ ...input, ...change }).success, false);
  assert.equal(preferencesSchema.safeParse({ emailNotifications: "true" }).success, false);
});
