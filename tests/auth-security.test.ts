import { test } from "vitest";
import assert from "node:assert/strict";
import { compare, hash } from "bcryptjs";
import {
  emailSchema,
  loginSchema,
  registerSchema,
  resetSchema,
  tokenSchema,
} from "../lib/auth/validation";
import { hashToken, newToken } from "../lib/auth/crypto";

const registration = {
  name: " Test User ",
  email: " Person@Example.COM ",
  password: "secure password 123",
  confirmPassword: "secure password 123",
};
test("registration canonicalizes identity and defaults to Burmese", () => {
  const result = registerSchema.parse(registration);
  assert.equal(result.email, "person@example.com");
  assert.equal(result.name, "Test User");
  assert.equal(result.language, "my");
});
test("rejects empty identity, malformed email, weak and mismatched passwords", () => {
  assert.equal(registerSchema.safeParse({ ...registration, name: " " }).success, false);
  assert.equal(emailSchema.safeParse({ email: "not-an-email" }).success, false);
  assert.equal(
    registerSchema.safeParse({ ...registration, password: "short", confirmPassword: "short" })
      .success,
    false,
  );
  assert.equal(
    registerSchema.safeParse({ ...registration, confirmPassword: "another password" }).success,
    false,
  );
});
test("bcrypt 72-byte boundary includes multibyte Burmese passwords", () => {
  const accepted = "က".repeat(24);
  const rejected = "က".repeat(25);
  assert.equal(
    registerSchema.safeParse({ ...registration, password: accepted, confirmPassword: accepted })
      .success,
    true,
  );
  assert.equal(
    registerSchema.safeParse({ ...registration, password: rejected, confirmPassword: rejected })
      .success,
    false,
  );
  assert.equal(
    loginSchema.safeParse({ email: "a@example.com", password: rejected }).success,
    false,
  );
  assert.equal(
    loginSchema.safeParse({ email: "a@example.com", password: "a".repeat(73) }).success,
    false,
  );
});
test("reset requires valid token and confirmed strong password", () => {
  const token = "a".repeat(64);
  assert.equal(
    resetSchema.safeParse({
      token,
      password: registration.password,
      confirmPassword: registration.password,
    }).success,
    true,
  );
  assert.equal(
    resetSchema.safeParse({ token, password: registration.password, confirmPassword: "mismatch" })
      .success,
    false,
  );
  assert.equal(
    resetSchema.safeParse({
      token: "../bad",
      password: registration.password,
      confirmPassword: registration.password,
    }).success,
    false,
  );
});
test("tokens have 256 random bits, hashed storage and bounded expiry", () => {
  const before = Date.now();
  const first = newToken(60);
  const second = newToken(60);
  assert.equal(tokenSchema.safeParse(first).success, true);
  assert.notEqual(first.token, second.token);
  assert.notEqual(first.tokenHash, first.token);
  assert.equal(first.tokenHash, hashToken(first.token));
  assert.ok(first.expiresAt.getTime() >= before + 3_600_000);
  assert.ok(first.expiresAt.getTime() <= Date.now() + 3_600_000);
});
test("bcrypt stores a salted hash and rejects an incorrect password", async () => {
  const value = await hash(registration.password, 12);
  assert.match(value, /^\$2[aby]\$12\$/);
  assert.notEqual(value, registration.password);
  assert.equal(await compare(registration.password, value), true);
  assert.equal(await compare("wrong password", value), false);
});
