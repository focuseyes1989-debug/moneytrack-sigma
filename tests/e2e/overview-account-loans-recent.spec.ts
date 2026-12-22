import { test, expect } from "@playwright/test";
import { signUpAndSignIn } from "./helpers";
import { formatInTimeZone } from "date-fns-tz";

test("Overview recent shows account loan/repayment labels, filters by currency/account and links to settled loans without changing income/expense", async ({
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
  const main = (await (await page.request.get("/api/settings/accounts")).json())[0];
  const b = await post("/api/settings/accounts", {
    name: "Recent B",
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
      accountId: main.id,
      categoryId: categories.find((r: { type: string }) => r.type === kind).id,
      date,
      requestKey: crypto.randomUUID(),
    });
  const loan = await post("/api/account-loans", {
    lenderAccountId: main.id,
    borrowerAccountId: b.id,
    amount: "10",
    date,
    note: "Recent MMK loan",
    requestKey: crypto.randomUUID(),
  });
  await post(`/api/account-loans/${loan.id}/payments`, {
    amount: "10",
    date,
    note: "Recent MMK repayment",
    requestKey: crypto.randomUUID(),
  });
  const thbA = await post("/api/settings/accounts", {
    name: "THB lender",
    type: "CASH",
    currency: "THB",
    openingBalance: "1000",
  });
  const thbB = await post("/api/settings/accounts", {
    name: "THB borrower",
    type: "CASH",
    currency: "THB",
    openingBalance: "0",
  });
  const thbLoan = await post("/api/account-loans", {
    lenderAccountId: thbA.id,
    borrowerAccountId: thbB.id,
    amount: "50",
    date,
    note: "THB loan note",
    requestKey: crypto.randomUUID(),
  });
  await post(`/api/account-loans/${thbLoan.id}/payments`, {
    amount: "20",
    date,
    note: "THB repayment note",
    requestKey: crypto.randomUUID(),
  });
  await page.goto("/dashboard");
  const recent = page.getByRole("region", { name: "Recent transactions", exact: true });
  const summary = page.getByRole("region", { name: "Summary", exact: true });
  await expect(recent.getByText("Account loan", { exact: true })).toHaveCount(2);
  await expect(recent.getByText("Account loan repayment", { exact: true })).toHaveCount(2);
  await expect(recent.getByRole("listitem").first()).toContainText("Recent MMK repayment");
  const income = summary
    .locator("article")
    .filter({ has: page.getByRole("heading", { name: "This month · Income", exact: true }) });
  const expense = summary
    .locator("article")
    .filter({ has: page.getByRole("heading", { name: "This month · Expense", exact: true }) });
  await expect(income.getByRole("group", { name: "MMK", exact: true })).toContainText(/🇲🇲\s+100/);
  await expect(expense.getByRole("group", { name: "MMK", exact: true })).toContainText(/🇲🇲\s+20/);
  await expect(income.getByRole("group", { name: "THB", exact: true })).toContainText(/🇹🇭\s+0/);
  await expect(expense.getByRole("group", { name: "THB", exact: true })).toContainText(/🇹🇭\s+0/);
  await recent.getByRole("combobox").selectOption("THB");
  await expect(recent).toContainText("THB loan note");
  await expect(recent).toContainText("THB repayment note");
  await expect(recent).not.toContainText("Recent MMK");
  await page
    .getByRole("navigation", { name: "Overview accounts", exact: true })
    .getByRole("link", { name: /Recent B/ })
    .click();
  await expect(recent.getByRole("listitem")).toHaveCount(2);
  await expect(recent).toContainText("Recent MMK loan");
  await expect(recent).not.toContainText("THB loan note");
  await expect(income).toContainText(/🇲🇲\s+0/);
  await expect(expense).toContainText(/🇲🇲\s+0/);
  await recent.screenshot({ path: info.outputPath("recent-account-loan.png") });
  await recent.getByRole("link").filter({ hasText: "Account loan repayment" }).click();
  await expect(page).toHaveURL(new RegExp(`view=accounts&status=ALL#loan-${loan.id}`));
  await expect(
    page.getByRole("article", { name: `Recent B owes ${main.name}`, exact: true }),
  ).toBeVisible();
});
