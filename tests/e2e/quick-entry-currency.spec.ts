import { currencyFlag, currencyOptionLabel } from "@/lib/currency-display";
import { test, expect } from "@playwright/test";
import { signUpAndSignIn } from "./helpers";

test("quick entry selects MMK, THB or USD and saves into the matching account", async ({
  page,
}, info) => {
  test.setTimeout(240000);
  await signUpAndSignIn(page);
  const openEntry = async (label: string) => {
    await page
      .getByRole("button", { name: "Add transaction", exact: true })
      .filter({ visible: true })
      .click();
    await page.getByRole("dialog").getByRole("button", { name: label, exact: true }).click();
    await expect(
      page.getByRole("dialog").getByRole("heading", { name: label, exact: true }),
    ).toBeVisible();
    return page.getByRole("dialog");
  };
  const origin = new URL(page.url()).origin;
  const initial = await (await page.request.get(`${origin}/api/settings/accounts`)).json();
  expect(initial.map((a: { currency: string }) => a.currency)).toEqual(["MMK"]);
  let dialog;
  for (const [currency, label, amount] of [
    ["MMK", "Add income", "100"],
    ["MMK", "Add expense", "20"],
    ["THB", "Add income", "200"],
    ["THB", "Add expense", "50"],
    ["USD", "Add income", "30.50"],
    ["USD", "Add expense", "10.25"],
  ]) {
    await page.goto("/dashboard");
    dialog = await openEntry(label);
    const currencyPicker = dialog.getByRole("combobox", { name: "Currency", exact: true });
    await expect(currencyPicker.locator("option")).toHaveText(
      ["MMK", "THB", "USD"].map(currencyOptionLabel),
    );
    await currencyPicker.selectOption(currency);
    const account = dialog.getByRole("combobox", { name: "Account", exact: true });
    await expect(account.locator("option")).toHaveText([
      `${currency === "MMK" ? "Main Account" : `${currency} Cash`} · ${currencyOptionLabel(currency)}`,
    ]);
    await expect(account.locator("option")).toHaveCount(1);
    await expect(account.locator("option")).toContainText(currencyFlag(currency));
    const category = dialog.getByRole("combobox", { name: "Category", exact: true });
    const option = category.getByRole("option", {
      name: new RegExp(label === "Add income" ? "Salary" : "Food"),
    });
    await category.selectOption((await option.getAttribute("value"))!);
    await expect(dialog.getByText(`(${currencyFlag(currency)})`, { exact: true })).toBeVisible();
    await dialog.locator('input[name="amount"]').fill(amount);
    await dialog.getByRole("textbox", { name: /^Note/ }).fill(`Quick ${currency} ${label}`);
    if (currency === "USD" && label === "Add income")
      await dialog.screenshot({ path: info.outputPath("quick-currency-picker.png") });
    await dialog.getByRole("button", { name: "Save entry", exact: true }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByRole("status").filter({ hasText: "Entry saved." })).toBeVisible();
    if (currency === "MMK" && label === "Add income")
      await page.screenshot({ path: info.outputPath("entry-saved-notification.png") });
  }
  const accounts = await (await page.request.get(`${origin}/api/settings/accounts`)).json();
  expect(accounts).toHaveLength(3);
  for (const code of ["MMK", "THB", "USD"])
    expect(accounts.filter((a: { currency: string }) => a.currency === code)).toHaveLength(1);
  expect(accounts.find((row: { currency: string }) => row.currency === "MMK").balance).toBe(
    "80.00",
  );
  expect(accounts.find((row: { currency: string }) => row.currency === "THB").balance).toBe(
    "150.00",
  );
  expect(accounts.find((row: { currency: string }) => row.currency === "USD").balance).toBe(
    "20.25",
  );
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    .toBe(true);
});
