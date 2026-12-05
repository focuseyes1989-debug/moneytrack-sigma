import { spawn } from "node:child_process";
import { testEnvironment } from "./test-env";
import { prepareTestDatabase } from "./test-db";
import { startTestMail, testMailKey } from "./test-mail";
async function main() {
  const env = testEnvironment();
  await prepareTestDatabase();
  const port = Number(new URL(env.APP_URL!).port),
    mailPort = port + 1;
  if (mailPort > 65535) throw new Error("E2E_PORT must leave room for its local mailbox.");
  const closeMail = await startTestMail(mailPort);
  const child = spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "dev",
      "--webpack",
      "--hostname",
      "127.0.0.1",
      "--port",
      String(port),
    ],
    {
      env: {
        ...env,
        NODE_ENV: "development",
        MONEYTRACK_E2E: "1",
        RESEND_API_KEY: testMailKey,
        RESEND_BASE_URL: `http://127.0.0.1:${mailPort}`,
        EMAIL_FROM: "MoneyTrack Tests <noreply@example.test>",
      },
      stdio: "inherit",
    },
  );
  child.on("exit", (code) => {
    closeMail();
    process.exitCode = code ?? 1;
  });
  child.on("error", () => {
    closeMail();
    process.exitCode = 1;
  });
  for (const signal of ["SIGINT", "SIGTERM"] as const)
    process.on(signal, () => {
      closeMail();
      child.kill(signal);
    });
}
main().catch((error) => {
  console.error(error instanceof Error ? error.message : "E2E server failed.");
  process.exitCode = 1;
});
