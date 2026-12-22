import { z } from "zod";
export const moneyInput = z.string().regex(/^(?:0|[1-9]\d{0,17})(?:\.\d{1,2})?$/, "invalidAmount");
export const dateInput = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "invalidDate")
  .refine((value) => {
    const date = new Date(`${value}T12:00:00Z`);
    return (
      !isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value && value >= "1900-01-01"
    );
  }, "invalidDate");
const id = z.string().min(1).max(100);
export const transactionSchema = z
  .object({
    kind: z.enum(["INCOME", "EXPENSE", "TRANSFER"]),
    requestKey: z.string().uuid(),
    version: z.number().int().positive().optional(),
    amount: moneyInput.refine((value) => /[1-9]/.test(value), "invalidAmount"),
    currency: z.enum(["MMK", "USD", "THB"]),
    accountId: id,
    toAccountId: z.string().max(100).default(""),
    exchangeRateInverse: z.boolean().default(false),
    exchangeRate: z
      .string()
      .max(49)
      .regex(/^(?:|(?:0|[1-9]\d{0,17})(?:\.\d{1,30})?)$/, "invalidRate")
      .default(""),
    categoryId: z.string().max(100).default(""),
    date: dateInput,
    note: z.string().trim().max(500, "noteLength").default(""),
    tags: z
      .array(z.string().trim().min(1).max(50, "tagLength"))
      .max(10, "tagLimit")
      .default([])
      .transform((values) => [...new Set(values.map((value) => value.toLowerCase()))]),
    attachmentId: z.string().uuid().nullable().default(null),
    recurring: z.boolean().default(false),
    frequency: z.enum(["DAILY", "WEEKLY", "MONTHLY", "YEARLY"]).default("MONTHLY"),
  })
  .superRefine((value, ctx) => {
    if (value.kind === "TRANSFER") {
      if (!value.toAccountId || value.toAccountId === value.accountId)
        ctx.addIssue({ code: "custom", path: ["toAccountId"], message: "differentAccounts" });
    } else if (!value.categoryId)
      ctx.addIssue({ code: "custom", path: ["categoryId"], message: "categoryRequired" });
  });
export type TransactionInput = z.infer<typeof transactionSchema>;
const optionalMoney = z.preprocess(
  (value) => (value === "" || value == null ? undefined : value),
  moneyInput.optional(),
);
const optionalDate = z.preprocess(
  (value) => (value === "" || value == null ? undefined : value),
  dateInput.optional(),
);
export const filtersSchema = z
  .object({
    from: optionalDate,
    to: optionalDate,
    type: z
      .enum([
        "",
        "INCOME",
        "EXPENSE",
        "TRANSFER",
        "DEBT_PAYMENT",
        "DEBT_COLLECTION",
        "ACCOUNT_LOAN",
        "ACCOUNT_REPAYMENT",
      ])
      .default(""),
    category: z.string().max(100).default(""),
    account: z.string().max(100).default(""),
    shop: z.string().max(60).optional(),
    currency: z.enum(["", "MMK", "USD", "THB"]).default(""),
    min: optionalMoney,
    max: optionalMoney,
    search: z.string().trim().max(100).default(""),
    sort: z.enum(["date_desc", "date_asc", "amount_desc", "amount_asc"]).default("date_desc"),
    page: z.coerce.number().int().min(1).max(50000).default(1),
  })
  .superRefine((value, ctx) => {
    if (value.from && value.to && value.from > value.to)
      ctx.addIssue({ code: "custom", path: ["to"], message: "invalidDate" });
    if (value.min && value.max) {
      const cents = (amount: string) => {
        const [a, b = ""] = amount.split(".");
        return BigInt(a) * 100n + BigInt(b.padEnd(2, "0"));
      };
      if (cents(value.min) > cents(value.max))
        ctx.addIssue({ code: "custom", path: ["max"], message: "invalidAmount" });
    }
  });
export type TransactionFilters = z.infer<typeof filtersSchema>;
export const selectedSchema = z.object({ ids: z.array(id).min(1).max(200) });
