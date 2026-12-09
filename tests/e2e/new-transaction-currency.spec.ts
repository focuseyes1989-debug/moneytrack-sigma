import { currencyOptionLabel } from "@/lib/currency-display";
import { test, expect } from "@playwright/test";
import { signUpAndSignIn } from "./helpers";

test("new transaction prepares missing currency accounts and reuses them", async ({ page }) => {
  test.setTimeout(180000);
  await signUpAndSignIn(page);
  const origin = new URL(page.url()).origin;
  for (const currency of ["THB", "USD"]) {
    for (const [kind, amount] of [
      ["INCOME", "100"],
      ["EXPENSE", "25"],
    ]) {
      await page.goto(`/transactions/new?type=${kind}`);
      await expect(page.locator('input[name="requestKey"]')).not.toHaveValue("");
      await page.getByLabel("Currency", { exact: true }).selectOption(currency);
      const account = page.getByLabel("Account", { exact: true });
      await expect(account).toBeEnabled();
      await expect(account.locator("option:checked")).toHaveText(
        `${currency} Cash · ${currencyOptionLabel(currency)}`,
      );
      await expect(page.getByRole("button", { name: "Save", exact: true })).toBeEnabled();
      const category = page.getByLabel("Category", { exact: true });
      await category.selectOption(
        (await category
          .getByRole("option", {
            name: kind === "INCOME" ? /Salary/ : /Food/,
          })
          .getAttribute("value"))!,
      );
      await page.getByLabel("Amount", { exact: true }).fill(amount);
      await page.getByLabel("Note", { exact: true }).fill(`Auto ${currency} ${kind}`);
      await page.getByRole("button", { name: "Save", exact: true }).click();
      await expect(page).toHaveURL(/\/transactions\/[^/?]+\?saved=1$/);
      await expect(
        page.getByRole("heading", { name: "Transaction details", exact: true }),
      ).toBeVisible();
    }
  }
  const accounts = await (await page.request.get(`${origin}/api/settings/accounts`)).json();
  expect(accounts).toHaveLength(3);
  for (const currency of ["THB", "USD"]) {
    const matching = accounts.filter((a: { currency: string }) => a.currency === currency);
    expect(matching).toHaveLength(1);
    expect(matching[0].balance).toBe("75.00");
  }
});
