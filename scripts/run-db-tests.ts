import { spawn } from "node:child_process";
import { testEnvironment } from "./test-env";
const layer = process.argv[2];
if (layer !== "integration" && layer !== "e2e") throw new Error("Choose integration or e2e.");
const env = testEnvironment();
const args =
  layer === "integration"
    ? [
        "node_modules/vitest/vitest.mjs",
        "run",
        "--config",
        "vitest.integration.config.ts",
        ...process.argv.slice(3),
      ]
    : ["node_modules/playwright/cli.js", "test", ...process.argv.slice(3)];
const child = spawn(process.execPath, args, { env, stdio: "inherit" });
child.on("exit", (code) => {
  process.exitCode = code ?? 1;
});
child.on("error", () => {
  console.error("Could not start test runner.");
  process.exitCode = 1;
});
for (const signal of ["SIGINT", "SIGTERM"] as const) process.on(signal, () => child.kill(signal));
