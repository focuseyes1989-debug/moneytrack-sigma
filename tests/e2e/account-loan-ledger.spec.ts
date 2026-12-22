import { test, expect } from "@playwright/test";
import { signUpAndSignIn } from "./helpers";
import { formatInTimeZone } from "date-fns-tz";

test("Transactions show internal loan cash flows with filters and zero loan totals, and link to settled loan history", async ({
  page,
}, info) => {
  test.setTimeout(240000);
  await signUpAndSignIn(page);
  const origin = new URL(page.url()).origin;
  const post = async (path: string, data: unknown) => {
    const r = await page.request.post(path, { headers: { origin }, data });
    expect(r.status()).toBe(201);
    return r.json();
  };
  const a = (await (await page.request.get("/api/settings/accounts")).json())[0];
  const b = await post("/api/settings/accounts", {
    name: "Loan B",
    type: "BANK",
    currency: "MMK",
    openingBalance: "0",
  });
  const categories = (await (await page.request.get("/api/categories")).json()).categories;
  const date = formatInTimeZone(new Date(), "Asia/Yangon", "yyyy-MM-dd");
  for (const [kind, amount] of [
    ["INCOME", "100"],
    ["EXPENSE", "20"],
  ])
    await post("/api/transactions", {
      kind,
      amount,
      currency: "MMK",
      accountId: a.id,
      categoryId: categories.find((r: { type: string }) => r.type === kind).id,
      date,
      requestKey: crypto.randomUUID(),
    });
  const loan = await post("/api/account-loans", {
    lenderAccountId: a.id,
    borrowerAccountId: b.id,
    amount: "10",
    date,
    note: "Opening ledger loan",
    requestKey: crypto.randomUUID(),
  });
  const payment = await post(`/api/account-loans/${loan.id}/payments`, {
    amount: "10",
    date,
    note: "Loan fully repaid",
    requestKey: crypto.randomUUID(),
  });
  await page.goto("/transactions");
  const totals = page.getByRole("region", { name: "Filtered totals", exact: true });
  await expect(totals).toContainText(/🇲🇲\s+100/);
  await expect(totals).toContainText(/🇲🇲\s+20/);
  await expect(totals).toContainText(/🇲🇲\s+80/);
  const links = page
    .locator(`main a[href*="view=accounts"][href*="loan-${loan.id}"]`)
    .filter({ visible: true });
  await expect(links).toHaveCount(4);
  await expect(links.first()).toContainText(/Account loan/);
  const selectors = page
    .locator('input[type="checkbox"][title="Manage this entry in Account loans"]')
    .filter({ visible: true });
  await expect(selectors).toHaveCount(4);
  for (const checkbox of await selectors.all()) await expect(checkbox).toBeDisabled();
  const filters = page.locator("summary").filter({ hasText: /^Filters/ });
  if (
    (await filters.count()) &&
    !(await filters.evaluate((el) => el.parentElement?.hasAttribute("open")))
  )
    await filters.click();
  await page.getByRole("combobox", { name: "Type", exact: true }).selectOption("ACCOUNT_LOAN");
  await expect(page).toHaveURL(/type=ACCOUNT_LOAN/);
  await expect(links).toHaveCount(2);
  await expect(totals).toContainText(/🇲🇲\s+0/);
  await page
    .getByRole("navigation", { name: "Transaction accounts", exact: true })
    .getByRole("link", { name: /Loan B/ })
    .click();
  await expect(links).toHaveCount(1);
  await expect(totals).toContainText(/🇲🇲\s+0/);
  await page.getByRole("combobox", { name: "Type", exact: true }).selectOption("ACCOUNT_REPAYMENT");
  await expect(links).toHaveCount(1);
  await expect(links.first()).toContainText("Account loan repayment");
  await page.screenshot({ path: info.outputPath("loan-ledger-filtered.png"), fullPage: true });
  await links.first().click();
  await expect(page).toHaveURL(new RegExp(`view=accounts&status=ALL#loan-${loan.id}`));
  const card = page.getByRole("article", { name: `Loan B owes ${a.name}`, exact: true });
  await expect(card).toBeVisible();
  await expect(card).toContainText(/🇲🇲\s+0/);
  const reversed = await page.request.delete(
    `/api/account-loans/${loan.id}/payments/${payment.id}`,
    { headers: { origin } },
  );
  expect(reversed.ok()).toBe(true);
  await page.goto("/transactions?type=ACCOUNT_REPAYMENT");
  await expect(links).toHaveCount(0);
  const current = (await (await page.request.get("/api/account-loans")).json())[0];
  const cancelled = await page.request.delete(`/api/account-loans/${loan.id}`, {
    headers: { origin },
    data: { version: current.version },
  });
  expect(cancelled.ok()).toBe(true);
  await page.goto("/transactions");
  await expect(links).toHaveCount(0);
  await expect(totals).toContainText(/🇲🇲\s+100/);
  await expect(totals).toContainText(/🇲🇲\s+20/);
});
