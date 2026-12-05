import { spawnSync } from "node:child_process";
if (!process.env.npm_execpath)
  throw new Error("Run through npm run security:audit or npm run build:vercel");
const result = spawnSync(
  process.execPath,
  [process.env.npm_execpath, "audit", "--omit=dev", "--audit-level=high"],
  { stdio: "inherit", env: process.env },
);
if (result.error) throw result.error;
process.exit(result.status || 0);
