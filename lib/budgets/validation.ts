import { z } from "zod";
import { dateInput, moneyInput } from "@/lib/transactions/validation";
export const budgetSchema = z
  .object({
    categoryId: z
      .string()
      .max(100)
      .nullish()
      .transform((value) => value || null),
    period: z.enum(["WEEKLY", "MONTHLY", "YEARLY"]),
    currency: z.enum(["MMK", "USD", "THB"]),
    amount: moneyInput.refine((value) => /[1-9]/.test(value), "invalidAmount"),
    startDate: dateInput.refine((value) => value <= "9998-12-31", "invalidDate"),
    rollover: z.boolean().default(false),
    repeat: z.boolean().default(true),
    emailAlerts: z.boolean().default(true),
    version: z.number().int().positive().optional(),
  })
  .superRefine((value, ctx) => {
    if (!value.categoryId && value.period !== "MONTHLY")
      ctx.addIssue({ code: "custom", path: ["period"], message: "overallMonthly" });
    if (value.rollover && !value.repeat)
      ctx.addIssue({ code: "custom", path: ["rollover"], message: "rolloverRepeat" });
  });
export type BudgetInput = z.infer<typeof budgetSchema>;
export const budgetArchiveSchema = z
  .object({ isArchived: z.boolean(), version: z.number().int().positive() })
  .strict();
export const historyMonthSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);
