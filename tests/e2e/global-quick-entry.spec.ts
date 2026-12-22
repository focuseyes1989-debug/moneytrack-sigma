import { test, expect } from "@playwright/test";
import { signUpAndSignIn } from "./helpers";

test("quick entry saves income, expense and transfers from transaction and report pages", async ({
  page,
}) => {
  test.setTimeout(240000);
  await signUpAndSignIn(page);
  const origin = new URL(page.url()).origin;
  const accounts = await (await page.request.get(`${origin}/api/settings/accounts`)).json();
  const main = accounts[0].id;
  const second = await page.request.post(`${origin}/api/settings/accounts`, {
    headers: { origin },
    data: { name: "Second cash", type: "CASH", currency: "MMK", openingBalance: "0" },
  });
  expect(second.status()).toBe(201);
  const target = (await second.json()).id;
  for (const route of ["/transactions", "/reports"]) {
    await page.goto(route);
    const add = page
      .getByRole("button", { name: "Add transaction", exact: true })
      .filter({ visible: true });
    await expect(add).toHaveCount(1);
    await expect(add).toBeEnabled();
    for (const label of ["Add income", "Add expense", "Transfer"]) {
      await add.click();
      await page.getByRole("dialog").getByRole("button", { name: label, exact: true }).click();
      const dialog = page.getByRole("dialog");
      await expect(dialog.getByRole("heading", { name: label, exact: true })).toBeVisible();
      if (label === "Transfer") {
        await dialog.getByLabel("From account", { exact: true }).selectOption(main);
        await dialog.getByLabel("To account", { exact: true }).selectOption(target);
      } else {
        await dialog.getByLabel("Account", { exact: true }).selectOption(main);
        const category = dialog.getByLabel("Category", { exact: true });
        await category.selectOption(
          (await category
            .getByRole("option", {
              name: label === "Add income" ? /Salary/ : /Food/,
            })
            .getAttribute("value"))!,
        );
      }
      await dialog.locator('input[name="amount"]').fill(label === "Add income" ? "100" : "10");
      await dialog.locator('textarea[name="note"]').fill(`${route} ${label}`);
      await dialog.getByRole("button", { name: "Save entry", exact: true }).click();
      await expect(dialog).toHaveCount(0);
      await expect(page).toHaveURL(new RegExp(`${route}$`));
      await expect(page.getByRole("status").filter({ hasText: "Entry saved." })).toBeVisible();
    }
  }
  const balances = await (await page.request.get(`${origin}/api/settings/accounts`)).json();
  expect(Number(balances.find((a: { id: string }) => a.id === main).balance)).toBe(160);
  expect(Number(balances.find((a: { id: string }) => a.id === target).balance)).toBe(20);
  await page.goto("/transactions");
  for (const route of ["/transactions", "/reports"]) {
    await expect(
      page.getByText(`${route} Add income`, { exact: true }).filter({ visible: true }).first(),
    ).toBeVisible();
    await expect(
      page.getByText(`${route} Add expense`, { exact: true }).filter({ visible: true }).first(),
    ).toBeVisible();
  }
});
