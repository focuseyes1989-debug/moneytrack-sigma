// In-memory ownership/rollback tests; PostgreSQL concurrency is an integration check.
import { test } from "vitest";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { hashSync } from "bcryptjs";
import { Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { saveAccount, accountAction } from "../lib/settings/accounts";
import { importData, exportData, deleteUser } from "../lib/settings/data";
import { confirmEmailChange } from "../lib/settings/profile";
import { requireProof, consumeSecondFactor } from "../lib/settings/security";
import { encryptSecret, recoveryHash } from "../lib/settings/totp";
import { setupTwoFactor, enableTwoFactor, verifySessionFactor } from "../lib/settings/two-factor";
import speakeasy from "speakeasy";
import { Money, dashboardPeriod } from "../lib/dashboard/math";
type Row = Record<string, any>;
process.env.TOTP_ENCRYPTION_KEY = Buffer.alloc(32, 11).toString("base64");
const password = "correct-password-for-tests",
  passwordHash = hashSync(password, 12);
const user = {
  id: "u",
  currency: "MMK" as const,
  language: "en" as const,
  ...dashboardPeriod(new Date(), "Asia/Yangon"),
};
function fixture() {
  let state: Record<string, Row[]> = {
    user: [
      {
        id: "u",
        name: "Owner",
        email: "old@example.com",
        emailVerified: new Date(),
        passwordHash,
        sessionVersion: 0,
        reportVersion: 0,
        currency: "MMK",
        language: "en",
        totpSecret: null,
        recoveryCodeHashes: [],
        totpLastStep: -1,
      },
    ],
    financialAccount: [
      {
        id: "a",
        userId: "u",
        name: "Cash",
        type: "CASH",
        currency: "MMK",
        balance: "100.00",
        version: 1,
        isDefault: true,
        isArchived: false,
      },
      {
        id: "b",
        userId: "u",
        name: "Bank",
        type: "BANK",
        currency: "MMK",
        balance: "0.00",
        version: 1,
        isDefault: false,
        isArchived: false,
      },
    ],
    category: [
      {
        id: "c",
        userId: "u",
        name: "Food",
        nameMy: "စားစရာ",
        type: "EXPENSE",
        isArchived: false,
        isSystem: false,
      },
    ],
    authDevice: [
      {
        id: "d",
        userId: "u",
        mfaVerified: true,
        revokedAt: null,
        expiresAt: new Date(Date.now() + 3600000),
        createdAt: new Date(),
        lastSeenAt: new Date(),
      },
    ],
    transaction: [],
    debt: [],
    debtPayment: [],
    accountLoan: [],
    accountLoanPayment: [],
    transactionTag: [],
    recurringRule: [],
    tag: [],
    attachment: [],
    notification: [],
    importBatch: [],
    budget: [],
    budgetNotification: [],
    authToken: [],
    emailChange: [],
    blobDeletion: [],
  };
  let failTag = false;
  const matches = (r: Row, w: Row): boolean =>
    Object.entries(w).every(([k, v]) => {
      if (k === "OR") return v.some((item: Row) => matches(r, item));
      if (k === "AND") return v.every((item: Row) => matches(r, item));
      if (v instanceof Date) return r[k]?.getTime() === v.getTime();
      if (v && typeof v === "object") {
        if ("gt" in v) return r[k] > v.gt;
        if ("in" in v) return v.in.includes(r[k]);
        if ("not" in v) return r[k] !== v.not;
        if ("path" in v) return v.path.reduce((o: Row, key: string) => o?.[key], r[k]) === v.equals;
        return matches(r, v);
      }
      return r[k] === v;
    });
  const tx: Row = { $queryRaw: async () => [] };
  let sequence = 0;
  for (const model of Object.keys(state)) {
    const find = (where: Row) => state[model].find((r) => matches(r, where)) ?? null;
    const view = (row: Row | null, args: Row = {}) => {
      if (!row) return null;
      let value = { ...row };
      if (model === "financialAccount") value.balance = new Prisma.Decimal(value.balance);
      if (model === "transaction" && args.include?.tags)
        value.tags = state.transactionTag
          .filter((t) => t.transactionId === row.id)
          .map((t) => ({ tagId: t.tagId }));
      if (args.select)
        value = Object.fromEntries(
          Object.entries(args.select)
            .filter(([, v]) => v === true)
            .map(([k]) => [k, value[k]]),
        );
      return value;
    };
    const create = ({ data }: Row) => {
      const row = {
        id: `${model}${++sequence}`,
        version: 1,
        isDefault: false,
        isArchived: false,
        deletedAt: null,
        transferGroupId: null,
        recurringRuleId: null,
        scheduledFor: null,
        requestKey: null,
        ...data,
      };
      state[model].push(row);
      return view(row);
    };
    const apply = (row: Row, data: Row) => {
      for (const [k, v] of Object.entries(data))
        row[k] =
          v && typeof v === "object" && "increment" in v
            ? k === "balance"
              ? new Money(row[k]).plus(String(v.increment)).toFixed(2)
              : (row[k] ?? 0) + v.increment
            : v;
    };
    tx[model] = {
      findFirst: async (args: Row) => view(find(args.where), args),
      findUnique: async (args: Row) => view(find(args.where), args),
      findUniqueOrThrow: async (args: Row) => {
        const r = find(args.where);
        assert.ok(r);
        return view(r, args);
      },
      findMany: async (args: Row) =>
        state[model].filter((r) => matches(r, args.where ?? {})).map((r) => view(r, args)),
      count: async ({ where }: Row) => state[model].filter((r) => matches(r, where)).length,
      create: async (args: Row) => create(args),
      createMany: async ({ data }: Row) => {
        if (model === "transactionTag" && failTag) throw new Error("Injected import failure");
        data.forEach((d: Row) => create({ data: d }));
        return { count: data.length };
      },
      update: async ({ where, data }: Row) => {
        const row = find(where);
        assert.ok(row);
        apply(row, data);
        return view(row);
      },
      updateMany: async ({ where, data }: Row) => {
        const rows = state[model].filter((r) => matches(r, where));
        rows.forEach((r) => apply(r, data));
        return { count: rows.length };
      },
      upsert: async ({ where, create: data }: Row) => view(find(where)) ?? create({ data }),
      delete: async ({ where }: Row) => {
        const row = find(where);
        assert.ok(row);
        state[model] = state[model].filter((r) => r !== row);
        return view(row);
      },
      deleteMany: async ({ where }: Row) => {
        const old = state[model].length;
        state[model] = state[model].filter((r) => !matches(r, where));
        return { count: old - state[model].length };
      },
    };
    (prisma as any)[model] = tx[model];
  }
  (prisma as any).$transaction = async (fn: (tx: any) => Promise<any>) => {
    const snapshot = structuredClone(state);
    try {
      return await fn(tx);
    } catch (e) {
      state = snapshot;
      throw e;
    }
  };
  return {
    state: () => state,
    tx: tx as Prisma.TransactionClient,
    fail: () => {
      failTag = true;
    },
  };
}
test("account defaults remain unique and edits enforce owner, immutable currency and versions", async () => {
  const db = fixture();
  await accountAction("u", "b", 1, "default");
  assert.equal(db.state().financialAccount.filter((a) => a.isDefault).length, 1);
  assert.equal(db.state().financialAccount[1].isDefault, true);
  await assert.rejects(
    saveAccount("u", { name: "Renamed", type: "BANK", currency: "MMK", version: 1 }, "b"),
    /conflict/,
  );
  await assert.rejects(
    saveAccount("u", { name: "Bank", type: "BANK", currency: "USD", version: 2 }, "b"),
    /immutableCurrency/,
  );
  await assert.rejects(accountAction("intruder", "b", 2, "delete"), /notFound/);
  await assert.rejects(
    saveAccount("u", { name: "Cash", type: "CASH", currency: "MMK" }),
    /duplicateName/,
  );
});
test("nonzero account deletion is blocked; referenced zero accounts archive and pause rules", async () => {
  const db = fixture();
  await assert.rejects(accountAction("u", "a", 1, "delete"), /accountHasBalance/);
  db.state().transaction.push({ id: "history", userId: "u", accountId: "b" });
  db.state().recurringRule.push({
    id: "r",
    userId: "u",
    accountId: "b",
    isActive: true,
    version: 1,
  });
  assert.equal(await accountAction("u", "b", 1, "delete"), "archived");
  assert.equal(db.state().financialAccount[1].isArchived, true);
  assert.equal(db.state().recurringRule[0].isActive, false);
  assert.equal(db.state().transaction.length, 1);
});
test("CSV import is all-or-nothing and a batch retry cannot change balances twice", async () => {
  const db = fixture(),
    batchId = crypto.randomUUID(),
    csv = `date,type,amount,currency,account,category,note\n${user.today},EXPENSE,20,MMK,Cash,Food,Lunch\n${user.today},EXPENSE,10,MMK,Cash,Food,Dinner`;
  assert.equal(await importData(user, { batchId, csv }), 2);
  assert.equal(db.state().financialAccount[0].balance, "70.00");
  assert.equal(db.state().transaction.length, 2);
  assert.equal(await importData(user, { batchId, csv }), 2);
  assert.equal(db.state().financialAccount[0].balance, "70.00");
  await assert.rejects(importData(user, { batchId, csv: csv.replace("20,", "21,") }), /conflict/);
  const bad = csv.replace("Dinner", "Dinner").replace(/10,MMK/, "-10,MMK");
  await assert.rejects(
    importData(user, { batchId: crypto.randomUUID(), csv: bad }),
    /invalidCsvRow/,
  );
  assert.equal(db.state().transaction.length, 2);
});
test("CSV import rolls back earlier rows when a later ledger write fails", async () => {
  const db = fixture();
  db.fail();
  const csv = `date,type,amount,currency,account,category,tags\n${user.today},EXPENSE,20,MMK,Cash,Food,\n${user.today},EXPENSE,10,MMK,Cash,Food,lunch`;
  await assert.rejects(
    importData(user, { batchId: crypto.randomUUID(), csv }),
    /Injected import failure/,
  );
  assert.equal(db.state().transaction.length, 0);
  assert.equal(db.state().financialAccount[0].balance, "100.00");
  assert.equal(db.state().importBatch.length, 0);
  assert.equal(db.state().user[0].reportVersion, 0);
});
test("proof checks require a current session, password and a fresh second factor", async () => {
  const db = fixture();
  await assert.rejects(
    requireProof(db.tx, "u", "d", { currentPassword: "wrong", code: "" }),
    /invalidProof/,
  );
  db.state().authDevice[0].revokedAt = new Date();
  await assert.rejects(
    requireProof(db.tx, "u", "d", { currentPassword: password, code: "" }),
    /unauthorized/,
  );
  db.state().authDevice[0].revokedAt = null;
  db.state().user[0].passwordHash = null;
  db.state().authDevice[0].createdAt = new Date(Date.now() - 11 * 60000);
  await assert.rejects(
    requireProof(db.tx, "u", "d", { currentPassword: "", code: "" }),
    /recentLoginRequired/,
  );
});
test("recovery codes are consumed once and a reused code is rejected", async () => {
  const db = fixture(),
    owner = db.state().user[0];
  owner.totpSecret = encryptSecret("JBSWY3DPEHPK3PXP");
  owner.recoveryCodeHashes = [recoveryHash("1234567890abcdef12345678")];
  await consumeSecondFactor(db.tx, owner as any, "1234567890abcdef12345678");
  assert.equal(owner.recoveryCodeHashes.length, 0);
  await assert.rejects(
    consumeSecondFactor(db.tx, owner as any, "1234567890abcdef12345678"),
    /invalidProof/,
  );
});
test("TOTP enrollment confirms the seed before activation, stores hashed recovery codes and revokes sessions", async () => {
  const db = fixture(),
    setup = await setupTwoFactor("u", "d", { currentPassword: password });
  assert.ok(setup.qr.startsWith("data:image/png;base64,"));
  assert.equal(db.state().user[0].totpSecret, null);
  await assert.rejects(enableTwoFactor("u", "d", "not-a-code"), /invalidProof/);
  assert.equal(db.state().user[0].totpSecret, null);
  const code = speakeasy.totp({ secret: setup.secret, encoding: "base32" }),
    codes = await enableTwoFactor("u", "d", code);
  assert.equal(codes.length, 10);
  assert.ok(db.state().user[0].totpSecret);
  assert.equal(db.state().user[0].totpPendingSecret, null);
  assert.equal(db.state().user[0].sessionVersion, 1);
  assert.ok(db.state().authDevice[0].revokedAt);
  assert.equal(db.state().user[0].recoveryCodeHashes[0], recoveryHash(codes[0]));
  await assert.rejects(verifySessionFactor("u", "d", 0, codes[0]), /unauthorized/);
});
test("email confirmation consumes its token, verifies the new address and revokes all sessions", async () => {
  const db = fixture(),
    token = "a".repeat(64),
    tokenHash = createHash("sha256").update(token).digest("hex");
  db.state().emailChange.push({
    id: "change",
    userId: "u",
    email: "new@example.com",
    tokenHash,
    expiresAt: new Date(Date.now() + 3600000),
  });
  await confirmEmailChange(token);
  assert.equal(db.state().user[0].email, "new@example.com");
  assert.equal(db.state().user[0].sessionVersion, 1);
  assert.ok(db.state().authDevice[0].revokedAt);
  await assert.rejects(confirmEmailChange(token), /invalidToken/);
});
test("data export omits authentication and outbox secrets; deletion queues owned blobs and removes financial records", async () => {
  const db = fixture();
  db.state().attachment.push({
    id: "attachment",
    userId: "u",
    pathname: "receipts/u/owned",
    contentType: "image/png",
    size: 10,
    ready: true,
  });
  db.state().notification.push({
    id: "n",
    userId: "u",
    title: "Hi",
    emailPayload: { to: "private@example.com", text: "hidden" },
  });
  const json = await exportData(user, "json");
  assert.equal(json.includes("passwordHash"), false);
  assert.equal(json.includes("totpSecret"), false);
  assert.equal(json.includes("emailPayload"), false);
  assert.equal(json.includes("private@example.com"), false);
  await assert.rejects(
    deleteUser("u", "d", { confirmation: "DELETE", currentPassword: "wrong" }),
    /invalidProof/,
  );
  assert.equal(db.state().user.length, 1);
  await deleteUser("u", "d", {
    confirmation: "DELETE",
    currentPassword: password,
  });
  assert.equal(db.state().user.length, 0);
  assert.equal(db.state().financialAccount.length, 0);
  assert.equal(db.state().attachment.length, 0);
  assert.equal(db.state().blobDeletion[0].pathname, "receipts/u/owned");
});
