import { test } from "vitest";
import assert from "node:assert/strict";
import {
  periodDates,
  localBudgetBoundary,
  budgetState,
  budgetAtThreshold,
  calculateBudgetChain,
  notificationNeedsReview,
} from "../lib/budget";
import { budgetSchema } from "../lib/budgets/validation";
import { budgetCronAuthorized } from "../lib/budgets/cron-auth";
test("budget periods use Monday weeks, calendar months and calendar years", () => {
  assert.deepEqual(periodDates("2026-01-01", "WEEKLY"), {
    startDate: "2025-12-29",
    endDate: "2026-01-05",
  });
  assert.deepEqual(periodDates("2024-02-29", "MONTHLY"), {
    startDate: "2024-02-01",
    endDate: "2024-03-01",
  });
  assert.deepEqual(periodDates("2026-11-29", "YEARLY"), {
    startDate: "2026-01-01",
    endDate: "2027-01-01",
  });
  assert.equal(
    localBudgetBoundary("2026-11-01", "Asia/Yangon").toISOString(),
    "2026-10-31T17:30:00.000Z",
  );
  assert.equal(
    localBudgetBoundary("2026-03-09", "America/New_York").toISOString(),
    "2026-03-09T04:00:00.000Z",
  );
});
test("colors and notifications use exact boundaries rather than rounded percentages", () => {
  assert.equal(budgetState("69.99", "100"), "green");
  assert.equal(budgetState("70", "100"), "amber");
  assert.equal(budgetState("90", "100"), "amber");
  assert.equal(budgetState("90.01", "100"), "red");
  assert.equal(budgetState("150", "100"), "red");
  assert.equal(budgetAtThreshold("80", "100", 80), true);
  assert.equal(budgetAtThreshold("79.99", "100", 80), false);
  assert.equal(budgetAtThreshold("90", "100", 90, true), false);
  assert.equal(budgetAtThreshold("90.01", "100", 90, true), true);
});
const chain = [
  {
    id: "nov",
    amount: "100.00",
    spent: "40.00",
    startDate: "2026-11-01",
    endDate: "2026-12-01",
    rollover: true,
    previousBudgetId: null,
  },
  {
    id: "dec",
    amount: "100.00",
    spent: "200.00",
    startDate: "2026-12-01",
    endDate: "2027-01-01",
    rollover: true,
    previousBudgetId: "nov",
  },
  {
    id: "jan",
    amount: "100.00",
    spent: "10.00",
    startDate: "2027-01-01",
    endDate: "2027-02-01",
    rollover: false,
    previousBudgetId: "dec",
  },
];
test("rollover chains work out of order, never carry debt and recompute backdated edits", () => {
  const result = calculateBudgetChain(chain.toReversed());
  assert.equal(result.find((row) => row.id === "dec")?.carryIn, "60.00");
  assert.equal(result.find((row) => row.id === "dec")?.remaining, "-40.00");
  assert.equal(result.find((row) => row.id === "jan")?.carryIn, "0.00");
  const updated = calculateBudgetChain([{ ...chain[0], spent: "60.00" }, ...chain.slice(1)]);
  assert.equal(updated[1].carryIn, "40.00");
  assert.equal(updated[1].limit, "140.00");
  const noRollover = calculateBudgetChain([{ ...chain[0], rollover: false }, ...chain.slice(1)]);
  assert.equal(noRollover[1].carryIn, "0.00");
});
test("rollover preserves decimal precision for very large limits", () => {
  const result = calculateBudgetChain([
    { ...chain[0], amount: "999999999999999999.99", spent: "0.01" },
    { ...chain[1], spent: "0.01" },
  ]);
  assert.equal(result[1].limit, "1000000000000000099.98");
  assert.equal(result[1].remaining, "1000000000000000099.97");
});
test("overall budgets require monthly periods and rollover requires renewal", () => {
  const valid = { amount: "100", currency: "MMK", period: "MONTHLY", startDate: "2026-11-29" };
  assert.equal(budgetSchema.safeParse(valid).success, true);
  assert.equal(budgetSchema.parse({ ...valid, categoryId: "" }).categoryId, null);
  assert.equal(budgetSchema.safeParse({ ...valid, period: "WEEKLY" }).success, false);
  assert.equal(budgetSchema.safeParse({ ...valid, rollover: true, repeat: false }).success, false);
  assert.equal(budgetSchema.safeParse({ ...valid, amount: "0" }).success, false);
});
test("email retries stop before the provider deduplication window expires", () => {
  const first = new Date("2026-11-29T00:00:00Z");
  assert.equal(notificationNeedsReview(first, 1, new Date("2026-11-29T22:59:59Z")), false);
  assert.equal(notificationNeedsReview(first, 1, new Date("2026-11-29T23:00:00Z")), true);
  assert.equal(notificationNeedsReview(null, 8, first), true);
});
test("cron bearer authentication rejects missing, short and incorrect secrets", () => {
  const secret = "x".repeat(32);
  assert.equal(budgetCronAuthorized(`Bearer ${secret}`, secret), true);
  assert.equal(budgetCronAuthorized(`Bearer ${secret}x`, secret), false);
  assert.equal(budgetCronAuthorized(null, secret), false);
  assert.equal(budgetCronAuthorized("Bearer undefined", undefined), false);
  assert.equal(budgetCronAuthorized("Bearer short", "short"), false);
});
