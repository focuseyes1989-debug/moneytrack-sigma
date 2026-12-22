import { test, expect } from "@playwright/test";
import { signUpAndSignIn } from "./helpers";
import { formatInTimeZone } from "date-fns-tz";

test("A lends to B, B spends and receives income, then manually repays in installments without inflating totals", async ({
  page,
}, info) => {
  test.setTimeout(240000);
  await signUpAndSignIn(page);
  await page.addStyleTag({ content: "nextjs-portal {display:none !important;}" });
  const origin = new URL(page.url()).origin;
  const post = async (path: string, data: unknown) => {
    const res = await page.request.post(path, { headers: { origin }, data });
    expect(res.status()).toBe(201);
    return res.json();
  };
  const a = await post("/api/settings/accounts", {
    name: "Account A",
    type: "BANK",
    currency: "MMK",
    openingBalance: "100000",
  });
  const b = await post("/api/settings/accounts", {
    name: "Account B",
    type: "CASH",
    currency: "MMK",
    openingBalance: "50000",
  });
  const check = async (expected: string[]) => {
    const accounts = await (await page.request.get("/api/settings/accounts")).json();
    for (const [i, id] of [a.id, b.id].entries())
      expect(accounts.find((row: { id: string }) => row.id === id).balance).toBe(expected[i]);
  };
  await page
    .getByRole("button", { name: "Add transaction", exact: true })
    .filter({ visible: true })
    .click();
  await page.getByRole("dialog").getByRole("link", { name: "Account loan", exact: true }).click();
  await expect(page).toHaveURL(/\/debts\?view=accounts&new=1/);
  let dialog = page.getByRole("dialog", { name: "New account loan", exact: true });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("combobox", { name: "Lending account", exact: true }).selectOption(a.id);
  await dialog.getByRole("combobox", { name: "Borrowing account", exact: true }).selectOption(b.id);
  await dialog.getByLabel(/^Amount/).fill("10000");
  await dialog.getByRole("button", { name: "Lend money", exact: true }).click();
  await expect(dialog).toBeHidden();
  await check(["90000.00", "60000.00"]);
  const loan = page.getByRole("article", { name: "Account B owes Account A", exact: true });
  await expect(loan).toContainText(/🇲🇲\s+10,000/);
  await expect(loan).toContainText(/🇲🇲\s+60,000/);
  expect(await (await page.request.get("/api/debts")).json()).toEqual([]);
  const categories = (await (await page.request.get("/api/categories")).json()).categories;
  const date = formatInTimeZone(new Date(), "Asia/Yangon", "yyyy-MM-dd");
  for (const [kind, amount] of [
    ["EXPENSE", "60000"],
    ["INCOME", "50000"],
  ])
    await post("/api/transactions", {
      kind,
      amount,
      accountId: b.id,
      currency: "MMK",
      categoryId: categories.find((row: { type: string }) => row.type === kind).id,
      date,
      requestKey: crypto.randomUUID(),
    });
  await page.goto("/dashboard");
  const reminder = page.getByRole("region", { name: "Outstanding account loans", exact: true });
  await expect(reminder).toContainText("Account B → Account A");
  await expect(reminder).toContainText("Balance available.");
  const summary = page.getByRole("region", { name: "Summary", exact: true });
  await expect(summary).toContainText(/🇲🇲\s+50,000/);
  await expect(summary).toContainText(/🇲🇲\s+60,000/);
  await reminder.getByRole("link", { name: "View all", exact: true }).click();
  for (const [amount, balances, remaining] of [
    ["4000", ["94000.00", "46000.00"], "6,000"],
    ["6000", ["100000.00", "40000.00"], "0"],
  ] as const) {
    await loan.getByRole("button", { name: "Repay", exact: true }).click();
    dialog = page.getByRole("dialog", { name: "Repay account loan", exact: true });
    await dialog.getByLabel(/^Amount/).fill(amount);
    await dialog.getByRole("button", { name: "Save repayment", exact: true }).click();
    await expect(dialog).toBeHidden();
    await check([...balances]);
    if (remaining !== "0") await expect(loan).toContainText(/🇲🇲\s+6,000/);
  }
  await expect(loan).toHaveCount(0);
  await page.getByRole("combobox", { name: "Status", exact: true }).selectOption("SETTLED");
  await expect(loan).toBeVisible();
  await expect(loan).toContainText(/🇲🇲\s+0/);
  await loan.locator("summary").click();
  await expect(loan).toContainText(/🇲🇲\s+4,000/);
  await expect(loan).toContainText(/🇲🇲\s+6,000/);
  await page.screenshot({ path: info.outputPath("settled-account-loan.png"), fullPage: true });
  await page.goto("/dashboard");
  await expect(
    page.getByRole("region", { name: "Outstanding account loans", exact: true }),
  ).toHaveCount(0);
  await check(["100000.00", "40000.00"]);
  await expect(summary).toContainText(/🇲🇲\s+50,000/);
  await expect(summary).toContainText(/🇲🇲\s+60,000/);
  await page.goto("/reports?currency=MMK");
  const report = page.getByRole("region", { name: "Report summary", exact: true });
  await expect(report).toContainText(/🇲🇲\s+50,000/);
  await expect(report).toContainText(/🇲🇲\s+60,000/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
