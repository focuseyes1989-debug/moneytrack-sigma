import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";
export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL(".", import.meta.url)),
      "server-only": fileURLToPath(new URL("./tests/support/server-only.ts", import.meta.url)),
    },
  },
  test: {
    name: "unit",
    environment: "node",
    include: ["tests/*.test.ts", "tests/unit/**/*.test.ts"],
    maxWorkers: 2,
    env: {
      DATABASE_URL: "postgresql://unit:unit@127.0.0.1:1/moneytrack_unit_test",
      DIRECT_URL: "postgresql://unit:unit@127.0.0.1:1/moneytrack_unit_test",
      APP_URL: "http://localhost:3000",
      AUTH_URL: "http://localhost:3000",
      RESEND_API_KEY: "",
      EMAIL_FROM: "",
      BLOB_READ_WRITE_TOKEN: "",
      AUTH_GOOGLE_ID: "",
      AUTH_GOOGLE_SECRET: "",
    },
    coverage: {
      provider: "v8",
      reportsDirectory: "coverage/unit",
      reporter: ["text", "json-summary", "lcov", "html"],
      // Gate complete pure/domain modules and all input schemas; do not imply app-wide coverage.
      include: [
        "lib/utils.ts",
        "lib/ui.ts",
        "lib/auth/origin.ts",
        "lib/dashboard/math.ts",
        "lib/budget.ts",
        "lib/**/validation.ts",
        "lib/dashboard/entry-validation.ts",
        "lib/transactions/pure.ts",
        "lib/recurring/schedule.ts",
      ],
      thresholds: { lines: 70, statements: 70, functions: 70, branches: 70 },
    },
  },
});
