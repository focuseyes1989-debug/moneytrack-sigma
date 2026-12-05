import { describe, it, expect } from "vitest";
import { cn } from "@/lib/utils";
import { formatMoney, dashboardPeriod } from "@/lib/dashboard/math";
describe("shared formatting/date utilities", () => {
  it("merges conditional Tailwind utilities without retaining conflicting values", () => {
    expect(cn("px-2", false, null, ["font-semibold"], { hidden: false }, "px-6")).toBe(
      "font-semibold px-6",
    );
  });
  it.each(["MMK", "USD", "THB"] as const)(
    "formats exact %s money without converting large decimals to Number",
    (currency) => {
      expect(formatMoney("999999999999999999.99", currency, "en")).toContain(
        "999,999,999,999,999,999.99",
      );
    },
  );
  it("handles negative zero-fraction values and Burmese digits", () => {
    expect(formatMoney("-0.01", "USD", "en")).toBe("-$0.01");
    for (const currency of ["MMK", "THB"] as const) {
      expect(formatMoney("1234.00", currency, "en")).toContain("1,234");
      expect(formatMoney("1234.00", currency, "en")).not.toContain(".00");
      expect(formatMoney("0.00", currency, "en")).not.toContain(".00");
      expect(formatMoney("-1234.00", currency, "en")).toContain("-");
      expect(formatMoney("1234.50", currency, "en")).toContain("1,234.50");
      expect(formatMoney("1234.00", currency, "my")).not.toContain(".၀၀");
    }
    expect(formatMoney("1234.00", "USD", "en")).toBe("$1,234.00");
    expect(formatMoney("30.50", "USD", "en", "code")).toMatch(/USD\s*30\.50/);
    expect(formatMoney("1000.00", "THB", "en", "code")).toMatch(/THB\s*1,000$/);
    expect(formatMoney("1234.56", "MMK", "my")).toMatch(/၁.*၂.*၃.*၄/);
  });
  it("uses user-local calendar boundaries across midnight and DST", () => {
    expect(dashboardPeriod(new Date("2026-11-30T18:00Z"), "Asia/Yangon").today).toBe("2026-12-01");
    expect(
      dashboardPeriod(new Date("2026-03-15T12:00Z"), "America/New_York").monthStart.toISOString(),
    ).toBe("2026-03-01T05:00:00.000Z");
  });
});
