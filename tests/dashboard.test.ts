import { test } from "vitest";
import assert from "node:assert/strict";
import {
  budgetPercent,
  dashboardPeriod,
  fillTrend,
  formatMoney,
  summaryTotals,
} from "../lib/dashboard/math";
import { quickEntrySchema } from "../lib/dashboard/entry-validation";

test("monthly totals use exact decimal arithmetic and undefined savings with zero income", () => {
  assert.deepEqual(summaryTotals("100.10", "30.05"), {
    income: "100.10",
    expense: "30.05",
    balance: "70.05",
    savingsRate: "70.0",
  });
  assert.equal(summaryTotals("0", "50").savingsRate, null);
  assert.equal(summaryTotals("100", "150").savingsRate, "-50.0");
  assert.equal(summaryTotals("999999999999999999.99", "0.01").balance, "999999999999999999.98");
});
test("money formatting preserves full decimal precision beyond Number safe integers", () => {
  assert.equal(formatMoney("999999999999999999.99", "USD", "en"), "$999,999,999,999,999,999.99");
  assert.equal(formatMoney("-0.01", "USD", "en"), "-$0.01");
  assert.equal(formatMoney("0.1", "USD", "en"), "$0.10");
  assert.match(formatMoney("1234.56", "MMK", "my"), /၁/);
  assert.match(formatMoney("1234.56", "THB", "en"), /1,234.56/);
});
test("Myanmar month rollover uses the user local date rather than UTC", () => {
  const range = dashboardPeriod(new Date("2026-11-30T18:00:00Z"), "Asia/Yangon");
  assert.equal(range.today, "2026-12-01");
  assert.equal(range.monthStart.toISOString(), "2026-11-30T17:30:00.000Z");
  assert.deepEqual(range.months, [
    "2026-07",
    "2026-08",
    "2026-09",
    "2026-10",
    "2026-11",
    "2026-12",
  ]);
  assert.equal(range.trendStart.toISOString(), "2026-06-30T17:30:00.000Z");
});
test("month ranges respect DST and cross-year six-month histories", () => {
  const range = dashboardPeriod(new Date("2026-03-15T12:00:00Z"), "America/New_York");
  assert.equal(range.monthStart.toISOString(), "2026-03-01T05:00:00.000Z");
  assert.deepEqual(range.months, [
    "2025-10",
    "2025-11",
    "2025-12",
    "2026-01",
    "2026-02",
    "2026-03",
  ]);
  assert.equal(
    dashboardPeriod(new Date("2026-11-01T00:00:00Z"), "invalid/zone").timeZone,
    "Asia/Yangon",
  );
});
test("trend includes zero months and budgets retain overruns rather than clipping the number", () => {
  assert.deepEqual(
    fillTrend(["2026-10", "2026-11"], [{ month: "2026-11", type: "INCOME", amount: "12.34" }]),
    [
      { month: "2026-10", income: "0.00", expense: "0.00" },
      { month: "2026-11", income: "12.34", expense: "0.00" },
    ],
  );
  assert.equal(budgetPercent("125", "100"), "125.0");
  assert.equal(budgetPercent("1", "0"), "0.0");
});
const entry = {
  kind: "EXPENSE",
  requestKey: "6b5a7a5b-caba-4f84-922e-b2850346ae3f",
  accountId: "account",
  categoryId: "category",
  amount: "12.34",
  date: "2026-11-29",
};
test("quick entries reject invalid, excessive precision, zero and overflowing amounts", () => {
  assert.equal(quickEntrySchema.safeParse(entry).success, true);
  for (const amount of ["0", "0.00", "-1", "1e3", "1.234", "9999999999999999999", "NaN"]) {
    assert.equal(quickEntrySchema.safeParse({ ...entry, amount }).success, false, amount);
  }
  assert.equal(
    quickEntrySchema.safeParse({ ...entry, amount: "999999999999999999.99" }).success,
    true,
  );
});
test("quick entries reject rolled-over dates and transfers to the same account", () => {
  assert.equal(quickEntrySchema.safeParse({ ...entry, date: "2026-02-30" }).success, false);
  assert.equal(
    quickEntrySchema.safeParse({ ...entry, kind: "TRANSFER", toAccountId: "account" }).success,
    false,
  );
  assert.equal(
    quickEntrySchema.safeParse({ ...entry, kind: "TRANSFER", toAccountId: "another-account" })
      .success,
    true,
  );
  assert.equal(quickEntrySchema.safeParse({ ...entry, categoryId: undefined }).success, false);
});
