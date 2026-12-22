import { it, expect } from "vitest";
import { accountLoanSchema, accountLoanPaymentSchema } from "@/lib/account-loans/validation";
const loan = {
  lenderAccountId: "a",
  borrowerAccountId: "b",
  amount: "10000",
  date: "2026-12-15",
  requestKey: "00000000-0000-4000-8000-000000000001",
};
it("requires different accounts and a due date on or after lending", () => {
  expect(accountLoanSchema.parse(loan)).toMatchObject({ dueDate: "", note: "" });
  expect(accountLoanSchema.safeParse({ ...loan, borrowerAccountId: "a" }).success).toBe(false);
  expect(accountLoanSchema.safeParse({ ...loan, dueDate: "2026-12-14" }).success).toBe(false);
  expect(accountLoanSchema.safeParse({ ...loan, dueDate: loan.date }).success).toBe(true);
});
it("rejects invalid amounts for lending and repayments without rounding them", () => {
  for (const amount of ["0", "-1", "1.001", "NaN", "Infinity"]) {
    expect(accountLoanSchema.safeParse({ ...loan, amount }).success).toBe(false);
    expect(accountLoanPaymentSchema.safeParse({ ...loan, amount }).success).toBe(false);
  }
  expect(accountLoanPaymentSchema.parse({ ...loan, amount: "0.01" }).amount).toBe("0.01");
});
