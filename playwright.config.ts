import { defineConfig, devices } from "@playwright/test";
import { testEnvironment } from "./scripts/test-env";
const env = testEnvironment();
Object.assign(process.env, env);
export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  timeout: 120000,
  expect: { timeout: 15000 },
  globalSetup: "./tests/e2e/global-setup.ts",
  reporter: [["list"], ["html", { open: "never" }]],
  outputDir: "test-results",
  use: {
    actionTimeout: 20000,
    navigationTimeout: 60000,
    baseURL: env.APP_URL,
    locale: "en-US",
    timezoneId: "Asia/Yangon",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile-chromium", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    command: "node node_modules/tsx/dist/cli.mjs scripts/e2e-server.ts",
    url: `${env.APP_URL}/login`,
    reuseExistingServer: false,
    timeout: 180000,
    env: {
      ...Object.fromEntries(
        Object.entries(env).filter((pair): pair is [string, string] => pair[1] !== undefined),
      ),
    },
  },
});
