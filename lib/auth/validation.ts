import { z } from "zod";

export const email = z
  .string()
  .trim()
  .min(1, "required")
  .max(254, "invalidEmail")
  .email("invalidEmail")
  .transform((value) => value.toLowerCase());
// bcrypt uses only the first 72 UTF-8 bytes. Reject rather than silently truncate.
export const password = z
  .string()
  .min(12, "passwordLength")
  .max(72, "passwordBytes")
  .refine((value) => new TextEncoder().encode(value).length <= 72, "passwordBytes");
export const loginSchema = z.object({
  code: z.string().max(64).optional(),
  email,
  password: z
    .string()
    .min(1, "required")
    .max(72, "passwordBytes")
    .refine((value) => new TextEncoder().encode(value).length <= 72, "passwordBytes"),
});
export const registerSchema = z
  .object({
    name: z.string().trim().min(1, "required").max(100, "nameLength"),
    email,
    password,
    confirmPassword: z.string(),
    language: z.enum(["my", "en"]).default("my"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "passwordMismatch",
  });
export const emailSchema = z.object({ email });
export const tokenSchema = z.object({ token: z.string().regex(/^[a-f0-9]{64}$/, "invalidToken") });
export const resetSchema = z
  .object({
    token: tokenSchema.shape.token,
    password,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "passwordMismatch",
  });
