import { test, expect } from "@playwright/test";
import { signUpAndSignIn } from "./helpers";
import { formatInTimeZone } from "date-fns-tz";

test("legacy rates display in MMK quotes without rewriting their precision on save", async ({
  page,
}) => {
  test.setTimeout(180000);
  await signUpAndSignIn(page);
  const origin = new URL(page.url()).origin;
  const source = (await (await page.request.get(`${origin}/api/settings/accounts`)).json())[0];
  const targetResponse = await page.request.post(`${origin}/api/settings/accounts`, {
    headers: { origin },
    data: { name: "THB Cash", currency: "THB", type: "CASH", openingBalance: "0" },
  });
  expect(targetResponse.status()).toBe(201);
  const targetId = (await targetResponse.json()).id;
  const created = await page.request.post(`${origin}/api/transactions`, {
    headers: { origin },
    data: {
      kind: "TRANSFER",
      accountId: source.id,
      toAccountId: targetId,
      currency: "MMK",
      amount: "1000",
      exchangeRate: "0.003",
      date: formatInTimeZone(new Date(), "Asia/Yangon", "yyyy-MM-dd"),
      requestKey: crypto.randomUUID(),
    },
  });
  expect(created.status()).toBe(201);
  const id = (await created.json()).id;
  await page.goto(`/transactions/${id}`);
  await expect(page.getByLabel("Exchange rate", { exact: true })).toHaveValue(/^333\.333333/);
  await page.getByLabel("Amount", { exact: true }).fill("2000");
  await expect(page.getByRole("status").filter({ hasText: "Amount received" })).toContainText(
    "🇹🇭 6",
  );
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/transactions/${id}\\?saved=1$`));
  const saved = await (await page.request.get(`${origin}/api/transactions/${id}`)).json();
  expect(saved.exchangeRate).toBe("0.003");
  expect(saved.exchangeRateInverse).toBe(false);
  const rows = await (await page.request.get(`${origin}/api/settings/accounts`)).json();
  expect(rows.find((a: { id: string }) => a.id === targetId).balance).toBe("6.00");
  expect(rows.find((a: { id: string }) => a.id === source.id).balance).toBe("-2000.00");
});

test("quick and full transfers convert currencies and retain rates when editing", async ({
  page,
}, info) => {
  test.setTimeout(240000);
  await signUpAndSignIn(page);
  const origin = new URL(page.url()).origin;
  const accounts = await (await page.request.get(`${origin}/api/settings/accounts`)).json();
  const ids: Record<string, string> = { MMK: accounts[0].id };
  for (const currency of ["THB", "USD"]) {
    const response = await page.request.post(`${origin}/api/settings/accounts`, {
      headers: { origin },
      data: { name: `${currency} Cash`, currency, type: "CASH", openingBalance: "0" },
    });
    expect(response.status()).toBe(201);
    ids[currency] = (await response.json()).id;
  }
  const categories = (await (await page.request.get(`${origin}/api/categories`)).json()).categories;
  const income = await page.request.post(`${origin}/api/transactions`, {
    headers: { origin },
    data: {
      kind: "INCOME",
      accountId: ids.MMK,
      currency: "MMK",
      amount: "1000000",
      categoryId: categories.find((c: { name: string }) => c.name === "Salary").id,
      date: formatInTimeZone(new Date(), "Asia/Yangon", "yyyy-MM-dd"),
      requestKey: crypto.randomUUID(),
    },
  });
  expect(income.status()).toBe(201);
  const check = async (values: string[]) => {
    const rows = await (await page.request.get(`${origin}/api/settings/accounts`)).json();
    for (const [index, currency] of ["MMK", "THB", "USD"].entries())
      expect(rows.find((a: { id: string }) => a.id === ids[currency]).balance).toBe(values[index]);
  };
  await page.goto("/dashboard");
  await page.getByRole("button", { name: "Add transaction", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Transfer", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("From account", { exact: true }).selectOption(ids.MMK);
  await dialog.getByLabel("To account", { exact: true }).selectOption(ids.THB);
  await dialog.locator('input[name="amount"]').fill("100000");
  await dialog.getByLabel("Exchange rate", { exact: true }).fill("125");
  await expect(dialog.getByText("1 🇹🇭 = 125 🇲🇲", { exact: true })).toBeVisible();
  await expect(dialog.getByRole("status")).toContainText("🇹🇭 800");
  await dialog.screenshot({ path: info.outputPath("exchange-preview.png") });
  await dialog.getByRole("button", { name: "Save entry", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await check(["900000.00", "800.00", "0.00"]);
  await page.goto("/transactions/new?type=TRANSFER");
  await expect(page.locator('input[name="requestKey"]')).not.toHaveValue("");
  await page.getByLabel("Account", { exact: true }).selectOption(ids.MMK);
  await page.getByLabel("Receiving account", { exact: true }).selectOption(ids.USD);
  await page.getByLabel("Amount", { exact: true }).fill("200000");
  await page.getByLabel("Exchange rate", { exact: true }).fill("4000");
  await expect(page.getByText("1 🇺🇸 = 4000 🇲🇲", { exact: true })).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "Amount received" })).toContainText(
    "🇺🇸 50.00",
  );
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page).toHaveURL(/\/transactions\/[^/?]+\?saved=1$/);
  const id = new URL(page.url()).pathname.split("/").at(-1)!;
  await expect(page.getByLabel("Exchange rate", { exact: true })).toHaveValue("4000");
  await check(["700000.00", "800.00", "50.00"]);
  await page.getByLabel("Exchange rate", { exact: true }).fill("2000");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByLabel("Exchange rate", { exact: true })).toHaveValue("2000");
  await expect
    .poll(async () => {
      const rows = await (await page.request.get(`${origin}/api/settings/accounts`)).json();
      return rows.find((a: { id: string }) => a.id === ids.USD).balance;
    })
    .toBe("100.00");
  const deleted = await page.request.delete(`${origin}/api/transactions/${id}`, {
    headers: { origin },
  });
  expect(deleted.ok()).toBe(true);
  await check(["900000.00", "800.00", "0.00"]);
});
