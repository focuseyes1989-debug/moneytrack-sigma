import { spawnSync } from "node:child_process";
// Launch the installed CLIs with the current Node executable. This also works in
// Git for Windows shells whose Node runtime does not expose an npm shell launcher.
const checks = [
  ["lint", ["node_modules/eslint/bin/eslint.js", ".", "--max-warnings=0"]],
  ["format", ["node_modules/prettier/bin/prettier.cjs", "--check", "."]],
  ["unit coverage", ["node_modules/vitest/vitest.mjs", "run", "--coverage"]],
];
for (const [label, args] of checks) {
  console.log(`MoneyTrack pre-commit: ${label}`);
  const result = spawnSync(process.execPath, args, { stdio: "inherit" });
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}
