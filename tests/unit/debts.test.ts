import { it, expect } from "vitest";
import { debtSchema, debtPaymentSchema } from "@/lib/debts/validation";
const debt = {
  person: "Person",
  type: "PAYABLE",
  currency: "USD",
  amount: "10.25",
  date: "2026-12-01",
  requestKey: "2f9d1458-7844-45ad-93ad-2bb66fbf1181",
};
it("accepts exact positive money and valid optional due dates", () => {
  expect(debtSchema.safeParse(debt).success).toBe(true);
  for (const amount of ["0", "-1", "1.001", "1e3", "1000000000000000000"])
    expect(debtSchema.safeParse({ ...debt, amount }).success).toBe(false);
  expect(debtSchema.safeParse({ ...debt, dueDate: "2026-11-30" }).success).toBe(false);
  expect(debtSchema.safeParse({ ...debt, date: "2026-02-30" }).success).toBe(false);
});
it("requires an account and request key for payment", () => {
  const payment = {
    accountId: "cash",
    amount: "1.25",
    date: "2026-12-01",
    requestKey: debt.requestKey,
  };
  expect(debtPaymentSchema.safeParse(payment).success).toBe(true);
  expect(debtPaymentSchema.safeParse({ ...payment, accountId: "" }).success).toBe(false);
  expect(debtPaymentSchema.safeParse({ ...payment, requestKey: "" }).success).toBe(false);
});
