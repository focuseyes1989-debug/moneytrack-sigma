import { z } from "zod";
export const quickEntrySchema = z
  .object({
    kind: z.enum(["INCOME", "EXPENSE", "TRANSFER"]),
    requestKey: z.string().uuid(),
    accountId: z.string().min(1).max(100),
    toAccountId: z.string().max(100).optional(),
    exchangeRateInverse: z.preprocess(
      (value) => (value === "true" ? true : value === "false" ? false : value),
      z.boolean().default(false),
    ),
    exchangeRate: z.string().max(49).default(""),
    categoryId: z.string().max(100).optional(),
    amount: z
      .string()
      .regex(/^(?:0|[1-9]\d{0,17})(?:\.\d{1,2})?$/)
      .refine((value) => /[1-9]/.test(value)),
    date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .refine((value) => {
        const date = new Date(`${value}T12:00:00Z`);
        return !isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
      }),
    note: z.string().trim().max(500).default(""),
  })
  .superRefine((value, ctx) => {
    if (
      value.kind === "TRANSFER"
        ? !value.toAccountId || value.toAccountId === value.accountId
        : !value.categoryId
    ) {
      ctx.addIssue({ code: "custom", message: "invalidEntry" });
    }
  });
