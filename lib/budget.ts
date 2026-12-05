import { fromZonedTime } from "date-fns-tz";
import { Money } from "@/lib/dashboard/math";
export type BudgetPeriod = "WEEKLY" | "MONTHLY" | "YEARLY";
export type BudgetState = "green" | "amber" | "red";
export function periodDates(date: string, period: BudgetPeriod) {
  const start = new Date(`${date}T12:00:00Z`);
  if (period === "MONTHLY") start.setUTCDate(1);
  if (period === "YEARLY") {
    start.setUTCMonth(0);
    start.setUTCDate(1);
  }
  if (period === "WEEKLY") start.setUTCDate(start.getUTCDate() - ((start.getUTCDay() + 6) % 7));
  const end = new Date(start);
  if (period === "WEEKLY") end.setUTCDate(end.getUTCDate() + 7);
  if (period === "MONTHLY") end.setUTCMonth(end.getUTCMonth() + 1);
  if (period === "YEARLY") end.setUTCFullYear(end.getUTCFullYear() + 1);
  return { startDate: start.toISOString().slice(0, 10), endDate: end.toISOString().slice(0, 10) };
}
export const localBudgetBoundary = (date: string, timeZone: string) =>
  fromZonedTime(`${date}T00:00:00`, timeZone);
export function budgetState(spent: string, limit: string): BudgetState {
  const scaled = new Money(spent).times(100),
    budget = new Money(limit);
  if (scaled.gt(budget.times(90))) return "red";
  return scaled.gte(budget.times(70)) ? "amber" : "green";
}
export function budgetAtThreshold(spent: string, limit: string, percent: number, strict = false) {
  const scaled = new Money(spent).times(100),
    boundary = new Money(limit).times(percent);
  return strict ? scaled.gt(boundary) : scaled.gte(boundary);
}
export type BudgetCalculationRow = {
  id: string;
  amount: string;
  spent: string;
  startDate: string;
  endDate: string;
  previousBudgetId: string | null;
  rollover: boolean;
};
export function calculateBudgetChain<T extends BudgetCalculationRow>(rows: T[]) {
  const results = new Map<
    string,
    T & { carryIn: string; limit: string; remaining: string; percent: string; state: BudgetState }
  >();
  for (const row of [...rows].sort(
    (a, b) => a.startDate.localeCompare(b.startDate) || a.id.localeCompare(b.id),
  )) {
    const parent = row.previousBudgetId ? results.get(row.previousBudgetId) : undefined;
    // Only unused funds roll forward; overspending is not carried as debt.
    const carryIn =
      parent?.rollover && parent.endDate === row.startDate
        ? Money.max(0, parent.remaining)
        : new Money(0);
    const limit = new Money(row.amount).plus(carryIn),
      remaining = limit.minus(row.spent);
    results.set(row.id, {
      ...row,
      carryIn: carryIn.toFixed(2),
      limit: limit.toFixed(2),
      remaining: remaining.toFixed(2),
      percent: limit.gt(0) ? new Money(row.spent).div(limit).times(100).toFixed(2) : "0.00",
      state: budgetState(row.spent, limit.toString()),
    });
  }
  return rows.map((row) => results.get(row.id)!);
}
export function previousMonth(today: string) {
  const date = new Date(`${today.slice(0, 7)}-01T12:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() - 1);
  return date.toISOString().slice(0, 7);
}
export function notificationNeedsReview(
  firstAttempt: Date | null,
  attempts: number,
  now: Date,
): boolean {
  return (
    attempts >= 8 || !!(firstAttempt && now.getTime() - firstAttempt.getTime() >= 23 * 3600000)
  );
}
