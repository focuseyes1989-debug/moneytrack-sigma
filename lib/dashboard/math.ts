import Decimal from "decimal.js";
import { fromZonedTime } from "date-fns-tz";
import type { Currency, Language, TrendPoint } from "./types";

// Extra headroom for aggregation beyond the precision of a single database row.
export const Money = Decimal.clone({ precision: 40 });
export const localeFor = (language: Language) => (language === "my" ? "my-MM" : "en-US");

export function formatMoney(
  value: string,
  currency: Currency,
  language: Language,
  currencyDisplay: "symbol" | "code" = "symbol",
): string {
  const amount = new Money(value);
  const rounded = amount.abs().toFixed(2);
  const [whole, cents] = rounded.split(".");
  const fractionDigits = currency !== "USD" && cents === "00" ? 0 : 2;
  const integer = BigInt(whole);
  const signed = amount.isNegative() ? (integer === 0n ? -0 : -integer) : integer;
  const locale = localeFor(language);
  const fraction = new Intl.NumberFormat(locale, {
    useGrouping: false,
    minimumIntegerDigits: 2,
  }).format(Number(cents));
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    currencyDisplay,
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  })
    .formatToParts(signed)
    .map((part) => (part.type === "fraction" ? fraction : part.value))
    .join("");
}

export function summaryTotals(income: string, expense: string) {
  const incoming = new Money(income);
  const balance = incoming.minus(expense);
  return {
    income: incoming.toFixed(2),
    expense: new Money(expense).toFixed(2),
    balance: balance.toFixed(2),
    savingsRate: incoming.isZero() ? null : balance.div(incoming).times(100).toFixed(1),
  };
}

export function dashboardPeriod(now: Date, requestedZone: string) {
  let timeZone = requestedZone;
  try {
    new Intl.DateTimeFormat("en", { timeZone }).format(now);
  } catch {
    timeZone = "Asia/Yangon";
  }
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    calendar: "gregory",
    numberingSystem: "latn",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const part = (name: string) => parts.find((item) => item.type === name)!.value;
  const year = Number(part("year"));
  const month = Number(part("month"));
  const months = Array.from({ length: 6 }, (_, index) => {
    const date = new Date(Date.UTC(year, month - 6 + index, 1));
    return date.toISOString().slice(0, 7);
  });
  return {
    timeZone,
    today: `${part("year")}-${part("month")}-${part("day")}`,
    months,
    monthStart: fromZonedTime(`${year}-${String(month).padStart(2, "0")}-01T00:00:00`, timeZone),
    trendStart: fromZonedTime(`${months[0]}-01T00:00:00`, timeZone),
  };
}

export function fillTrend(
  months: string[],
  rows: { month: string; type: string; amount: string }[],
): TrendPoint[] {
  return months.map((month) => ({
    month,
    income: rows.find((row) => row.month === month && row.type === "INCOME")?.amount ?? "0.00",
    expense: rows.find((row) => row.month === month && row.type === "EXPENSE")?.amount ?? "0.00",
  }));
}

export function budgetPercent(spent: string, amount: string): string {
  return new Money(amount).gt(0) ? new Money(spent).div(amount).times(100).toFixed(1) : "0.0";
}
