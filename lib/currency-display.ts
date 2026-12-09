import type { Currency } from "@/lib/dashboard/types";
import { formatMoney } from "@/lib/dashboard/math";

const flags: Record<Currency, string> = { MMK: "🇲🇲", THB: "🇹🇭", USD: "🇺🇸" };
/** Presentation only: persisted values and exported currency codes stay unchanged. */
export function currencyFlag(currency: string): string {
  return flags[currency as Currency] ?? currency;
}
export function currencyOptionLabel(currency: string): string {
  return flags[currency as Currency] ? `${currencyFlag(currency)} ${currency}` : currency;
}
export function formatCurrencyMoney(...args: Parameters<typeof formatMoney>): string {
  return formatMoney(args[0], args[1], args[2], "code").replace(args[1], currencyFlag(args[1]));
}
