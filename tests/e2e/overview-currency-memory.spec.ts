import { test, expect } from "@playwright/test";
import { formatInTimeZone } from "date-fns-tz";
import { signUpAndSignIn } from "./helpers";

test("overview remembers each card currency across reloads and navigation", async ({ page }) => {
  test.setTimeout(180000);
  await signUpAndSignIn(page);
  const origin = new URL(page.url()).origin;
  const accounts = await (await page.request.get(`${origin}/api/settings/accounts`)).json();
  const categories = (await (await page.request.get(`${origin}/api/categories`)).json()).categories;
  const food = categories.find((c: { name: string }) => c.name === "Food").id;
  const today = formatInTimeZone(new Date(), "Asia/Yangon", "yyyy-MM-dd");
  for (const currency of ["MMK", "THB", "USD"]) {
    let accountId = accounts.find((a: { currency: string }) => a.currency === currency)?.id;
    if (!accountId) {
      const response = await page.request.post(`${origin}/api/settings/accounts`, {
        headers: { origin },
        data: { name: `${currency} Cash`, type: "CASH", currency, openingBalance: "0" },
      });
      expect(response.status()).toBe(201);
      accountId = (await response.json()).id;
    }
    const transaction = await page.request.post(`${origin}/api/transactions`, {
      headers: { origin },
      data: {
        currency,
        kind: "EXPENSE",
        amount: "5",
        date: today,
        accountId,
        categoryId: food,
        note: `${currency} memory test`,
        requestKey: crypto.randomUUID(),
      },
    });
    expect(transaction.status()).toBe(201);
    const budget = await page.request.post(`${origin}/api/budgets`, {
      headers: { origin },
      data: {
        currency,
        amount: "50",
        categoryId: food,
        period: "MONTHLY",
        startDate: `${today.slice(0, 7)}-01`,
        repeat: false,
      },
    });
    expect(budget.status()).toBe(201);
  }
  await page.goto("/dashboard");
  const choices = [
    ["Current balance", "THB"],
    ["Income vs expense", "USD"],
    ["Where your money went", "THB"],
    ["Recent transactions", "USD"],
    ["Budget watch", "MMK"],
  ];
  for (const [title, currency] of choices) {
    const picker = page.getByRole("combobox", { name: `${title} · Currency`, exact: true });
    await expect(picker.locator("option")).toHaveCount(3);
    // Wait for hydration before interacting with server-rendered selects.
    await expect(
      page.getByRole("button", { name: "Add transaction", exact: true }).first(),
    ).toBeEnabled();
    await picker.selectOption(currency);
    await expect(picker).toHaveValue(currency);
  }
  for (const navigate of [
    () => page.reload(),
    async () => {
      await page.goto("/transactions");
      await page.goto("/dashboard");
    },
  ]) {
    await navigate();
    for (const [title, currency] of choices) {
      await expect(
        page.getByRole("combobox", { name: `${title} · Currency`, exact: true }),
      ).toHaveValue(currency);
    }
  }
  // Another user's keys cannot override this user's selections. Invalid values fall back safely.
  await page.evaluate(() => {
    localStorage.setItem("moneytrack:overview-currency:other-user:balance", "USD");
    const key = Object.keys(localStorage).find(
      (k) => k.startsWith("moneytrack:overview-currency:") && k.endsWith(":expense"),
    )!;
    localStorage.setItem(key, "INVALID");
  });
  await page.reload();
  await expect(
    page.getByRole("combobox", { name: "Current balance · Currency", exact: true }),
  ).toHaveValue("THB");
  await expect(
    page.getByRole("combobox", { name: "Where your money went · Currency", exact: true }),
  ).toHaveValue("MMK");
});
