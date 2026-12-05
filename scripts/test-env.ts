import { config } from "dotenv";
export function assertTestDatabaseUrl(raw: string | undefined, applicationUrl?: string): string {
  if (!raw)
    throw new Error(
      "TEST_DATABASE_URL is required; production DATABASE_URL is never used as a fallback.",
    );
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("TEST_DATABASE_URL must be a PostgreSQL URL.");
  }
  if (
    !["postgresql:", "postgres:"].includes(url.protocol) ||
    !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
  )
    throw new Error("Test databases must use PostgreSQL on loopback.");
  if (!/^moneytrack_test(?:_[a-z0-9_]+)?$/.test(decodeURIComponent(url.pathname.slice(1))))
    throw new Error("Test database name must be moneytrack_test or moneytrack_test_<suffix>.");
  if (url.searchParams.has("schema") && url.searchParams.get("schema") !== "public")
    throw new Error("Tests require a dedicated public schema.");
  if (applicationUrl) {
    try {
      const app = new URL(applicationUrl);
      if (
        ["localhost", "127.0.0.1", "[::1]"].includes(app.hostname) &&
        (app.port || "5432") === (url.port || "5432") &&
        decodeURIComponent(app.pathname) === decodeURIComponent(url.pathname)
      )
        throw new Error("Test database must differ from the configured application database.");
    } catch (error) {
      if (error instanceof Error && error.message.startsWith("Test database must differ"))
        throw error;
    }
  }
  return url.toString();
}
export function testEnvironment(env: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv {
  config({ path: ".env.test.local" });
  config({ path: ".env.test" });
  const source = env === process.env ? process.env : env;
  const url = assertTestDatabaseUrl(
    source.TEST_DATABASE_URL,
    source.MONEYTRACK_TEST_PROCESS === "1" ? undefined : source.DATABASE_URL,
  );
  const port = Number(source.E2E_PORT ?? 3100);
  if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error("Invalid E2E_PORT.");
  return {
    ...source,
    TEST_DATABASE_URL: url,
    DATABASE_URL: url,
    DIRECT_URL: url,
    MONEYTRACK_TEST_PROCESS: "1",
    APP_URL: `http://127.0.0.1:${port}`,
    AUTH_URL: `http://127.0.0.1:${port}`,
    AUTH_SECRET: "moneytrack-isolated-tests-only-secret-2026-do-not-use-in-production",
    AUTH_TRUST_HOST: "true",
    RESEND_API_KEY: "",
    EMAIL_FROM: "",
    AUTH_GOOGLE_ID: "",
    AUTH_GOOGLE_SECRET: "",
    PUBLIC_GOOGLE_SIGNUP: "false",
    PERSONAL_EMAIL: "",
    BLOB_READ_WRITE_TOKEN: "",
    CRON_SECRET: "",
    NEXT_TELEMETRY_DISABLED: "1",
  };
}
