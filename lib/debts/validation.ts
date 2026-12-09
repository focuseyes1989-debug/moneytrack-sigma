import { z } from "zod";
import { dateInput, moneyInput } from "@/lib/transactions/validation";
const amount = moneyInput.refine((value) => /[1-9]/.test(value), "invalidAmount");
export const debtSchema = z
  .object({
    person: z.string().trim().min(1).max(100),
    type: z.enum(["PAYABLE", "RECEIVABLE"]),
    currency: z.enum(["MMK", "THB", "USD"]),
    amount,
    date: dateInput,
    dueDate: z.union([dateInput, z.literal("")]).default(""),
    note: z.string().trim().max(500).default(""),
    requestKey: z.string().uuid(),
    version: z.number().int().positive().optional(),
  })
  .refine((v) => !v.dueDate || v.dueDate >= v.date, { path: ["dueDate"], message: "invalidDate" });
export const debtPaymentSchema = z.object({
  accountId: z.string().min(1).max(100),
  amount,
  date: dateInput,
  note: z.string().trim().max(500).default(""),
  requestKey: z.string().uuid(),
});
