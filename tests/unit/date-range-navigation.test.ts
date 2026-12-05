import { describe, expect, it } from "vitest";
import { dateRangeUrl } from "@/lib/date-range-navigation";

describe("date range navigation", () => {
  it("overrides stale dates, retains staged filters and resets pagination", () => {
    const form = new FormData();
    Object.entries({
      from: "2026-11-01",
      to: "2026-11-30",
      page: "3",
      currency: "USD",
      category: "child",
      search: "tea & coffee",
      min: "",
    }).forEach(([k, v]) => form.set(k, v));
    const url = new URL(
      dateRangeUrl("/transactions", form, "2026-12-01", "2026-12-05"),
      "https://example.test",
    );
    expect(Object.fromEntries(url.searchParams)).toEqual({
      from: "2026-12-01",
      to: "2026-12-05",
      currency: "USD",
      category: "child",
      search: "tea & coffee",
    });
  });
  it("resets dates and overrides the stale overview preset", () => {
    const form = new FormData();
    form.set("preset", "custom");
    form.set("from", "2026-12-01");
    form.set("to", "2026-12-05");
    form.set("currency", "MMK");
    expect(dateRangeUrl("/dashboard", form, "", "", "all-time")).toBe(
      "/dashboard?preset=all-time&currency=MMK",
    );
    expect(dateRangeUrl("/reports", form, "", "", "this-month")).toBe(
      "/reports?preset=this-month&currency=MMK",
    );
  });
  it("removes empty dates without leaving a query separator", () => {
    expect(dateRangeUrl("/transactions", new FormData(), "", "")).toBe("/transactions");
  });
});
