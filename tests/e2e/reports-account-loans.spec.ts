import { test, expect } from "@playwright/test";
import { signUpAndSignIn } from "./helpers";
import { formatInTimeZone } from "date-fns-tz";

test("Reports show internal loans and repayments in separate multi-currency cards without double-counting or income/expense inflation", async ({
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
  const date = formatInTimeZone(new Date(), "Asia/Yangon", "yyyy-MM-dd");
  const previous = new Date(`${date}T12:00:00Z`);
  previous.setUTCDate(previous.getUTCDate() - 1);
  const yesterday = previous.toISOString().slice(0, 10);
  const a = await post("/api/settings/accounts", {
    name: "Report lender",
    type: "BANK",
    currency: "MMK",
    openingBalance: "1000",
  });
  const b = await post("/api/settings/accounts", {
    name: "Report borrower",
    type: "CASH",
    currency: "MMK",
    openingBalance: "0",
  });
  const loan = await post("/api/account-loans", {
    lenderAccountId: a.id,
    borrowerAccountId: b.id,
    amount: "300",
    date: yesterday,
    requestKey: crypto.randomUUID(),
  });
  await post(`/api/account-loans/${loan.id}/payments`, {
    amount: "50",
    date,
    requestKey: crypto.randomUUID(),
  });
  const thbA = await post("/api/settings/accounts", {
    name: "THB report lender",
    type: "BANK",
    currency: "THB",
    openingBalance: "100",
  });
  const thbB = await post("/api/settings/accounts", {
    name: "THB report borrower",
    type: "CASH",
    currency: "THB",
    openingBalance: "0",
  });
  const thbLoan = await post("/api/account-loans", {
    lenderAccountId: thbA.id,
    borrowerAccountId: thbB.id,
    amount: "40",
    date: yesterday,
    requestKey: crypto.randomUUID(),
  });
  await post(`/api/account-loans/${thbLoan.id}/payments`, {
    amount: "10",
    date,
    requestKey: crypto.randomUUID(),
  });
  const url = `/reports?preset=custom&from=${yesterday}&to=${date}&currency=all`;
  await page.goto(url);
  const totals = page.getByRole("region", { name: "Account loan totals", exact: true });
  const lent = totals.getByRole("article", { name: "Account loans lent", exact: true });
  const repaid = totals.getByRole("article", { name: "Account loan repayments", exact: true });
  await expect(lent).toContainText(/🇲🇲\s+300/);
  await expect(lent).toContainText(/🇹🇭\s+40/);
  await expect(repaid).toContainText(/🇲🇲\s+50/);
  await expect(repaid).toContainText(/🇹🇭\s+10/);
  await expect(totals).not.toContainText("🇺🇸");
  await expect(totals.getByRole("article")).toHaveCount(2);
  await expect(page.getByRole("region", { name: "Report summary", exact: true })).toHaveCount(0);
  const categories = (await (await page.request.get("/api/categories")).json()).categories;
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
  await page.reload();
  const summary = page.getByRole("region", { name: "Report summary", exact: true });
  await expect(summary).toContainText(/🇲🇲\s+100/);
  await expect(summary).toContainText(/🇲🇲\s+20/);
  await expect(summary).toContainText(/🇲🇲\s+80/);
  await expect(lent).toContainText(/🇲🇲\s+300/);
  await page.locator('select[name="currency"]').selectOption("THB");
  await expect(page).toHaveURL(/currency=THB/);
  await expect(lent).toContainText(/🇹🇭\s+40/);
  await expect(totals).not.toContainText("🇲🇲");
  await totals.screenshot({ path: info.outputPath("report-account-loan-totals.png") });
  await page.goto(`/reports?preset=custom&from=${date}&to=${date}&currency=MMK`);
  await expect(lent).toHaveCount(0);
  await expect(repaid).toContainText(/🇲🇲\s+50/);
  await expect(summary).toContainText(/🇲🇲\s+100/);
  await page.goto(`/reports?preset=custom&from=${yesterday}&to=${yesterday}&currency=MMK`);
  await expect(lent).toContainText(/🇲🇲\s+300/);
  await expect(repaid).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
