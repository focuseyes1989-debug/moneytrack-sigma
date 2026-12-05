import type { Currency } from "@/lib/dashboard/types";
/** Currency totals remain separate; this selection never applies an exchange rate. */
export function selectedCurrencies(value: unknown, preferred: Currency): Currency[] {
  if (value === "all") return ["MMK", "THB", "USD"];
  if (value === "both" || (value === undefined && preferred !== "USD")) return ["MMK", "THB"];
  return [value === "MMK" || value === "THB" || value === "USD" ? value : preferred];
}

export function reportCurrencies(value: unknown, preferred: Currency): Currency[] {
  return value === undefined ? ["MMK", "THB", "USD"] : selectedCurrencies(value, preferred);
}
