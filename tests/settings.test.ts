import { test } from "vitest";
import assert from "node:assert/strict";
import speakeasy from "speakeasy";
import {
  encryptSecret,
  decryptSecret,
  tokenStep,
  recoveryCodes,
  recoveryHash,
} from "../lib/settings/totp";
import {
  preferencesSchema,
  accountSchema,
  changePasswordSchema,
  deleteUserSchema,
} from "../lib/settings/validation";
import { parseImportCsv } from "../lib/settings/data";
process.env.TOTP_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString("base64");
const secret = "JBSWY3DPEHPK3PXP";
test("TOTP seeds use authenticated encryption with random nonces and fail closed on tampering", () => {
  const a = encryptSecret(secret),
    b = encryptSecret(secret);
  assert.notEqual(a, b);
  assert.equal(decryptSecret(a), secret);
  const bytes = Buffer.from(a, "base64");
  bytes[28] ^= 1;
  assert.throws(() => decryptSecret(bytes.toString("base64")));
  const old = process.env.TOTP_ENCRYPTION_KEY;
  process.env.TOTP_ENCRYPTION_KEY = "";
  assert.throws(() => encryptSecret(secret));
  process.env.TOTP_ENCRYPTION_KEY = old;
});
test("TOTP accepts one neighboring time step, rejects replays, bad formats and expired codes", () => {
  const encrypted = encryptSecret(secret),
    now = Date.UTC(2026, 10, 29, 12),
    step = Math.floor(now / 30000);
  const code = speakeasy.totp({ secret, encoding: "base32", time: now / 1000 });
  assert.equal(tokenStep(encrypted, code, -1, now), step);
  assert.equal(tokenStep(encrypted, code, step, now), null);
  assert.equal(tokenStep(encrypted, code, -1, now + 90000), null);
  assert.equal(tokenStep(encrypted, "abc123", -1, now), null);
  assert.equal(tokenStep(encrypted, code, -1, now + 30000), step);
});
test("recovery codes carry 96 random bits and expose only hashes for persistence", () => {
  const result = recoveryCodes();
  assert.equal(result.codes.length, 10);
  assert.equal(new Set(result.codes).size, 10);
  result.codes.forEach((code, i) => {
    assert.match(code, /^[a-f0-9]{24}$/);
    assert.equal(result.hashes[i], recoveryHash(code));
    assert.notEqual(result.hashes[i], code);
  });
});
test("settings reject arbitrary preferences and invalid/destructive inputs", () => {
  const v = {
    currency: "MMK",
    language: "my",
    theme: "DARK",
    dateFormat: "dd/MM/yyyy",
    firstDayOfWeek: 0,
    timeZone: "Asia/Yangon",
  };
  assert.ok(preferencesSchema.safeParse(v).success);
  for (const change of [
    { firstDayOfWeek: 7 },
    { dateFormat: "<script>" },
    { timeZone: "Invalid/Zone" },
    { theme: "PURPLE" },
    { admin: true },
  ])
    assert.equal(preferencesSchema.safeParse({ ...v, ...change }).success, false);
  assert.equal(accountSchema.safeParse({ name: "", type: "CASH", currency: "MMK" }).success, false);
  assert.equal(
    accountSchema.safeParse({
      name: "Cash",
      type: "CASH",
      currency: "MMK",
      openingBalance: "1e8",
    }).success,
    false,
  );
  assert.equal(
    changePasswordSchema.safeParse({
      newPassword: "long-enough-password",
      confirmPassword: "different",
    }).success,
    false,
  );
  assert.equal(deleteUserSchema.safeParse({ confirmation: "delete" }).success, false);
});
test("CSV parsing handles quoted Burmese notes, BOM and multiline records", () => {
  const rows = parseImportCsv(
    '\uFEFFdate,type,amount,currency,account,category,note\r\n2026-11-01,EXPENSE,100,MMK,Cash,Food,"မုန့်၊ ကော်ဖီ\nLunch"\r\n',
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0].note, "မုန့်၊ ကော်ဖီ\nLunch");
});
test("CSV rejects duplicate/missing headers, malformed quoting and oversized batches", () => {
  assert.throws(() => parseImportCsv("date,date\n1,2"), /invalidCsv/);
  assert.throws(() => parseImportCsv('date,type,amount,currency,account\n"oops'), /invalidCsv/);
  assert.throws(
    () =>
      parseImportCsv(
        "date,type,amount,currency,account\n" + "2026-01-01,INCOME,1,MMK,Cash\n".repeat(101),
      ),
    /importRowLimit/,
  );
});
test("full export CSV imports only active primary transaction rows", () => {
  const rows = parseImportCsv(
    "recordType,date,type,amount,currency,account\naccounts,,,,,Cash\ntransaction,2026-11-01,EXPENSE,1,MMK,Cash\ntransfer-peer,2026-11-01,TRANSFER,1,MMK,Bank\ndeleted-transaction,2026-11-01,INCOME,1,MMK,Cash",
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0].recordType, "transaction");
});
