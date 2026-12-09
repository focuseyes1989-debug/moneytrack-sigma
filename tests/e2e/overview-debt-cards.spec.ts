import { test, expect } from "@playwright/test";
import { signUpAndSignIn } from "./helpers";
test("overview debt cards separate currencies and open the matching outstanding list", async ({
  page,
}, info) => {
  test.setTimeout(180000);
  await signUpAndSignIn(page);
  const origin = new URL(page.url()).origin;
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Yangon",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const accounts = await (await page.request.get("/api/settings/accounts")).json();
  const post = async (path: string, data: unknown) => {
    const response = await page.request.post(path, { headers: { origin }, data });
    expect(response.status()).toBe(201);
    return response.json();
  };
  let payableId = "";
  for (const [type, currency, amount, person] of [
    ["PAYABLE", "MMK", "100", "Pay MMK"],
    ["PAYABLE", "THB", "200", "Pay THB"],
    ["RECEIVABLE", "MMK", "300", "Receive MMK"],
    ["PAYABLE", "MMK", "10", "Already settled"],
  ]) {
    const row = await post("/api/debts", {
      type,
      currency,
      amount,
      person,
      date: today,
      requestKey: crypto.randomUUID(),
    });
    if (person === "Pay MMK") payableId = row.id;
    if (person === "Already settled")
      await post(`/api/debts/${row.id}/payments`, {
        amount: "10",
        accountId: accounts[0].id,
        date: today,
        requestKey: crypto.randomUUID(),
      });
  }
  const payment = await post(`/api/debts/${payableId}/payments`, {
    amount: "40",
    accountId: accounts[0].id,
    date: today,
    requestKey: crypto.randomUUID(),
  });
  await page.goto("/dashboard");
  const summary = page.getByRole("region", { name: "Outstanding debts", exact: true });
  const pay = summary.getByRole("link", { name: "To pay · View debts", exact: true });
  const receive = summary.getByRole("link", { name: "To receive · View debts", exact: true });
  await expect(pay).toContainText(/🇲🇲\s+60/);
  await expect(pay).toContainText(/🇹🇭\s+200/);
  await expect(pay).not.toContainText("🇺🇸");
  await expect(receive).toContainText(/🇲🇲\s+300/);
  await expect(summary.getByRole("link")).toHaveCount(2);
  await summary.screenshot({ path: info.outputPath("overview-debt-cards.png") });
  await pay.click();
  await expect(page).toHaveURL(/\/debts\?type=PAYABLE&status=OPEN/);
  await expect(page.getByRole("combobox", { name: "Debt type filter", exact: true })).toHaveValue(
    "PAYABLE",
  );
  await expect(page.getByRole("article", { name: "Pay MMK", exact: true })).toBeVisible();
  await expect(page.getByRole("article", { name: "Pay THB", exact: true })).toBeVisible();
  await expect(page.getByRole("article", { name: "Receive MMK", exact: true })).toHaveCount(0);
  await expect(page.getByRole("article", { name: "Already settled", exact: true })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("combobox", { name: "Debt type filter", exact: true })).toHaveValue(
    "PAYABLE",
  );
  await page.goto("/dashboard");
  await receive.click();
  await expect(page.getByRole("combobox", { name: "Debt type filter", exact: true })).toHaveValue(
    "RECEIVABLE",
  );
  await expect(page.getByRole("article", { name: "Receive MMK", exact: true })).toBeVisible();
  await expect(page.getByRole("article", { name: "Pay MMK", exact: true })).toHaveCount(0);
  const reversed = await page.request.delete(`/api/debts/${payableId}/payments/${payment.id}`, {
    headers: { origin },
  });
  expect(reversed.status()).toBe(200);
  await page.goto("/dashboard");
  await expect(pay).toContainText(/🇲🇲\s+100/);
  if (info.project.name === "mobile-chromium") {
    const a = await pay.boundingBox();
    const b = await receive.boundingBox();
    expect(Math.abs(a!.y - b!.y)).toBeLessThan(2);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
