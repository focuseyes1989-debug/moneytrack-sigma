import { z } from "zod";
import { dateInput, moneyInput } from "@/lib/transactions/validation";
export const recurringSchema = z
  .object({
    name: z.string().trim().min(1).max(100),
    type: z.enum(["INCOME", "EXPENSE"]),
    amount: moneyInput.refine((v) => /[1-9]/.test(v)),
    currency: z.enum(["MMK", "USD", "THB"]),
    accountId: z.string().min(1).max(100),
    categoryId: z.string().min(1).max(100),
    note: z.string().trim().max(500).default(""),
    frequency: z.enum(["DAILY", "WEEKLY", "MONTHLY", "YEARLY"]),
    interval: z.number().int().min(1).max(365).default(1),
    startDate: dateInput,
    endDate: z.union([dateInput, z.literal("")]).default(""),
    scheduleTime: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
    timeZone: z
      .string()
      .max(100)
      .refine((v) => {
        try {
          new Intl.DateTimeFormat("en", { timeZone: v }).format();
          return true;
        } catch {
          return false;
        }
      }),
    version: z.number().int().positive().optional(),
  })
  .superRefine((v, ctx) => {
    if (v.endDate && v.endDate < v.startDate)
      ctx.addIssue({ code: "custom", path: ["endDate"], message: "invalidDate" });
  });
export const ruleActionSchema = z.object({
  action: z.enum(["pause", "resume", "skip", "delete"]),
  version: z.number().int().positive(),
});
export const preferencesSchema = z
  .object({
    emailNotifications: z.boolean(),
    recurringEmails: z.boolean(),
    summaryEmails: z.boolean(),
    budgetEmails: z.boolean(),
    budgetInApp: z.boolean().default(true),
    recurringInApp: z.boolean().default(true),
    summaryInApp: z.boolean().default(true),
  })
  .strict();
