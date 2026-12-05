import { spawnSync } from "node:child_process";

// Never log credentials. Deployment validation runs before any database mutation.
if (process.env.MONEYTRACK_E2E === "1" || process.env.RESEND_BASE_URL)
  throw new Error("Test runtime flags/mail endpoints must not be deployed");
if (process.env.SENTRY_AUTH_TOKEN && (!process.env.SENTRY_ORG || !process.env.SENTRY_PROJECT))
  throw new Error("Sentry upload requires SENTRY_ORG and SENTRY_PROJECT");
const required = [
  "DATABASE_URL",
  "DIRECT_URL",
  "APP_URL",
  "AUTH_URL",
  "AUTH_SECRET",
  "CRON_SECRET",
  "TOTP_ENCRYPTION_KEY",
  "BLOB_READ_WRITE_TOKEN",
  "RESEND_API_KEY",
  "EMAIL_FROM",
];
for (const key of required) {
  if (!process.env[key] || /CHANGE_ME|REPLACE_WITH|YOUR_VERIFIED/.test(process.env[key]))
    throw new Error(`Configure ${key} before deployment`);
}
if (
  /onboarding@resend\.dev/i.test(process.env.EMAIL_FROM) &&
  !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(process.env.PERSONAL_EMAIL ?? "")
)
  throw new Error("Resend test sender requires PERSONAL_EMAIL matching your Resend account");
for (const key of ["AUTH_SECRET", "CRON_SECRET"]) {
  if (process.env[key].length < 32)
    throw new Error(`${key} must contain at least 32 random characters`);
}
if (Buffer.from(process.env.TOTP_ENCRYPTION_KEY, "base64").length !== 32)
  throw new Error("TOTP_ENCRYPTION_KEY must encode exactly 32 bytes");
for (const key of ["APP_URL", "AUTH_URL"]) {
  const url = new URL(process.env[key]);
  if (
    url.protocol !== "https:" ||
    url.pathname !== "/" ||
    url.search ||
    url.hash ||
    url.username ||
    url.password
  )
    throw new Error(`${key} must be a canonical HTTPS origin`);
}
if (new URL(process.env.APP_URL).origin !== new URL(process.env.AUTH_URL).origin)
  throw new Error("APP_URL and AUTH_URL must match");
for (const key of ["DATABASE_URL", "DIRECT_URL"]) {
  if (!["postgres:", "postgresql:"].includes(new URL(process.env[key]).protocol))
    throw new Error(`${key} must be PostgreSQL`);
}
if (Boolean(process.env.AUTH_GOOGLE_ID) !== Boolean(process.env.AUTH_GOOGLE_SECRET))
  throw new Error("Configure both Google OAuth keys or neither");
if (process.env.VERCEL_ENV === "preview" && process.env.ALLOW_PREVIEW_MIGRATIONS !== "true")
  throw new Error(
    "Preview deploy requires an isolated database/store and ALLOW_PREVIEW_MIGRATIONS=true; see docs/DEPLOYMENT.md",
  );

for (const [script, args] of [
  ["scripts/security-audit.mjs", []],
  ["node_modules/prisma/build/index.js", ["generate"]],
  ["node_modules/prisma/build/index.js", ["migrate", "deploy"]],
  ["node_modules/next/dist/bin/next", ["build", "--webpack"]],
]) {
  const result = spawnSync(process.execPath, [script, ...args], {
    stdio: "inherit",
    env: process.env,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status || 1);
}
