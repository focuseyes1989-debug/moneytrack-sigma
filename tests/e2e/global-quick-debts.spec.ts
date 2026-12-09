import { test, expect } from "@playwright/test";
import { signUpAndSignIn } from "./helpers";
test("global plus adds payable and receivable debts from every main page and hides empty summaries", async ({
  page,
}) => {
  test.setTimeout(240000);
  await signUpAndSignIn(page);
  const origin = new URL(page.url()).origin;
  await expect(page.getByRole("region", { name: "Outstanding debts", exact: true })).toHaveCount(0);
  const paths = [
    "/dashboard",
    "/transactions",
    "/categories",
    "/budgets",
    "/reports",
    "/debts",
    "/settings",
  ];
  for (const [index, path] of paths.entries()) {
    await page.goto(path);
    await page
      .getByRole("button", { name: "Add transaction", exact: true })
      .filter({ visible: true })
      .click();
    const chooser = page.getByRole("dialog");
    await expect(chooser.getByRole("button", { name: "To pay", exact: true })).toBeVisible();
    await expect(chooser.getByRole("button", { name: "To receive", exact: true })).toBeVisible();
    const payable = index % 2 === 0;
    await chooser
      .getByRole("button", { name: payable ? "To pay" : "To receive", exact: true })
      .click();
    const dialog = page.getByRole("dialog", {
      name: payable ? "New payable debt" : "New receivable debt",
      exact: true,
    });
    await expect(dialog.getByRole("combobox", { name: "Debt type", exact: true })).toHaveValue(
      payable ? "PAYABLE" : "RECEIVABLE",
    );
    await dialog.getByLabel("Person / business", { exact: true }).fill(`Global debt ${index}`);
    await dialog.getByLabel("Original amount", { exact: true }).fill("10");
    await dialog.getByRole("button", { name: "Save debt", exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(page).toHaveURL(new RegExp(`${path}(?:\\?|$)`));
    await expect
      .poll(async () => (await (await page.request.get("/api/debts")).json()).length)
      .toBe(index + 1);
  }
  const accounts = await (await page.request.get("/api/settings/accounts")).json();
  expect(accounts[0].balance).toBe("0.00");
  await page.goto("/dashboard");
  const summary = page.getByRole("region", { name: "Outstanding debts", exact: true });
  await expect(summary.getByRole("link")).toHaveCount(2);
  const debts = await (await page.request.get("/api/debts")).json();
  const settle = async (type: string) => {
    for (const debt of debts.filter((d: { type: string }) => d.type === type)) {
      const result = await page.request.post(`/api/debts/${debt.id}/payments`, {
        headers: { origin },
        data: {
          accountId: accounts[0].id,
          amount: "10",
          date: debt.date,
          requestKey: crypto.randomUUID(),
        },
      });
      expect(result.status()).toBe(201);
    }
  };
  await settle("PAYABLE");
  await page.goto("/dashboard");
  await expect(summary.getByRole("link", { name: "To pay · View debts", exact: true })).toHaveCount(
    0,
  );
  await expect(
    summary.getByRole("link", { name: "To receive · View debts", exact: true }),
  ).toBeVisible();
  await page.goto("/debts");
  await expect(page.getByRole("region", { name: "To pay", exact: true })).toHaveCount(0);
  await expect(page.getByRole("region", { name: "To receive", exact: true })).toBeVisible();
  await settle("RECEIVABLE");
  await page.goto("/dashboard");
  await expect(summary).toHaveCount(0);
  await page.goto("/debts");
  await expect(page.getByRole("region", { name: "To pay", exact: true })).toHaveCount(0);
  await expect(page.getByRole("region", { name: "To receive", exact: true })).toHaveCount(0);
});
