import { describe, expect, it } from "vitest";
import { dateRangeCookie, parseRangeMemory, rememberedRangeUrl } from "@/lib/date-range-memory";
const raw = encodeURIComponent(
  JSON.stringify({ from: "2026-11-01", to: "2026-11-30", preset: "custom" }),
);
describe("date range memory", () => {
  it("scopes preferences to a user and page", () => {
    expect(dateRangeCookie("a", "/dashboard")).not.toBe(dateRangeCookie("b", "/dashboard"));
    expect(dateRangeCookie("a", "/dashboard")).not.toBe(dateRangeCookie("a", "/reports"));
  });
  it("restores dates while preserving other filters", () => {
    const result = rememberedRangeUrl("/transactions", { account: "cash", currency: "THB" }, raw)!;
    const url = new URL(result, "https://example.test");
    expect(url.searchParams.get("account")).toBe("cash");
    expect(url.searchParams.get("currency")).toBe("THB");
    expect(url.searchParams.get("from")).toBe("2026-11-01");
  });
  it("respects explicit dates, presets and cleared preferences", () => {
    for (const params of [
      { from: "2026-12-01" },
      { to: "2026-12-01" },
      { preset: "this-month" },
      { from: "" },
    ])
      expect(rememberedRangeUrl("/reports", params, raw)).toBeNull();
    expect(rememberedRangeUrl("/transactions", {}, encodeURIComponent("{}"))).toBeNull();
    expect(rememberedRangeUrl("/dashboard", {}, encodeURIComponent('{"preset":"all-time"}'))).toBe(
      "/dashboard?preset=all-time",
    );
  });
  it("ignores corrupt, impossible or unrelated cookie values", () => {
    for (const value of [
      "%invalid",
      "null",
      "[]",
      '{"from":"2026-02-30"}',
      '{"from":"2026-12-02","to":"2026-12-01"}',
      '{"preset":"custom"}',
      '{"preset":"unknown"}',
      '{"account":"other"}',
    ])
      expect(parseRangeMemory(value)).toBeNull();
  });
});
