// Vitest aliases only the server-only marker in tests. Application boundaries remain.
// This is an in-memory service test; tests/integration exercise PostgreSQL locks.
import { test } from "vitest";
import assert from "node:assert/strict";
import { prisma } from "../lib/prisma";
import { writeTransaction, deleteTransactions } from "../lib/transactions/service";
import { Money, dashboardPeriod } from "../lib/dashboard/math";

type Row = Record<string, unknown>;
function matches(row: Row, where: Row): boolean {
  return Object.entries(where).every(([key, value]) => {
    if (key === "OR") return (value as Row[]).some((condition) => matches(row, condition));
    if (value && typeof value === "object" && !Array.isArray(value) && !(value instanceof Date)) {
      if ("in" in value) return (value.in as unknown[]).includes(row[key]);
    }
    return row[key] === value;
  });
}
function fixture() {
  let state: Record<string, Row[]> = {
    transaction: [],
    financialAccount: [
      { id: "a", userId: "owner", currency: "MMK", isArchived: false, balance: "100.00" },
      { id: "b", userId: "owner", currency: "MMK", isArchived: false, balance: "50.00" },
      { id: "usd", userId: "owner", currency: "USD", isArchived: false, balance: "10.00" },
    ],
    category: [
      { id: "food", userId: "owner", type: "EXPENSE", name: "Food", isArchived: false },
      { id: "salary", userId: "owner", type: "INCOME", name: "Salary", isArchived: false },
    ],
    recurringRule: [],
    tag: [],
    transactionTag: [],
  };
  let sequence = 0,
    failAccount = "";
  const apply = (row: Row, data: Row) => {
    for (const [key, value] of Object.entries(data)) {
      if (value && typeof value === "object" && "increment" in value) {
        row[key] =
          key === "balance"
            ? new Money(String(row[key])).plus(String(value.increment)).toFixed(2)
            : Number(row[key]) + Number(value.increment);
      } else row[key] = value;
    }
  };
  const tx: Row = {
    $queryRaw: async () => [],
    user: { update: async () => ({ reportVersion: 1 }) },
  };
  for (const model of Object.keys(state)) {
    const rows = () => state[model];
    const find = (where: Row = {}) => rows().find((row) => matches(row, where)) ?? null;
    const create = ({ data }: { data: Row }) => {
      const row = {
        id: `${model}${++sequence}`,
        version: 1,
        deletedAt: null,
        transferGroupId: null,
        recurringRuleId: null,
        scheduledFor: null,
        requestKey: null,
        ...data,
      };
      rows().push(row);
      return row;
    };
    tx[model] = {
      findFirst: async ({ where }: { where: Row }) => find(where),
      findUnique: async ({ where }: { where: Row }) => find(where),
      findMany: async ({ where }: { where: Row }) => rows().filter((row) => matches(row, where)),
      create: async (input: { data: Row }) => create(input),
      createMany: async ({ data }: { data: Row[] }) => {
        data.forEach((row) => create({ data: row }));
        return { count: data.length };
      },
      update: async ({ where, data }: { where: Row; data: Row }) => {
        const row = find(where);
        assert.ok(row);
        apply(row, data);
        return row;
      },
      updateMany: async ({ where, data }: { where: Row; data: Row }) => {
        const found = rows().filter((row) => matches(row, where));
        if (model === "financialAccount" && found.some((row) => row.id === failAccount))
          throw new Error("Injected balance failure");
        found.forEach((row) => apply(row, data));
        return { count: found.length };
      },
      deleteMany: async ({ where }: { where: Row }) => {
        const before = rows().length;
        state[model] = rows().filter((row) => !matches(row, where));
        return { count: before - rows().length };
      },
      upsert: async ({ where, create: data }: { where: Row; create: Row }) => {
        const compound = Object.values(where)[0] as Row;
        return find(compound) ?? create({ data });
      },
    };
  }
  const client = prisma as unknown as {
    $transaction: (run: (tx: Row) => Promise<unknown>) => Promise<unknown>;
  };
  client.$transaction = async (run) => {
    const snapshot = structuredClone(state);
    try {
      return await run(tx);
    } catch (error) {
      state = snapshot;
      throw error;
    }
  };
  return {
    rows: () => state.transaction,
    balance: (id: string) => state.financialAccount.find((row) => row.id === id)!.balance,
    failBalance: (id: string) => {
      failAccount = id;
    },
  };
}
const user = {
  id: "owner",
  currency: "MMK" as const,
  language: "en" as const,
  ...dashboardPeriod(new Date(), "Asia/Yangon"),
};
const input = (extra: Row = {}) => ({
  kind: "EXPENSE",
  requestKey: crypto.randomUUID(),
  amount: "20.00",
  currency: "MMK",
  accountId: "a",
  categoryId: "food",
  date: user.today,
  ...extra,
});
test("create retries, amount edits, account moves and stale edits preserve balances", async () => {
  const db = fixture(),
    value = input();
  const id = await writeTransaction(user, value);
  assert.equal(db.balance("a"), "80.00");
  assert.equal(await writeTransaction(user, value), id);
  assert.equal(db.balance("a"), "80.00");
  await writeTransaction(user, { ...value, version: 1, accountId: "b", amount: "30.00" }, id);
  assert.equal(db.balance("a"), "100.00");
  assert.equal(db.balance("b"), "20.00");
  await assert.rejects(writeTransaction(user, { ...value, version: 1 }, id), /conflict/);
  assert.equal(db.balance("a"), "100.00");
  assert.equal(db.balance("b"), "20.00");
});
test("editing either transfer leg reverses the old pair and applies the new pair once", async () => {
  const db = fixture(),
    value = input({ kind: "TRANSFER", toAccountId: "b", amount: "10.00" });
  const id = await writeTransaction(user, value);
  assert.equal(db.balance("a"), "90.00");
  assert.equal(db.balance("b"), "60.00");
  const incoming = db.rows().find((row) => row.type === "INCOME")!;
  await writeTransaction(
    user,
    { ...value, version: 1, accountId: "b", toAccountId: "a", amount: "5.00" },
    String(incoming.id),
  );
  assert.equal(db.balance("a"), "105.00");
  assert.equal(db.balance("b"), "45.00");
  assert.equal(db.rows().filter((row) => !row.deletedAt).length, 2);
  await deleteTransactions(user, { ids: [id] });
  assert.equal(db.balance("a"), "100.00");
  assert.equal(db.balance("b"), "50.00");
  assert.equal(await deleteTransactions(user, { ids: [id] }), 0);
  assert.equal(db.balance("a"), "100.00");
});
test("bulk delete deduplicates transfer legs and reverses each balance once", async () => {
  const db = fixture();
  await writeTransaction(user, input({ kind: "TRANSFER", toAccountId: "b", amount: "12.34" }));
  const ids = db.rows().map((row) => String(row.id));
  assert.equal(await deleteTransactions(user, { ids: [...ids, ids[0]] }), 2);
  assert.equal(db.balance("a"), "100.00");
  assert.equal(db.balance("b"), "50.00");
});
test("foreign ownership, category mismatch and cross-currency transfers fail closed", async () => {
  const db = fixture(),
    id = await writeTransaction(user, input());
  await assert.rejects(
    writeTransaction({ ...user, id: "intruder" }, input({ version: 1 }), id),
    /notFound/,
  );
  await assert.rejects(deleteTransactions({ ...user, id: "intruder" }, { ids: [id] }), /notFound/);
  await assert.rejects(writeTransaction(user, input({ categoryId: "salary" })), /categoryRequired/);
  await assert.rejects(
    writeTransaction(user, input({ kind: "TRANSFER", toAccountId: "usd" })),
    /invalidRate/,
  );
  assert.equal(db.balance("a"), "80.00");
  assert.equal(db.balance("b"), "50.00");
});
test("a failure after the debit rolls the entire transfer back", async () => {
  const db = fixture();
  db.failBalance("b");
  await assert.rejects(
    writeTransaction(user, input({ kind: "TRANSFER", toAccountId: "b" })),
    /Injected balance failure/,
  );
  assert.equal(db.balance("a"), "100.00");
  assert.equal(db.balance("b"), "50.00");
  assert.equal(db.rows().length, 0);
});
