import { describe, it, expect } from "vitest";
import { calendarDay, presetDateRange } from "@/lib/transactions/date-range";
describe("calendar date range presets", () => {
  it("crosses year and quarter boundaries correctly", () => {
    expect(presetDateRange("yesterday", "2026-01-01", 1)).toEqual({
      from: "2025-12-31",
      to: "2025-12-31",
    });
    expect(presetDateRange("last-3-months", "2026-01-01", 1)).toEqual({
      from: "2025-11-01",
      to: "2026-01-01",
    });
    expect(presetDateRange("last-month", "2026-01-01", 1)).toEqual({
      from: "2025-12-01",
      to: "2025-12-31",
    });
    expect(presetDateRange("last-quarter", "2026-01-01", 1)).toEqual({
      from: "2025-10-01",
      to: "2025-12-31",
    });
  });
  it("honours first-day-of-week and includes seven days", () => {
    expect(presetDateRange("last-week", "2026-01-01", 1)).toEqual({
      from: "2025-12-22",
      to: "2025-12-28",
    });
    expect(presetDateRange("last-week", "2026-01-01", 0)).toEqual({
      from: "2025-12-21",
      to: "2025-12-27",
    });
    expect(presetDateRange("last-7-days", "2026-01-01", 1)).toEqual({
      from: "2025-12-26",
      to: "2026-01-01",
    });
  });
  it("rejects impossible calendar dates", () => {
    expect(calendarDay("2026-02-30")).toBeUndefined();
    expect(calendarDay("bad")).toBeUndefined();
  });
});
