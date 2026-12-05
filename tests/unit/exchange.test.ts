import { it, expect } from "vitest";
import { receivedAmount, reciprocalRate } from "@/lib/transactions/exchange";
it("divides MMK quotes by MMK per THB/USD and displays legacy reciprocal quotes", () => {
  expect(receivedAmount("100000", "125", true)).toBe("800.00");
  expect(receivedAmount("100000", "4000", true)).toBe("25.00");
  expect(receivedAmount("1", "200", true)).toBe("0.01");
  expect(reciprocalRate("0.008")).toBe("125");
  expect(reciprocalRate("0.00025")).toBe("4000");
  expect(() => receivedAmount("100", "0", true)).toThrow();
});
it("converts decimal amounts with half-up rounding and sufficient precision", () => {
  expect(receivedAmount("100000", "0.008")).toBe("800.00");
  expect(receivedAmount("100000", "0.00025")).toBe("25.00");
  expect(receivedAmount("1", "0.005")).toBe("0.01");
  expect(() => receivedAmount("1", "0.004999999999999999999999999999")).toThrow();
});
it("rejects invalid rates, zero rounded receipts and amounts beyond the money limit", () => {
  for (const rate of ["", "0", "-1", "NaN", "1e2", "0.00000001", "100000000000000000"])
    expect(() => receivedAmount("100", rate)).toThrow();
});
