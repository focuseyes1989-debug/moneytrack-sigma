import { test, expect } from "@playwright/test";
import { signUpAndSignIn } from "./helpers";

test("account type icons appear and accounts edit in a dialog without changing balances", async ({
  page,
}, info) => {
  await signUpAndSignIn(page);
  const origin = new URL(page.url()).origin;
  for (const type of ["BANK", "CARD", "WALLET"]) {
    const response = await page.request.post("/api/settings/accounts", {
      headers: { origin },
      data: { name: `${type} account`, type, currency: "MMK", openingBalance: "100" },
    });
    expect(response.status()).toBe(201);
  }
  await page.goto("/settings/accounts");
  for (const type of ["CASH", "BANK", "CARD", "WALLET"])
    await expect(page.locator(`article [data-account-type="${type}"]`)).toHaveCount(1);
  await page.getByRole("button", { name: "Add account", exact: true }).click();
  const newDialog = page.getByRole("dialog", { name: "New account", exact: true });
  await expect(newDialog.getByLabel("Opening balance", { exact: true })).toBeVisible();
  const currencyBox = await newDialog
    .getByRole("combobox", { name: "Currency", exact: true })
    .boundingBox();
  const openingBox = await newDialog.getByLabel("Opening balance", { exact: true }).boundingBox();
  if (page.viewportSize()!.width >= 640)
    expect(Math.abs(currencyBox!.y - openingBox!.y)).toBeLessThan(2);
  expect(await newDialog.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
  await newDialog.screenshot({ path: info.outputPath("new-account-dialog.png") });
  await newDialog.getByRole("button", { name: "Cancel", exact: true }).click();
  const bank = page
    .getByRole("article")
    .filter({ has: page.getByRole("heading", { name: "BANK account", exact: true }) });
  await bank.getByRole("button", { name: "Edit", exact: true }).click();
  let dialog = page.getByRole("dialog", { name: "Edit account", exact: true });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("combobox", { name: "Currency", exact: true })).toBeDisabled();
  await dialog.getByLabel("Name", { exact: true }).fill("Updated bank");
  await dialog.getByLabel("Type", { exact: true }).click();
  const picker = page.getByRole("dialog", { name: "Type", exact: true });
  await picker.getByRole("option", { name: /Wallet/ }).click();
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('[data-account-type="WALLET"]')).toHaveCount(1);
  await dialog.screenshot({ path: info.outputPath("edit-account-dialog.png") });
  await dialog.getByRole("button", { name: "Save", exact: true }).click();
  await expect(dialog).toBeHidden();
  const updated = page
    .getByRole("article")
    .filter({ has: page.getByRole("heading", { name: "Updated bank", exact: true }) });
  await expect(updated).toBeVisible();
  await expect(updated.locator('[data-account-type="WALLET"]')).toHaveCount(1);
  const accounts = await (await page.request.get("/api/settings/accounts")).json();
  expect(accounts.find((row: { name: string }) => row.name === "Updated bank").balance).toBe(
    "100.00",
  );
  await updated.getByRole("button", { name: "Edit", exact: true }).click();
  dialog = page.getByRole("dialog", { name: "Edit account", exact: true });
  await dialog.getByLabel("Name", { exact: true }).fill("Do not save");
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(updated).toBeVisible();
  await page.goto("/dashboard");
  const hero = page.getByRole("region", { name: "All accounts", exact: true });
  await expect(
    hero
      .getByRole("listitem", { name: "Updated bank", exact: true })
      .locator('[data-account-type="WALLET"]'),
  ).toHaveCount(1);
  await expect(
    hero
      .getByRole("listitem", { name: "CARD account", exact: true })
      .locator('[data-account-type="CARD"]'),
  ).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
