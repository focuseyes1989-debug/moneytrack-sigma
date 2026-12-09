import { calendarDay } from "@/lib/transactions/date-range";

export type DateRangePage = "/dashboard" | "/transactions" | "/reports";
export type RangeMemory = { from?: string; to?: string; preset?: string };
const keys = ["from", "to", "preset"] as const;
const presets = new Set([
  "custom",
  "all-time",
  "this-month",
  "last-month",
  "last-3-months",
  "this-year",
]);

export function dateRangeCookie(userId: string, path: DateRangePage) {
  return `moneytrack-range-${encodeURIComponent(userId)}-${path.slice(1)}`;
}

export function parseRangeMemory(raw?: string): RangeMemory | null {
  if (!raw || raw.length > 512) return null;
  try {
    const value: unknown = JSON.parse(decodeURIComponent(raw));
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    const range = value as Record<string, unknown>;
    if (Object.keys(range).some((key) => !keys.includes(key as (typeof keys)[number]))) return null;
    for (const key of ["from", "to"] as const)
      if (range[key] !== undefined && (typeof range[key] !== "string" || !calendarDay(range[key])))
        return null;
    if (range.from && range.to && String(range.from) > String(range.to)) return null;
    if (
      range.preset !== undefined &&
      (typeof range.preset !== "string" || !presets.has(range.preset))
    )
      return null;
    if (range.preset === "custom" && (!range.from || !range.to)) return null;
    return range as RangeMemory;
  } catch {
    return null;
  }
}

export function rememberedRangeUrl(
  path: DateRangePage,
  params: Record<string, string | string[] | undefined>,
  raw?: string,
) {
  // Explicit links and browser history always take priority over a preference.
  if (keys.some((key) => params[key] !== undefined)) return null;
  const saved = parseRangeMemory(raw);
  if (!saved || !Object.keys(saved).length) return null;
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    for (const entry of Array.isArray(value) ? value : value === undefined ? [] : [value])
      query.append(key, entry);
  }
  for (const key of keys) if (saved[key]) query.set(key, saved[key]);
  return `${path}?${query}`;
}

export function rememberDateRange(userId: string, path: DateRangePage, range: RangeMemory) {
  const value = encodeURIComponent(JSON.stringify(range));
  if (!parseRangeMemory(value)) return;
  try {
    document.cookie = `${dateRangeCookie(userId, path)}=${value}; Path=/; Max-Age=31536000; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
  } catch {
    /* Date filters still work if the browser blocks preference cookies. */
  }
}
