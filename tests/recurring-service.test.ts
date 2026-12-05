// In-memory rollback and authorization tests. PostgreSQL lock behavior needs a real DB.
import { test } from "vitest";
import assert from "node:assert/strict";
import { prisma } from "../lib/prisma";
import { generateOccurrence, ruleAction, saveRule } from "../lib/recurring/service";
import { Money } from "../lib/dashboard/math";
type Row = Record<string, any>;
const now = new Date("2026-11-29T08:00:00Z");
function fixture(extra: Row = {}) {
  let state: Record<string, Row[]> = {
    user: [{ id: "u", reportVersion: 0, emailNotifications: false }],
    recurringRule: [
      {
        id: "r",
        userId: "u",
        name: "Rent",
        version: 1,
        accountId: "a",
        categoryId: "c",
        type: "EXPENSE",
        currency: "MMK",
        amount: "20.00",
        transactionTemplate: {},
        startsAt: new Date("2026-11-29T05:30Z"),
        anchorDate: "2026-11-29",
        scheduleTime: "12:00",
        timeZone: "Asia/Yangon",
        frequency: "MONTHLY",
        interval: 1,
        nextRunAt: new Date("2026-11-29T05:30Z"),
        occurrenceIndex: 0,
        isActive: true,
        deletedAt: null,
        endsAt: null,
        note: null,
        ...extra,
      },
    ],
    financialAccount: [
      { id: "a", userId: "u", currency: "MMK", balance: "100.00", isArchived: false },
      { id: "b", userId: "u", currency: "MMK", balance: "50.00", isArchived: false },
    ],
    category: [{ id: "c", userId: "u", type: "EXPENSE", isArchived: false, isSystem: false }],
    transaction: [],
    notification: [],
    attachment: [],
    tag: [],
    transactionTag: [],
  };
  let fail = false;
  const matches = (row: Row, where: Row): boolean =>
    Object.entries(where).every(([key, v]) => {
      if (v instanceof Date) return row[key]?.getTime() === v.getTime();
      if (v && typeof v === "object") {
        if ("lte" in v) return row[key] <= v.lte;
        return matches(row, v);
      }
      return row[key] === v;
    });
  const tx: Row = { $queryRaw: async () => [] };
  const apply = (row: Row, data: Row) => {
    for (const [k, v] of Object.entries(data))
      row[k] =
        v && typeof v === "object" && "increment" in v
          ? k === "balance"
            ? new Money(row[k]).plus(v.increment).toFixed(2)
            : row[k] + v.increment
          : v;
    return row;
  };
  for (const model of Object.keys(state)) {
    const find = (where: Row) => state[model].find((r) => matches(r, where)) ?? null;
    const create = ({ data }: Row) => {
      if (model === "notification" && fail) throw new Error("Injected notification failure");
      const row = { id: `${model}${state[model].length}`, deletedAt: null, ...data };
      state[model].push(row);
      return row;
    };
    tx[model] = {
      findFirst: async ({ where }: Row) => find(where),
      findUnique: async ({ where }: Row) => find(where),
      findUniqueOrThrow: async ({ where }: Row) => {
        const r = find(where);
        assert.ok(r);
        return r;
      },
      count: async ({ where }: Row) => state[model].filter((r) => matches(r, where)).length,
      create: async (v: Row) => create(v),
      createMany: async ({ data }: Row) => data.map((d: Row) => create({ data: d })),
      update: async ({ where, data }: Row) => {
        const r = find(where);
        assert.ok(r);
        return apply(r, data);
      },
      upsert: async ({ where, create: data }: Row) => find(where) ?? create({ data }),
    };
  }
  (prisma as any).$transaction = async (fn: (client: any) => Promise<any>) => {
    const old = structuredClone(state);
    try {
      return await fn(tx);
    } catch (e) {
      state = old;
      throw e;
    }
  };
  return {
    state: () => state,
    fail: () => {
      fail = true;
    },
  };
}
test("scheduled posting updates balances, reports and notifications atomically once", async () => {
  const db = fixture();
  assert.equal(await generateOccurrence("r", "u", now), "generated");
  assert.equal(db.state().financialAccount[0].balance, "80.00");
  assert.equal(db.state().user[0].reportVersion, 1);
  assert.equal(db.state().notification.length, 1);
  assert.equal(db.state().transaction.length, 1);
  assert.equal(await generateOccurrence("r", "u", now), "idle");
  // Recover a stale cursor; even a deleted transaction must not be charged again.
  db.state().transaction[0].deletedAt = now;
  Object.assign(db.state().recurringRule[0], {
    occurrenceIndex: 0,
    nextRunAt: new Date("2026-11-29T05:30Z"),
  });
  assert.equal(await generateOccurrence("r", "u", now), "duplicate");
  assert.equal(db.state().financialAccount[0].balance, "80.00");
});
test("posting failure rolls back the ledger, account and schedule cursor together", async () => {
  const db = fixture();
  db.fail();
  await assert.rejects(generateOccurrence("r", "u", now), /Injected/);
  assert.equal(db.state().transaction.length, 0);
  assert.equal(db.state().financialAccount[0].balance, "100.00");
  assert.equal(db.state().recurringRule[0].occurrenceIndex, 0);
  assert.equal(db.state().user[0].reportVersion, 0);
});
test("archived accounts pause invalid templates without posting; foreign owners cannot act", async () => {
  const db = fixture();
  db.state().financialAccount[0].isArchived = true;
  assert.equal(await generateOccurrence("r", "u", now), "paused");
  assert.equal(db.state().transaction.length, 0);
  assert.equal(db.state().recurringRule[0].isActive, false);
  await assert.rejects(ruleAction("other", "r", { action: "skip", version: 2 }, now), /notFound/);
});
test("skip, pause, resume, soft delete and stale mutations preserve generated history", async () => {
  const db = fixture({
    frequency: "DAILY",
    anchorDate: "2026-11-01",
    startsAt: new Date("2026-11-01T05:30Z"),
    nextRunAt: new Date("2026-11-01T05:30Z"),
  });
  await ruleAction("u", "r", { action: "skip", version: 1 }, now);
  assert.equal(db.state().recurringRule[0].occurrenceIndex, 1);
  assert.equal(db.state().transaction.length, 0);
  await assert.rejects(ruleAction("u", "r", { action: "pause", version: 1 }, now), /conflict/);
  await ruleAction("u", "r", { action: "pause", version: 2 }, now);
  await ruleAction("u", "r", { action: "resume", version: 3 }, now);
  assert.equal(db.state().recurringRule[0].nextRunAt.toISOString(), "2026-11-30T05:30:00.000Z");
  await ruleAction("u", "r", { action: "delete", version: 4 }, now);
  assert.equal(await generateOccurrence("r", "u", new Date("2026-12-01")), "idle");
  assert.ok(db.state().recurringRule[0].deletedAt);
});
test("ended rules stop; new rules enforce ownership and account currency", async () => {
  const db = fixture({ endsAt: new Date("2026-11-28T17:29:59Z") });
  assert.equal(await generateOccurrence("r", "u", now), "ended");
  assert.equal(db.state().transaction.length, 0);
  const input = {
    name: "Salary",
    type: "INCOME",
    amount: "10",
    currency: "USD",
    accountId: "a",
    categoryId: "c",
    frequency: "MONTHLY",
    startDate: "2026-11-29",
    scheduleTime: "12:00",
    timeZone: "Asia/Yangon",
  };
  await assert.rejects(saveRule("u", input, undefined, now), /invalidInput/);
});
test("legacy transfer templates generate a paired transfer with exact conserved balances", async () => {
  const db = fixture({
    transactionTemplate: { kind: "TRANSFER", toAccountId: "b", tags: ["rent"] },
  });
  db.state().category[0].isSystem = true;
  db.state().category[0].isArchived = true;
  assert.equal(await generateOccurrence("r", "u", now), "generated");
  assert.equal(db.state().financialAccount[0].balance, "80.00");
  assert.equal(db.state().financialAccount[1].balance, "70.00");
  const rows = db.state().transaction;
  assert.equal(rows.length, 2);
  assert.equal(rows[0].transferGroupId, rows[1].transferGroupId);
  assert.equal(rows[0].recurringRuleId, "r");
  assert.equal(rows[1].recurringRuleId, undefined);
  assert.equal(db.state().transactionTag.length, 2);
  assert.equal(db.state().notification.length, 1);
  assert.equal(db.state().notification[0].emailPayload, undefined);
});
test("cross-currency targets and foreign attachments pause without changing money", async () => {
  let db = fixture({ transactionTemplate: { kind: "TRANSFER", toAccountId: "b" } });
  db.state().category[0].isSystem = true;
  db.state().financialAccount[1].currency = "USD";
  assert.equal(await generateOccurrence("r", "u", now), "paused");
  assert.equal(db.state().financialAccount[0].balance, "100.00");
  const attachmentId = "00000000-0000-4000-8000-000000000000";
  db = fixture({ transactionTemplate: { attachmentId } });
  db.state().attachment.push({ id: attachmentId, userId: "other", ready: true });
  assert.equal(await generateOccurrence("r", "u", now), "paused");
  assert.equal(db.state().transaction.length, 0);
});
