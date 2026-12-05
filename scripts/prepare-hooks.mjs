import { existsSync } from "node:fs";
if (
  process.env.CI ||
  process.env.NODE_ENV === "production" ||
  process.env.HUSKY === "0" ||
  !existsSync(".git")
) {
  console.log("Husky skipped: CI/production, disabled, or no Git checkout.");
} else {
  const { default: husky } = await import("husky");
  const result = husky();
  if (result) {
    console.error(result);
    process.exitCode = 1;
  }
}
