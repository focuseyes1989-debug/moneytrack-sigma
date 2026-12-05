import { test } from "vitest";
import assert from "node:assert/strict";
import { prisma } from "../lib/prisma";
import { saveBudget, archiveBudget, ensureBudgetPeriods } from "../lib/budgets/service";
import { dashboardPeriod } from "../lib/dashboard/math";
type Row = Record<string, unknown>;
function fixture(initial: Row[] = []) {
  const categories: Row[] = [
    { id: "food", userId: "owner", type: "EXPENSE", isArchived: false, isSystem: false },
    { id: "salary", userId: "owner", type: "INCOME", isArchived: false, isSystem: false },
  ];
  let rows: Row[] = initial,
    count = 0;
  const matches = (row: Row, where: Row): boolean =>
    Object.entries(where).every(([key, value]) => {
      if (key === "nextBudgets") return !rows.some((item) => item.previousBudgetId === row.id);
      if (value instanceof Date)
        return row[key] instanceof Date && (row[key] as Date).getTime() === value.getTime();
      if (value && typeof value === "object")
        return Object.entries(value).every(([operation, operand]) => {
          const a = row[key] instanceof Date ? (row[key] as Date).getTime() : (row[key] as string);
          const b = operand instanceof Date ? operand.getTime() : operand;
          if (operation === "not") return a !== b;
          if (operation === "in") return (operand as unknown[]).includes(row[key]);
          const comparison =
            typeof a === "number" && typeof b === "number"
              ? a - b
              : String(a).localeCompare(String(b));
          if (operation === "lt") return comparison < 0;
          if (operation === "gt") return comparison > 0;
          if (operation === "lte") return comparison <= 0;
          return false;
        });
      return row[key] === value;
    });
  const apply = (row: Row, data: Row) => {
    for (const [key, value] of Object.entries(data))
      row[key] =
        value && typeof value === "object" && "increment" in value
          ? Number(row[key]) + Number(value.increment)
          : value;
  };
  const included = (row: Row) => ({
    ...row,
    category: categories.find((category) => category.id === row.categoryId) ?? null,
  });
  const tx = {
    $queryRaw: async () => [],
    category: {
      findFirst: async ({ where }: { where: Row }) =>
        categories.find((row) => matches(row, where)) ?? null,
    },
    budget: {
      findFirst: async ({ where }: { where: Row }) =>
        rows.find((row) => matches(row, where)) ?? null,
      findMany: async ({ where }: { where: Row }) =>
        rows.filter((row) => matches(row, where)).map(included),
      count: async ({ where }: { where: Row }) => rows.filter((row) => matches(row, where)).length,
      create: async ({ data }: { data: Row }) => {
        const row = {
          id: `b${++count}`,
          version: 1,
          type: "EXPENSE",
          isArchived: false,
          repeat: true,
          rollover: false,
          emailAlerts: true,
          previousBudgetId: null,
          ...data,
        };
        rows.push(row);
        return included(row);
      },
      update: async ({ where, data }: { where: Row; data: Row }) => {
        const row = rows.find((row) => matches(row, where));
        assert.ok(row);
        apply(row, data);
        return included(row);
      },
      updateMany: async ({ where, data }: { where: Row; data: Row }) => {
        const found = rows.filter((row) => matches(row, where));
        found.forEach((row) => apply(row, data));
        return { count: found.length };
      },
    },
    budgetNotification: { updateMany: async () => ({ count: 0 }) },
  };
  (
    prisma as unknown as {
      $transaction: (run: (value: typeof tx) => Promise<unknown>) => Promise<unknown>;
    }
  ).$transaction = async (run) => {
    const snapshot = structuredClone(rows);
    try {
      return await run(tx);
    } catch (error) {
      rows = snapshot;
      throw error;
    }
  };
  return { rows: () => rows, row: (id: string) => rows.find((row) => row.id === id) };
}
const user = {
  id: "owner",
  currency: "MMK" as const,
  language: "en" as const,
  ...dashboardPeriod(new Date("2026-11-29T12:00:00Z"), "Asia/Yangon"),
};
const input = {
  categoryId: "food",
  period: "MONTHLY",
  currency: "MMK",
  amount: "100.00",
  startDate: "2026-11-29",
};
test("category and overall budgets coexist, but duplicate category periods cannot overlap", async () => {
  const db = fixture();
  await saveBudget(user, input);
  assert.equal((db.rows()[0].startDate as Date).toISOString().slice(0, 10), "2026-11-01");
  await assert.rejects(saveBudget(user, { ...input, startDate: "2026-11-15" }), /budgetOverlap/);
  await saveBudget(user, { ...input, categoryId: null });
  assert.equal(db.rows().length, 2);
  await assert.rejects(saveBudget(user, { ...input, categoryId: "salary" }), /invalidCategory/);
});
test("budget edits enforce ownership, scope, versions and completed-period locks", async () => {
  const db = fixture();
  const { id } = await saveBudget(user, input);
  await assert.rejects(
    saveBudget({ ...user, id: "intruder" }, { ...input, version: 1 }, id),
    /notFound/,
  );
  await assert.rejects(saveBudget(user, { ...input, version: 2 }, id), /conflict/);
  await assert.rejects(
    saveBudget(user, { ...input, currency: "USD", version: 1 }, id),
    /scopeLocked/,
  );
  await saveBudget(user, { ...input, amount: "150", version: 1 }, id);
  assert.equal(db.row(id)?.amount, "150");
  await assert.rejects(
    saveBudget({ ...user, today: "2026-12-02" }, { ...input, version: 2 }, id),
    /closedPeriod/,
  );
});
test("renewal creates missing periods once and links them for rollover", async () => {
  const db = fixture();
  await saveBudget(user, { ...input, startDate: "2026-09-01", rollover: true });
  assert.equal(await ensureBudgetPeriods(user.id, user.today), false);
  assert.equal(db.rows().length, 3);
  const november = db
    .rows()
    .find((row) => (row.startDate as Date).toISOString().startsWith("2026-11"))!;
  assert.ok(november.previousBudgetId);
  assert.equal(november.rollover, true);
  await ensureBudgetPeriods(user.id, user.today);
  assert.equal(db.rows().length, 3);
});
test("manual adjacent periods share a chain and archive/restore covers descendants", async () => {
  const db = fixture();
  const first = await saveBudget(user, { ...input, rollover: true });
  const second = await saveBudget(user, { ...input, startDate: "2026-12-15" });
  assert.equal(db.row(second.id)?.previousBudgetId, first.id);
  await archiveBudget(user, first.id, { isArchived: true, version: 1 });
  assert.equal(
    db.rows().every((row) => row.isArchived),
    true,
  );
  await archiveBudget(user, first.id, { isArchived: false, version: 2 });
  assert.equal(
    db.rows().every((row) => !row.isArchived),
    true,
  );
});
