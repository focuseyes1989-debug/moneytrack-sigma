import { test, expect } from "@playwright/test";
import { signUpAndSignIn } from "./helpers";
test("debts record partial payments and collections, reverse safely and preserve account balances", async ({
  page,
}, info) => {
  test.setTimeout(180000);
  await signUpAndSignIn(page);
  const origin = new URL(page.url()).origin;
  const result = await page.request.post("/api/settings/accounts", {
    headers: { origin },
    data: { name: "Debt cash", type: "CASH", currency: "MMK", openingBalance: "1000" },
  });
  expect(result.status()).toBe(201);
  const accounts = await (await page.request.get("/api/settings/accounts")).json();
  const account = accounts.find((a: { name: string }) => a.name === "Debt cash");
  await page.goto("/debts");
  await expect(page.getByRole("heading", { name: "Debts", exact: true })).toBeVisible();
  for (const type of ["PAYABLE", "RECEIVABLE"]) {
    await page.getByRole("button", { name: "New debt", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "New debt", exact: true });
    await dialog.getByRole("combobox", { name: "Debt type", exact: true }).selectOption(type);
    await dialog
      .getByLabel("Person / business", { exact: true })
      .fill(type === "PAYABLE" ? "Payable person" : "Receivable person");
    await dialog.getByLabel("Original amount", { exact: true }).fill("100");
    await dialog.getByRole("button", { name: "Save debt", exact: true }).click();
    await expect(dialog).toBeHidden();
    const card = page.getByRole("article", {
      name: type === "PAYABLE" ? "Payable person" : "Receivable person",
      exact: true,
    });
    await expect(card).toBeVisible();
    await card
      .getByRole("button", {
        name: type === "PAYABLE" ? "Record payment" : "Record collection",
        exact: true,
      })
      .click();
    const payment = page.getByRole("dialog");
    await payment.getByRole("combobox", { name: "Account", exact: true }).selectOption(account.id);
    await payment.getByLabel("Amount", { exact: true }).fill(type === "PAYABLE" ? "40" : "25");
    await payment.getByRole("button", { name: "Save payment", exact: true }).click();
    await expect(payment).toBeHidden();
    await expect(card).toContainText(type === "PAYABLE" ? /🇲🇲\s+60/ : /🇲🇲\s+75/);
    await card.locator("summary").click();
    await expect(card).toContainText("Debt cash");
  }
  const balance = async () =>
    (await (await page.request.get("/api/settings/accounts")).json()).find(
      (a: { id: string }) => a.id === account.id,
    ).balance;
  expect(await balance()).toBe("985.00");
  await page.screenshot({ path: info.outputPath("debts-phone-desktop.png") });
  await page.reload();
  const payable = page.getByRole("article", { name: "Payable person", exact: true });
  await expect(payable).toContainText(/🇲🇲\s+60/);
  await payable.locator("summary").click();
  await payable.getByRole("button", { name: "Reverse", exact: true }).click();
  const confirm = page.getByRole("dialog", { name: "Reverse payment?", exact: true });
  await confirm.getByRole("button", { name: "Confirm", exact: true }).click();
  await expect(confirm).toBeHidden();
  await expect(payable).toContainText(/🇲🇲\s+100/);
  expect(await balance()).toBe("1025.00");
  await payable.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Confirm", exact: true }).click();
  await expect(payable).toHaveCount(0);
  const json = await (await page.request.get("/api/debts")).json();
  expect(json).toHaveLength(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
