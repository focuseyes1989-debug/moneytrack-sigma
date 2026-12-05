import { PrismaClient } from "@prisma/client";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { testEnvironment, assertTestDatabaseUrl } from "./test-env";
const marker = "moneytrack-test-db-v1";
async function checkedClient() {
  const env = testEnvironment();
  const url = assertTestDatabaseUrl(env.TEST_DATABASE_URL);
  const client = new PrismaClient({ datasourceUrl: url });
  const rows = await client.$queryRaw<Array<{ name: string }>>`SELECT current_database() AS name`;
  if (rows[0]?.name !== decodeURIComponent(new URL(url).pathname.slice(1))) {
    await client.$disconnect();
    throw new Error("Connected database does not match the test database name.");
  }
  return { client, env };
}
async function requireMarker(client: PrismaClient) {
  const rows = await client.$queryRaw<
    Array<{ app: string }>
  >`SELECT app FROM "MoneyTrackTestGuard" WHERE id=1`;
  if (rows[0]?.app !== marker) throw new Error("Invalid test database marker.");
}
export async function prepareTestDatabase() {
  const { client, env } = await checkedClient();
  try {
    const exists = await client.$queryRaw<
      Array<{ present: boolean }>
    >`SELECT to_regclass('public."MoneyTrackTestGuard"') IS NOT NULL AS present`;
    if (exists[0]?.present) await requireMarker(client);
    else {
      const tables = await client.$queryRaw<
        Array<{ tablename: string }>
      >`SELECT tablename FROM pg_tables WHERE schemaname='public'`;
      if (tables.length)
        throw new Error(
          "Refusing to adopt a nonempty, unmarked database. Use a new disposable test database.",
        );
    }
    const result = spawnSync(
      process.execPath,
      ["node_modules/prisma/build/index.js", "migrate", "deploy"],
      { env, stdio: "inherit", cwd: process.cwd() },
    );
    if (result.status !== 0) throw new Error("Test database migrations failed.");
    await client.$executeRaw`CREATE TABLE IF NOT EXISTS "MoneyTrackTestGuard" (id INTEGER PRIMARY KEY CHECK (id=1), app TEXT NOT NULL)`;
    await client.$executeRaw`INSERT INTO "MoneyTrackTestGuard" (id,app) VALUES (1,${marker}) ON CONFLICT (id) DO NOTHING`;
    await requireMarker(client);
  } finally {
    await client.$disconnect();
  }
}
export async function resetTestDatabase() {
  const { client } = await checkedClient();
  try {
    await requireMarker(client);
    await client.$executeRaw`TRUNCATE TABLE "User", "AuthRateLimit", "BudgetCronState", "BlobDeletion" CASCADE`;
  } finally {
    await client.$disconnect();
  }
}
if (process.argv[1] && resolve(process.argv[1]) === resolve("scripts/test-db.ts")) {
  const command = process.argv[2];
  if (command !== "prepare") throw new Error("Only the guarded prepare command is exposed.");
  prepareTestDatabase().catch((error) => {
    console.error(error instanceof Error ? error.message : "Test database preparation failed.");
    process.exitCode = 1;
  });
}
