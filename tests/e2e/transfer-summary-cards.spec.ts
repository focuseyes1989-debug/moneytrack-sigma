import { test, expect } from "@playwright/test";
import { signUpAndSignIn } from "./helpers";
import { formatInTimeZone } from "date-fns-tz";

test("account transfer cards show cash flows while All accounts excludes internal transfers", async ({
  page,
}) => {
  test.setTimeout(240000);
  await signUpAndSignIn(page);
  const origin = new URL(page.url()).origin;
  const post = async (path: string, data: unknown) => {
    const response = await page.request.post(path, { headers: { origin }, data });
    expect(response.status()).toBe(201);
    return response.json();
  };
  const source = (await (await page.request.get("/api/settings/accounts")).json())[0];
  const bank = await post("/api/settings/accounts", {
    name: "Transfer Bank",
    type: "BANK",
    currency: "MMK",
    openingBalance: "0",
  });
  const thb = await post("/api/settings/accounts", {
    name: "Transfer THB",
    type: "CASH",
    currency: "THB",
    openingBalance: "0",
  });
  const categories = (await (await page.request.get("/api/categories")).json()).categories;
  const date = formatInTimeZone(new Date(), "Asia/Yangon", "yyyy-MM-dd");
  for (const [kind, amount] of [
    ["INCOME", "1000000"],
    ["EXPENSE", "10000"],
  ])
    await post("/api/transactions", {
      kind,
      amount,
      accountId: source.id,
      currency: "MMK",
      categoryId: categories.find((row: { type: string }) => row.type === kind).id,
      date,
      requestKey: crypto.randomUUID(),
    });
  for (const target of [bank, thb])
    await post("/api/transactions", {
      kind: "TRANSFER",
      amount: "100000",
      accountId: source.id,
      toAccountId: target.id,
      currency: "MMK",
      exchangeRate: "125",
      exchangeRateInverse: true,
      date,
      requestKey: crypto.randomUUID(),
    });
  await page.goto("/dashboard");
  const hero = page.getByRole("region", { name: "All accounts", exact: true });
  await expect(hero.getByRole("listitem", { name: source.name, exact: true })).toContainText(
    /🇲🇲\s+790,000/,
  );
  await expect(hero.getByRole("listitem", { name: "Transfer Bank", exact: true })).toContainText(
    /🇲🇲\s+100,000/,
  );
  await expect(hero.getByRole("listitem", { name: "Transfer THB", exact: true })).toContainText(
    /🇹🇭\s+800/,
  );
  const summary = page.getByRole("region", { name: "Summary", exact: true });
  for (const [title, amount] of [
    ["This month · Income", "1,000,000"],
    ["This month · Expense", "10,000"],
    ["This month · Balance", "990,000"],
  ]) {
    const card = summary
      .locator("article")
      .filter({ has: page.getByRole("heading", { name: title, exact: true }) });
    await expect(card.getByRole("group", { name: "MMK", exact: true })).toContainText(amount);
    await expect(card.getByRole("group", { name: "THB", exact: true })).toContainText(/🇹🇭\s+0/);
  }
  await page
    .getByRole("navigation", { name: "Overview accounts" })
    .getByRole("link", { name: /Transfer Bank/ })
    .click();
  await expect(summary.getByRole("group", { name: "MMK", exact: true }).first()).toContainText(
    /🇲🇲\s+100,000/,
  );
  await page
    .getByRole("navigation", { name: "Overview accounts" })
    .getByRole("link", { name: new RegExp(source.name) })
    .click();
  const expenseCard = summary
    .locator("article")
    .filter({ has: page.getByRole("heading", { name: "This month · Expense", exact: true }) });
  await expect(expenseCard).toContainText(/🇲🇲\s+10,000/);
  await expect(page.getByRole("region", { name: "Selected account", exact: true })).toContainText(
    /🇲🇲\s+790,000/,
  );
  await page.goto(`/transactions?account=${source.id}&type=EXPENSE`);
  await expect(page.getByRole("region", { name: "Filtered totals", exact: true })).toContainText(
    /🇲🇲\s+10,000/,
  );
  await page.goto(`/transactions?account=${bank.id}&type=TRANSFER`);
  const totals = page.getByRole("region", { name: "Filtered totals", exact: true });
  await expect(totals).toContainText(/🇲🇲\s+100,000/);
  await expect(page.locator("main")).toContainText("100,000");
  await page.goto("/reports?currency=MMK");
  const report = page.getByRole("region", { name: "Report summary", exact: true });
  await expect(report).toContainText(/🇲🇲\s+1,000,000/);
  await expect(report).toContainText(/🇲🇲\s+10,000/);
  await expect(report).toContainText(/🇲🇲\s+990,000/);
});
