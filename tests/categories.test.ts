import { test } from "vitest";
import assert from "node:assert/strict";
import {
  categorySchema,
  categoryReorderSchema,
  normalizedCategoryName,
} from "../lib/categories/validation";
import { suggestCategories } from "../lib/categories/suggestions";
const input = { name: " Coffee ", type: "EXPENSE", icon: "coffee", color: "#a1b2c3" };
test("category validation trims names, normalizes colors and accepts curated emoji", () => {
  assert.equal(categorySchema.parse(input).name, "Coffee");
  assert.equal(categorySchema.parse(input).color, "#A1B2C3");
  assert.equal(categorySchema.safeParse({ ...input, icon: "☕" }).success, true);
  assert.equal(categorySchema.safeParse({ ...input, name: " " }).success, false);
  assert.equal(categorySchema.safeParse({ ...input, color: "red" }).success, false);
  assert.equal(categorySchema.safeParse({ ...input, color: "#123" }).success, false);
  assert.equal(categorySchema.safeParse({ ...input, icon: "<svg>bad</svg>" }).success, false);
  assert.equal(categorySchema.safeParse({ ...input, nameMy: "a".repeat(101) }).success, false);
  assert.equal(normalizedCategoryName(" ＦＯＯＤ "), "food");
});
test("category order rejects duplicates and invalid versions", () => {
  assert.equal(
    categoryReorderSchema.safeParse({ type: "EXPENSE", ids: ["a", "b"], orderVersion: 0 }).success,
    true,
  );
  assert.equal(
    categoryReorderSchema.safeParse({ type: "EXPENSE", ids: ["a", "a"], orderVersion: 0 }).success,
    false,
  );
  assert.equal(
    categoryReorderSchema.safeParse({ type: "EXPENSE", ids: ["a"], orderVersion: -1 }).success,
    false,
  );
});
test("suggestions require repeated same-type matches and keep note text private", () => {
  const result = suggestCategories(
    [
      { type: "EXPENSE", note: "coffee at cafe" },
      { type: "EXPENSE", note: "ကော်ဖီ တစ်ခွက်" },
      { type: "INCOME", note: "coffee income" },
      { type: "EXPENSE", note: "one gym session" },
    ],
    [],
  );
  assert.equal(result.length, 1);
  assert.equal(result[0].name, "Coffee & Tea");
  assert.equal(result[0].matches, 2);
  assert.equal("note" in result[0], false);
});
test("suggestions skip existing translations and avoid substring false positives", () => {
  const notes = [
    { type: "EXPENSE" as const, note: "coffee" },
    { type: "EXPENSE" as const, note: "cafe" },
  ];
  assert.equal(
    suggestCategories(notes, [{ type: "EXPENSE", name: "COFFEE & TEA", nameMy: "" }]).length,
    0,
  );
  assert.equal(
    suggestCategories(notes, [
      { type: "EXPENSE", name: "Custom name", nameMy: "ကော်ဖီနှင့်လက်ဖက်ရည်" },
    ]).length,
    0,
  );
  assert.equal(
    suggestCategories(
      [
        { type: "EXPENSE", note: "carpet shop" },
        { type: "EXPENSE", note: "carpet" },
      ],
      [],
    ).some((row) => row.name === "Pets"),
    false,
  );
});
