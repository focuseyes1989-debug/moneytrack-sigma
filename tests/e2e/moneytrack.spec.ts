import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { signUpAndSignIn, addEntry } from "./helpers";
test("sign up and verify email → add income → add expense → dashboard totals", async ({ page }) => {
  await signUpAndSignIn(page);
  await addEntry(page, "INCOME", "1000.10", "E2E salary");
  await addEntry(page, "EXPENSE", "250.05", "E2E lunch");
  await page.goto("/dashboard");
  const card = (name: string) =>
    page
      .getByRole("region", { name: "Summary", exact: true })
      .locator("article")
      .filter({ has: page.getByRole("heading", { name, exact: true }) });
  await expect(card("This month · Income")).toContainText("1,000.10");
  await expect(card("This month · Expense")).toContainText("250.05");
  await expect(card("This month · Balance")).toContainText("750.05");
});
test("create a category budget → exceed it → see dashboard warning", async ({ page }) => {
  await signUpAndSignIn(page);
  await page.goto("/budgets");
  await page.getByRole("button", { name: "New budget", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Budget for", { exact: true }).selectOption({ label: "Food" });
  await dialog.getByLabel("Base budget", { exact: true }).fill("100");
  await dialog.getByLabel("Renew every period", { exact: true }).uncheck();
  await dialog.getByRole("button", { name: "Save budget", exact: true }).click();
  await expect(dialog).not.toBeVisible();
  await addEntry(page, "EXPENSE", "150", "E2E budget exceeded");
  await page.goto("/dashboard");
  const warning = page.getByRole("status").filter({
    has: page.getByRole("heading", { name: "Your budgets need attention", exact: true }),
  });
  await expect(warning).toBeVisible();
  await expect(warning).toContainText("Food");
  await expect(warning).toContainText("150.00%");
});
test("export selected transactions as a UTF-8 CSV download", async ({ page }) => {
  await signUpAndSignIn(page);
  await addEntry(page, "EXPENSE", "120.50", "E2E CSV lunch");
  await page.getByRole("checkbox", { name: "Select this page", exact: true }).check();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export CSV", exact: true }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("moneytrack-transactions.csv");
  const path = await download.path();
  expect(path).not.toBeNull();
  const csv = await readFile(path!, "utf8");
  expect(csv.startsWith("\ufeff")).toBe(true);
  expect(csv).toContain("E2E CSV lunch");
  expect(csv).toContain("120.50");
  expect(csv).toContain("MMK");
});
