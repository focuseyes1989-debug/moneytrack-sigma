import { z } from "zod";
import { isCategoryIcon } from "./icon-options";
const name = z.string().trim().min(1, "nameRequired").max(100, "nameLength");
export const categorySchema = z.object({
  name,
  nameMy: z.string().trim().max(100, "nameLength").default(""),
  type: z.enum(["INCOME", "EXPENSE"]),
  parentId: z.string().max(100).nullable().optional(),
  icon: z.string().max(50).refine(isCategoryIcon, "invalidIcon"),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, "invalidColor")
    .transform((value) => value.toUpperCase()),
  version: z.number().int().min(1).optional(),
});
export type CategoryInput = z.infer<typeof categorySchema>;
export const categoryStateSchema = z
  .object({ isArchived: z.boolean(), version: z.number().int().min(1) })
  .strict();
export const categoryReorderSchema = z
  .object({
    type: z.enum(["INCOME", "EXPENSE"]),
    ids: z.array(z.string().min(1).max(100)).max(1000),
    orderVersion: z.number().int().min(0),
  })
  .refine((value) => new Set(value.ids).size === value.ids.length, {
    path: ["ids"],
    message: "invalidOrder",
  });
export function normalizedCategoryName(value: string): string {
  return value.trim().normalize("NFKC").toLocaleLowerCase("en-US");
}
