import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";
import { testEnvironment } from "./scripts/test-env";
const env = testEnvironment();
Object.assign(process.env, env);
export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL(".", import.meta.url)),
      "server-only": fileURLToPath(new URL("./tests/support/server-only.ts", import.meta.url)),
    },
  },
  test: {
    name: "postgres-integration",
    environment: "node",
    include: ["tests/integration/**/*.test.ts"],
    fileParallelism: false,
    maxWorkers: 1,
    globalSetup: ["./tests/integration/global-setup.ts"],
    testTimeout: 30000,
    hookTimeout: 60000,
    env: {
      DATABASE_URL: env.DATABASE_URL!,
      DIRECT_URL: env.DIRECT_URL!,
      TEST_DATABASE_URL: env.TEST_DATABASE_URL!,
      MONEYTRACK_TEST_PROCESS: "1",
      APP_URL: env.APP_URL!,
      AUTH_SECRET: env.AUTH_SECRET!,
      RESEND_API_KEY: "",
      EMAIL_FROM: "",
      BLOB_READ_WRITE_TOKEN: "",
    },
    coverage: {
      provider: "v8",
      reportsDirectory: "coverage/integration",
      reporter: ["text", "json-summary", "lcov", "html"],
      include: ["app/api/transactions/route.ts", "app/api/budgets/route.ts"],
      thresholds: { lines: 70, statements: 70, functions: 70, branches: 70 },
    },
  },
});
