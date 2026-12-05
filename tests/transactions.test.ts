import { test } from "vitest";
import assert from "node:assert/strict";
import { transactionSchema, filtersSchema, selectedSchema } from "../lib/transactions/validation";
import { balanceDelta, buildCsv, csvCell, nextOccurrence } from "../lib/transactions/pure";
const entry = {
  kind: "EXPENSE",
  requestKey: "6b5a7a5b-caba-4f84-922e-b2850346ae3f",
  amount: "12.34",
  currency: "MMK",
  accountId: "account1",
  categoryId: "food",
  date: "2026-11-29",
};
test("transaction validation rejects zero, negative, exponent and imprecise amounts", () => {
  assert.equal(transactionSchema.safeParse(entry).success, true);
  for (const amount of ["0", "0.00", "-1", "1.234", "1e6", "1000000000000000000", "Infinity"]) {
    assert.equal(transactionSchema.safeParse({ ...entry, amount }).success, false, amount);
  }
});
test("transaction tags are normalized, deduplicated and bounded", () => {
  assert.deepEqual(transactionSchema.parse({ ...entry, tags: [" Work ", "work", "Travel"] }).tags, [
    "work",
    "travel",
  ]);
  assert.equal(
    transactionSchema.safeParse({ ...entry, tags: Array.from({ length: 11 }, (_, i) => `tag${i}`) })
      .success,
    false,
  );
  assert.equal(transactionSchema.safeParse({ ...entry, note: "x".repeat(501) }).success, false);
  assert.equal(transactionSchema.safeParse({ ...entry, tags: ["x".repeat(51)] }).success, false);
});
test("category, distinct transfer accounts and valid dates are mandatory", () => {
  assert.equal(transactionSchema.safeParse({ ...entry, categoryId: "" }).success, false);
  assert.equal(
    transactionSchema.safeParse({
      ...entry,
      kind: "TRANSFER",
      categoryId: "",
      toAccountId: "account2",
    }).success,
    true,
  );
  assert.equal(
    transactionSchema.safeParse({ ...entry, kind: "TRANSFER", toAccountId: "account1" }).success,
    false,
  );
  assert.equal(transactionSchema.safeParse({ ...entry, date: "2026-02-30" }).success, false);
  assert.equal(transactionSchema.safeParse({ ...entry, date: "1899-01-01" }).success, false);
});
test("filters reject reversed ranges, invalid pagination and unexpected sort fields", () => {
  assert.equal(filtersSchema.safeParse({ from: "2026-12-01", to: "2026-11-01" }).success, false);
  assert.equal(filtersSchema.safeParse({ min: "20.01", max: "20" }).success, false);
  assert.equal(
    filtersSchema.safeParse({ min: "999999999999999999.99", max: "999999999999999999.98" }).success,
    false,
  );
  assert.equal(filtersSchema.safeParse({ page: "0" }).success, false);
  assert.equal(filtersSchema.safeParse({ sort: "userId_desc" }).success, false);
  assert.equal(filtersSchema.parse({ min: "", page: "2" }).page, 2);
  assert.equal(selectedSchema.safeParse({ ids: Array(201).fill("x") }).success, false);
});
test("money deltas reverse both directions exactly, including large balances", () => {
  assert.equal(balanceDelta("INCOME", "12.34"), "12.34");
  assert.equal(balanceDelta("INCOME", "12.34", true), "-12.34");
  assert.equal(balanceDelta("EXPENSE", "12.34"), "-12.34");
  assert.equal(balanceDelta("EXPENSE", "999999999999999999.99", true), "999999999999999999.99");
});
test("CSV preserves Burmese, quotes, CRLF and neutralizes spreadsheet formulas", () => {
  assert.equal(csvCell('"Food", lunch'), '"""Food"", lunch"');
  for (const formula of ["=1+1", "+SUM(A1)", "-2+3", "@evil", "  =1+1", "\t=1+1"])
    assert.match(csvCell(formula), /^"'/);
  assert.equal(buildCsv([["အစားအသောက်", "line1\nline2"]]), '\uFEFF"အစားအသောက်","line1\nline2"\r\n');
});
test("recurring month end and leap-year anchors clamp and retain local noon", () => {
  assert.equal(
    nextOccurrence(
      "2026-01-31",
      "MONTHLY",
      "Asia/Yangon",
      new Date("2026-02-01T00:00:00Z"),
    ).toISOString(),
    "2026-02-28T05:30:00.000Z",
  );
  assert.equal(
    nextOccurrence(
      "2026-01-31",
      "MONTHLY",
      "Asia/Yangon",
      new Date("2026-03-01T00:00:00Z"),
    ).toISOString(),
    "2026-03-31T05:30:00.000Z",
  );
  assert.equal(
    nextOccurrence("2024-02-29", "YEARLY", "UTC", new Date("2025-01-01T00:00:00Z")).toISOString(),
    "2025-02-28T12:00:00.000Z",
  );
  assert.ok(
    nextOccurrence("1900-01-01", "DAILY", "America/New_York", new Date("2026-11-29T15:00:00Z")) >
      new Date("2026-11-29T15:00:00Z"),
  );
});
