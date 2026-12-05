import { test } from "vitest";
import assert from "node:assert/strict";
import { prisma } from "../lib/prisma";
import {
  saveCategory,
  deleteCategory,
  setCategoryArchived,
  reorderCategories,
} from "../lib/categories/service";
type Row = Record<string, unknown>;
function fixture() {
  const base = {
    userId: "owner",
    parentId: null,
    nameMy: "",
    icon: "coffee",
    color: "#059669",
    version: 1,
    isDefault: false,
    isArchived: false,
    isSystem: false,
    _count: { transactions: 0, budgets: 0, recurringRules: 0 },
  };
  let state = {
    categories: [
      { ...base, id: "food", name: "Food", type: "EXPENSE", position: 0, isDefault: true },
      {
        ...base,
        id: "used",
        name: "Coffee",
        type: "EXPENSE",
        position: 1,
        _count: { transactions: 1, budgets: 0, recurringRules: 0 },
      },
      { ...base, id: "unused", name: "Unused", type: "EXPENSE", position: 2 },
      {
        ...base,
        id: "budget",
        name: "Budget",
        type: "EXPENSE",
        position: 3,
        _count: { transactions: 0, budgets: 1, recurringRules: 0 },
      },
      { ...base, id: "salary", name: "Salary", type: "INCOME", position: 0 },
      {
        ...base,
        id: "system",
        name: "Transfer Out",
        type: "EXPENSE",
        position: 4,
        isSystem: true,
        isArchived: true,
      },
    ] as Row[],
    orderVersion: 0,
    rules: [{ userId: "owner", categoryId: "used", isActive: true }] as Row[],
  };
  const matches = (row: Row, where: Row) =>
    Object.entries(where).every(([key, value]) => row[key] === value);
  const apply = (row: Row, data: Row) =>
    Object.entries(data).forEach(([key, value]) => {
      row[key] =
        value && typeof value === "object" && "increment" in value
          ? Number(row[key]) + Number(value.increment)
          : value;
    });
  const tx = {
    $queryRaw: async () => [],
    $executeRaw: async (sql: { values: unknown[] }) => {
      const values = sql.values;
      for (let i = 0; i < values.length - 1; i += 2) {
        const row = state.categories.find(
          (category) => category.id === values[i] && category.userId === values[values.length - 1],
        );
        assert.ok(row);
        row.position = values[i + 1];
      }
      return (values.length - 1) / 2;
    },
    category: {
      count: async ({ where }: { where: Row }) =>
        state.categories.filter((row) => matches(row, where)).length,
      findFirst: async ({ where }: { where: Row }) => {
        const row = state.categories.find((row) => matches(row, where));
        return row
          ? {
              ...row,
              _count: {
                ...(row._count as Row),
                children: state.categories.filter((child) => child.parentId === row.id).length,
              },
            }
          : null;
      },
      findMany: async ({ where }: { where: Row }) =>
        state.categories.filter((row) => matches(row, where)),
      create: async ({ data }: { data: Row }) => {
        const row = { ...base, ...data, id: "new" };
        state.categories.push(row);
        return row;
      },
      update: async ({ where, data }: { where: Row; data: Row }) => {
        const row = state.categories.find((row) => matches(row, where));
        assert.ok(row);
        apply(row, data);
        return row;
      },
      delete: async ({ where }: { where: Row }) => {
        state.categories = state.categories.filter((row) => !matches(row, where));
      },
    },
    user: {
      findUnique: async () => ({ categoryOrderVersion: state.orderVersion }),
      update: async () => ({ categoryOrderVersion: ++state.orderVersion }),
    },
    recurringRule: {
      updateMany: async ({ where, data }: { where: Row; data: Row }) => {
        state.rules.filter((row) => matches(row, where)).forEach((row) => apply(row, data));
        return { count: 1 };
      },
    },
  };
  (
    prisma as unknown as {
      $transaction: (run: (value: typeof tx) => Promise<unknown>) => Promise<unknown>;
    }
  ).$transaction = async (run) => {
    const snapshot = structuredClone(state);
    try {
      return await run(tx);
    } catch (error) {
      state = snapshot;
      throw error;
    }
  };
  return {
    rows: () => state.categories,
    row: (id: string) => state.categories.find((row) => row.id === id),
    rules: () => state.rules,
  };
}
const category = { name: "New category", type: "EXPENSE", icon: "☕", color: "#059669" };
test("default deletion is locked; explicit archive and restore remain available", async () => {
  const db = fixture();
  await assert.rejects(deleteCategory("owner", "food"), /defaultLocked/);
  assert.equal(db.row("food")?.isArchived, false);
  await setCategoryArchived("owner", "food", { isArchived: true, version: 1 });
  assert.equal(db.row("food")?.isArchived, true);
  await setCategoryArchived("owner", "food", { isArchived: false, version: 2 });
  assert.equal(db.row("food")?.isArchived, false);
});
test("delete archives transaction/budget references and only hard-deletes unused categories", async () => {
  const db = fixture();
  assert.equal((await deleteCategory("owner", "used")).code, "archived");
  assert.equal(db.row("used")?.isArchived, true);
  assert.equal(db.rules()[0].isActive, false);
  assert.equal((await deleteCategory("owner", "budget")).code, "archived");
  assert.equal((await deleteCategory("owner", "unused")).code, "deleted");
  assert.equal(db.row("unused"), undefined);
});
test("foreign owners and internal transfer categories cannot be mutated", async () => {
  fixture();
  await assert.rejects(deleteCategory("intruder", "unused"), /notFound/);
  await assert.rejects(deleteCategory("owner", "system"), /systemLocked/);
  await assert.rejects(saveCategory("intruder", { ...category, version: 1 }, "used"), /notFound/);
});
test("edits reject referenced type changes, duplicate names and stale versions", async () => {
  const db = fixture();
  await assert.rejects(
    saveCategory("owner", { ...category, type: "INCOME", version: 1 }, "used"),
    /typeLocked/,
  );
  await assert.rejects(saveCategory("owner", { ...category, name: " ＦＯＯＤ " }), /duplicateName/);
  await assert.rejects(saveCategory("owner", { ...category, version: 2 }, "unused"), /conflict/);
  await saveCategory("owner", { ...category, version: 1 }, "unused");
  assert.equal(db.row("unused")?.version, 2);
  assert.equal(db.row("unused")?.nameMy, "New category");
});
test("creation appends and cannot claim default or internal flags from input", async () => {
  const db = fixture();
  await saveCategory("owner", { ...category, isDefault: true, isSystem: true });
  assert.equal(db.row("new")?.position, 5);
  assert.equal(db.row("new")?.isDefault, false);
  assert.equal(db.row("new")?.isSystem, false);
});
test("ordering checks full owner/type membership and prevents stale reorders", async () => {
  const db = fixture();
  const ids = ["budget", "unused", "used", "food"];
  await assert.rejects(
    reorderCategories("owner", {
      type: "EXPENSE",
      ids: ["salary", "unused", "used", "food"],
      orderVersion: 0,
    }),
    /invalidOrder/,
  );
  await assert.rejects(
    reorderCategories("owner", { type: "EXPENSE", ids: ["food"], orderVersion: 0 }),
    /invalidOrder/,
  );
  const result = await reorderCategories("owner", { type: "EXPENSE", ids, orderVersion: 0 });
  assert.equal(result.orderVersion, 1);
  assert.deepEqual(
    ids.map((id) => db.row(id)?.position),
    [0, 1, 2, 3],
  );
  await assert.rejects(
    reorderCategories("owner", { type: "EXPENSE", ids: ids.toReversed(), orderVersion: 0 }),
    /orderConflict/,
  );
});
