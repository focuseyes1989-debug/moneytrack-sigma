import { test, expect } from "@playwright/test";
import { signUpAndSignIn } from "./helpers";
test("Transactions show debt payments and collections but exclude them from totals", async ({
  page,
}, info) => {
  test.setTimeout(180000);
  await signUpAndSignIn(page);
  const origin = new URL(page.url()).origin;
  const [accounts, categories] = await Promise.all(
    ["/api/settings/accounts", "/api/categories"].map(async (path) =>
      (await page.request.get(path)).json(),
    ),
  );
  const account = accounts[0];
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Yangon",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const post = async (path: string, data: unknown) => {
    const r = await page.request.post(path, { headers: { origin }, data });
    expect(r.status()).toBe(201);
    return r.json();
  };
  for (const kind of ["INCOME", "EXPENSE"]) {
    const category = categories.categories.find((c: { type: string }) => c.type === kind);
    await post("/api/transactions", {
      kind,
      accountId: account.id,
      categoryId: category.id,
      currency: "MMK",
      amount: kind === "INCOME" ? "100" : "20",
      date: today,
      requestKey: crypto.randomUUID(),
    });
  }
  let payableId = "",
    paymentId = "";
  for (const type of ["PAYABLE", "RECEIVABLE"]) {
    const debt = await post("/api/debts", {
      person: type === "PAYABLE" ? "Loan to repay" : "Loan to collect",
      type,
      currency: "MMK",
      amount: "100",
      date: today,
      requestKey: crypto.randomUUID(),
    });
    const payment = await post(`/api/debts/${debt.id}/payments`, {
      accountId: account.id,
      amount: type === "PAYABLE" ? "40" : "15",
      note: type === "PAYABLE" ? "Repay loan" : "Collect loan",
      date: today,
      requestKey: crypto.randomUUID(),
    });
    if (type === "PAYABLE") {
      payableId = debt.id;
      paymentId = payment.id;
    }
  }
  await page.goto("/dashboard");
  const recent = page.getByRole("region", { name: "Recent transactions", exact: true });
  await expect(recent.getByText("Debt payment", { exact: true })).toBeVisible();
  await expect(recent.getByText("Debt collection", { exact: true })).toBeVisible();
  await expect(recent.getByRole("listitem").first()).toContainText("Loan to collect");
  const recentPayable = recent.getByRole("link").filter({ hasText: "Loan to repay" });
  await expect(recentPayable).toContainText(/🇲🇲\s+40/);
  await expect(recent.getByRole("link").filter({ hasText: "Loan to collect" })).toContainText(
    /🇲🇲\s+15/,
  );
  const summary = page.getByRole("region", { name: "Summary", exact: true });
  await expect(
    summary
      .getByRole("article")
      .filter({ has: page.getByRole("heading", { name: "This month · Income", exact: true }) }),
  ).toContainText(/🇲🇲\s+100/);
  await expect(
    summary
      .getByRole("article")
      .filter({ has: page.getByRole("heading", { name: "This month · Expense", exact: true }) }),
  ).toContainText(/🇲🇲\s+20/);
  await recent.screenshot({ path: info.outputPath("recent-debt-ledger.png") });
  await recentPayable.click();
  await expect(page).toHaveURL(new RegExp(`/debts\\?type=PAYABLE&status=ALL#debt-${payableId}`));
  await page.goto("/transactions");
  const payable = page
    .getByRole("link")
    .filter({ hasText: "Loan to repay" })
    .filter({ visible: true });
  const receivable = page
    .getByRole("link")
    .filter({ hasText: "Loan to collect" })
    .filter({ visible: true });
  await expect(payable).toBeVisible();
  await expect(receivable).toBeVisible();
  await expect(
    page.getByText("Debt payment", { exact: true }).filter({ visible: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Debt collection", { exact: true }).filter({ visible: true }),
  ).toBeVisible();
  const totals = page.getByRole("group", { name: "Filtered totals · MMK", exact: true });
  await expect(totals).toContainText(/🇲🇲\s+100/);
  await expect(totals).toContainText(/🇲🇲\s+20/);
  await expect(totals).toContainText(/🇲🇲\s+80/);
  await payable.click();
  await expect(page).toHaveURL(new RegExp(`/debts\\?type=PAYABLE&status=ALL#debt-${payableId}`));
  await expect(page.getByRole("article", { name: "Loan to repay", exact: true })).toBeVisible();
  await page.goto("/transactions?type=DEBT_PAYMENT");
  await expect(
    page.getByRole("link").filter({ hasText: "Loan to repay" }).filter({ visible: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("link").filter({ hasText: "Loan to collect" }).filter({ visible: true }),
  ).toHaveCount(0);
  await expect(totals).not.toContainText(/🇲🇲\s+100/);
  await expect(
    page.getByRole("checkbox", { name: "Select this page", exact: true }),
  ).toBeDisabled();
  const result = await page.request.delete(`/api/debts/${payableId}/payments/${paymentId}`, {
    headers: { origin },
  });
  expect(result.status()).toBe(200);
  await page.goto("/transactions");
  await expect(
    page.getByRole("link").filter({ hasText: "Loan to repay" }).filter({ visible: true }),
  ).toHaveCount(0);
  await expect(receivable).toBeVisible();
  await expect(totals).toContainText(/🇲🇲\s+80/);
  await page.goto("/dashboard");
  await expect(recent.getByRole("link").filter({ hasText: "Loan to collect" })).toBeVisible();
  await expect(recent.getByRole("link").filter({ hasText: "Loan to repay" })).toHaveCount(0);
  // Reports show principal in separate date-bound cards; ordinary totals remain unchanged.
  await page.goto(`/reports?preset=custom&from=${today}&to=${today}&currency=all`);
  const reportDebts = page.getByRole("region", { name: "Debt payment totals", exact: true });
  const paidCard = reportDebts.getByRole("article", { name: "Debt payments", exact: true });
  await expect(paidCard).toHaveCount(0); // This payment was reversed above.
  await expect(
    reportDebts.getByRole("article", { name: "Debt collections", exact: true }),
  ).toContainText(/🇲🇲\s+15/);
  const reportSummary = page.getByRole("region", { name: "Report summary", exact: true });
  await expect(
    reportSummary
      .getByRole("article")
      .filter({ has: page.getByRole("heading", { name: "Total income", exact: true }) }),
  ).toContainText(/🇲🇲\s+100/);
  await expect(
    reportSummary
      .getByRole("article")
      .filter({ has: page.getByRole("heading", { name: "Total expense", exact: true }) }),
  ).toContainText(/🇲🇲\s+20/);
  // Record a fresh partial repayment so both cards are visible.
  await post(`/api/debts/${payableId}/payments`, {
    accountId: account.id,
    amount: "30",
    date: today,
    requestKey: crypto.randomUUID(),
  });
  await page.reload();
  await expect(paidCard).toContainText(/🇲🇲\s+30/);
  await expect(paidCard).not.toContainText("🇹🇭");
  await reportDebts.screenshot({ path: info.outputPath("report-debt-cards.png") });
  await page.goto(`/reports?preset=custom&from=${today}&to=${today}&currency=THB`);
  await expect(reportDebts).toHaveCount(0);
  // An earlier period has no debt cash flows.
  const previous = new Date(`${today}T12:00:00Z`);
  previous.setUTCDate(previous.getUTCDate() - 1);
  const previousDay = previous.toISOString().slice(0, 10);
  await page.goto(`/reports?preset=custom&from=${previousDay}&to=${previousDay}&currency=all`);
  await expect(reportDebts).toHaveCount(0);
});
