import { randomBytes } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

// This is an ignored local draft, never an active Next.js dotenv file. Do not
// print values or rotate existing keys when resuming an interrupted deployment.
const folder = resolve(".deployment");
const file = resolve(folder, "production-env.json");
let values = {};
try {
  values = JSON.parse(await readFile(file, "utf8"));
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}
const defaults = {
  DATABASE_URL: "",
  DIRECT_URL: "",
  APP_URL: "",
  AUTH_URL: "",
  AUTH_TRUST_HOST: "true",
  RESEND_API_KEY: "",
  EMAIL_FROM: "",
  BLOB_READ_WRITE_TOKEN: "",
  NEXT_PUBLIC_VERCEL_ANALYTICS: "false",
};
values = { ...defaults, ...values };
for (const key of ["AUTH_SECRET", "CRON_SECRET", "TOTP_ENCRYPTION_KEY"]) {
  if (!values[key]) values[key] = randomBytes(32).toString("base64");
}
const originIndex = process.argv.indexOf("--origin");
if (originIndex !== -1) {
  const url = new URL(process.argv[originIndex + 1]);
  if (
    url.protocol !== "https:" ||
    url.pathname !== "/" ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  )
    throw new Error("Use a canonical HTTPS origin without a path");
  values.APP_URL = url.origin;
  values.AUTH_URL = url.origin;
}
await mkdir(folder, { recursive: true });
await writeFile(file, `${JSON.stringify(values, null, 2)}\n`, { mode: 0o600 });
console.log("Prepared private environment draft; existing secrets were preserved.");
for (const [key, value] of Object.entries(values)) {
  console.log(`${key}: ${value ? "configured" : "pending"}`);
}
