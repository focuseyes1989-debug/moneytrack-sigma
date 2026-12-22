import { z } from "zod";
import { dateInput, moneyInput } from "@/lib/transactions/validation";
const amount = moneyInput.refine((value) => /[1-9]/.test(value), "invalidAmount");
export const accountLoanSchema = z
  .object({
    lenderAccountId: z.string().min(1).max(100),
    borrowerAccountId: z.string().min(1).max(100),
    amount,
    date: dateInput,
    dueDate: z.union([dateInput, z.literal("")]).default(""),
    note: z.string().trim().max(500).default(""),
    requestKey: z.string().uuid(),
  })
  .refine((v) => v.lenderAccountId !== v.borrowerAccountId, {
    path: ["borrowerAccountId"],
    message: "differentAccounts",
  })
  .refine((v) => !v.dueDate || v.dueDate >= v.date, { path: ["dueDate"], message: "invalidDate" });
export const accountLoanPaymentSchema = z.object({
  amount,
  date: dateInput,
  note: z.string().trim().max(500).default(""),
  requestKey: z.string().uuid(),
});
