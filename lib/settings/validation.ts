import { z } from "zod";
import { email, password } from "@/lib/auth/validation";
import { moneyInput } from "@/lib/transactions/validation";
export const proofSchema = z.object({
  currentPassword: z.string().max(72).default(""),
  code: z.string().max(64).default(""),
});
export const profileSchema = z.object({
  name: z.string().trim().min(1).max(100),
});
export const emailChangeSchema = proofSchema.extend({ email });
export const changePasswordSchema = proofSchema
  .extend({ newPassword: password, confirmPassword: z.string() })
  .refine((v) => v.newPassword === v.confirmPassword, {
    path: ["confirmPassword"],
    message: "passwordMismatch",
  });
export const preferencesSchema = z
  .object({
    currency: z.enum(["MMK", "USD", "THB"]),
    language: z.enum(["my", "en"]),
    theme: z.enum(["SYSTEM", "LIGHT", "DARK"]),
    dateFormat: z.enum(["yyyy-MM-dd", "dd/MM/yyyy", "MM/dd/yyyy"]),
    firstDayOfWeek: z.union([z.literal(0), z.literal(1)]),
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
  })
  .strict();
export const accountSchema = z.object({
  shop: z.string().trim().max(60).optional(),
  name: z.string().trim().min(1).max(100),
  type: z.enum(["CASH", "BANK", "CARD", "WALLET"]),
  currency: z.enum(["MMK", "USD", "THB"]),
  openingBalance: moneyInput.default("0"),
  version: z.number().int().positive().optional(),
});
export const deleteUserSchema = proofSchema.extend({
  confirmation: z.literal("DELETE"),
});
export const importSchema = z.object({
  batchId: z.string().uuid(),
  csv: z
    .string()
    .min(1)
    .max(1024 * 1024),
});
