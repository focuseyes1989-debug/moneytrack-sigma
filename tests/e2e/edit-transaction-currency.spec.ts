import { currencyOptionLabel } from "@/lib/currency-display";
import { test, expect } from "@playwright/test";
import { signUpAndSignIn, addEntry } from "./helpers";

test("editing currency creates missing accounts and reverses the old balance", async ({ page }) => {
  test.setTimeout(180000);
  await signUpAndSignIn(page);
  await addEntry(page, "INCOME", "100", "Edit currency test");
  const origin = new URL(page.url()).origin;
  const id = (await page
    .locator('a[href^="/transactions/"]')
    .filter({ hasText: "Salary" })
    .first()
    .getAttribute("href"))!
    .split("/")
    .at(-1)!;
  const check = async (expected: Record<string, string>) => {
    const rows = await (await page.request.get(`${origin}/api/settings/accounts`)).json();
    expect(rows).toHaveLength(Object.keys(expected).length);
    for (const [currency, balance] of Object.entries(expected)) {
      const matching = rows.filter((a: { currency: string }) => a.currency === currency);
      expect(matching).toHaveLength(1);
      expect(matching[0].balance).toBe(balance);
    }
  };
  await check({ MMK: "100.00" });
  for (const [currency, expected] of [
    ["THB", { MMK: "0.00", THB: "100.00" }],
    ["USD", { MMK: "0.00", THB: "0.00", USD: "100.00" }],
    ["THB", { MMK: "0.00", THB: "100.00", USD: "0.00" }],
  ] as const) {
    await page.goto(`/transactions/${id}`);
    await page.getByLabel("Currency", { exact: true }).selectOption(currency);
    const account = page.getByLabel("Account", { exact: true });
    await expect(account.locator("option:checked")).toHaveText(
      `${currency} Cash · ${currencyOptionLabel(currency)}`,
    );
    await expect(page.getByRole("button", { name: "Save", exact: true })).toBeEnabled();
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/transactions/${id}\\?saved=1$`));
    await expect(page.getByRole("status").filter({ hasText: "Saved successfully." })).toBeVisible();
    await check(expected);
  }
  // Expense edits reverse the old expense before applying it in the new currency.
  await addEntry(page, "EXPENSE", "25", "Expense currency test");
  const expenseId = (await page
    .locator('a[href^="/transactions/"]')
    .filter({ hasText: "Food" })
    .first()
    .getAttribute("href"))!
    .split("/")
    .at(-1)!;
  await page.goto(`/transactions/${expenseId}`);
  await page.getByLabel("Currency", { exact: true }).selectOption("USD");
  await expect(page.getByLabel("Account", { exact: true }).locator("option:checked")).toHaveText(
    "USD Cash · USD",
  );
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/transactions/${expenseId}\\?saved=1$`));
  await expect(page.getByRole("status").filter({ hasText: "Saved successfully." })).toBeVisible();
  await check({ MMK: "0.00", THB: "100.00", USD: "-25.00" });
});
