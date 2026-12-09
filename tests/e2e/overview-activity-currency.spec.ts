import { currencyOptionLabel } from "@/lib/currency-display";
import { test, expect } from "@playwright/test";
import { formatInTimeZone } from "date-fns-tz";
import { signUpAndSignIn } from "./helpers";

test("recent transactions and budget watch use one independently selectable currency card each", async ({
  page,
}, info) => {
  test.setTimeout(180000);
  await signUpAndSignIn(page);
  const recent = page.getByRole("region", { name: "Recent transactions", exact: true });
  const budget = page.getByRole("region", { name: "Budget watch", exact: true });
  await expect(recent).toHaveCount(1);
  await expect(budget).toHaveCount(1);
  await expect(recent.getByRole("combobox")).toHaveCount(0);
  await expect(budget.getByRole("combobox")).toHaveCount(0);
  const origin = new URL(page.url()).origin;
  const accountRows = await (await page.request.get(`${origin}/api/settings/accounts`)).json();
  const accounts: Record<string, string> = {
    MMK: accountRows.find((a: { currency: string }) => a.currency === "MMK").id,
  };
  for (const currency of ["THB", "USD"]) {
    const response = await page.request.post(`${origin}/api/settings/accounts`, {
      headers: { origin },
      data: { name: `${currency} Cash`, type: "CASH", currency, openingBalance: "0" },
    });
    expect(response.status()).toBe(201);
    accounts[currency] = (await response.json()).id;
  }
  const categories = (await (await page.request.get(`${origin}/api/categories`)).json()).categories;
  const food = categories.find((c: { name: string }) => c.name === "Food").id;
  const today = formatInTimeZone(new Date(), "Asia/Yangon", "yyyy-MM-dd"),
    start = today.slice(0, 7) + "-01";
  const previous = new Date(`${today}T12:00:00Z`);
  previous.setUTCMonth(previous.getUTCMonth() - 1, 15);
  const previousDay = previous.toISOString().slice(0, 10);
  const add = async (currency: string, amount: string, note: string, date = today) => {
    const response = await page.request.post(`${origin}/api/transactions`, {
      headers: { origin },
      data: {
        currency,
        kind: "EXPENSE",
        amount,
        date,
        note,
        accountId: accounts[currency],
        categoryId: food,
        requestKey: crypto.randomUUID(),
      },
    });
    expect(response.status()).toBe(201);
  };
  const setBudget = async (currency: string, amount: string, startDate = start) => {
    const response = await page.request.post(`${origin}/api/budgets`, {
      headers: { origin },
      data: { currency, amount, categoryId: food, period: "MONTHLY", startDate, repeat: false },
    });
    expect(response.status()).toBe(201);
  };
  for (let index = 0; index < 12; index++) await add("MMK", "10", `MMK entry ${index}`);
  await add("THB", "40", "THB only");
  await add("USD", "5.25", "USD old", previousDay);
  await setBudget("MMK", "200");
  await setBudget("THB", "100");
  await setBudget("USD", "999", previousDay.slice(0, 7) + "-01");
  await page.goto("/dashboard");
  const recentCurrency = recent.getByRole("combobox", {
    name: "Recent transactions · Currency",
    exact: true,
  });
  const budgetCurrency = budget.getByRole("combobox", {
    name: "Budget watch · Currency",
    exact: true,
  });
  await expect(page.getByRole("heading", { name: "Recent transactions", exact: true })).toHaveCount(
    1,
  );
  await expect(page.getByRole("heading", { name: "Budget watch", exact: true })).toHaveCount(1);
  await expect(recentCurrency.locator("option")).toHaveText(
    ["MMK", "THB", "USD"].map(currencyOptionLabel),
  );
  await expect(budgetCurrency.locator("option")).toHaveText(
    ["MMK", "THB"].map(currencyOptionLabel),
  );
  await expect(recent.getByRole("listitem")).toHaveCount(10);
  await expect(recent.getByText("MMK entry 11", { exact: true })).toBeVisible();
  await expect(recent.getByText("MMK entry 0", { exact: true })).toHaveCount(0);
  await expect(budget.getByRole("progressbar")).toHaveAttribute("value", "60");
  await recentCurrency.selectOption("USD");
  await expect(recent.getByRole("listitem")).toHaveCount(1);
  await expect(recent.getByText("USD old", { exact: true })).toBeVisible();
  await expect(budgetCurrency).toHaveValue("MMK");
  await budgetCurrency.selectOption("THB");
  await expect(budget.getByRole("progressbar")).toHaveAttribute("value", "40");
  await expect(budget).toContainText("🇹🇭 40");
  await expect(budget).toContainText("🇹🇭 100");
  await expect(recentCurrency).toHaveValue("USD");
  await recentCurrency.selectOption("THB");
  await expect(recent.getByText("THB only", { exact: true })).toBeVisible();
  await expect(recent.getByRole("listitem")).toHaveCount(1);
  await setBudget("USD", "50");
  await page.goto("/dashboard");
  await expect(budgetCurrency.locator("option")).toHaveText(
    ["MMK", "THB", "USD"].map(currencyOptionLabel),
  );
  await budgetCurrency.selectOption("USD");
  await expect(budget.getByRole("progressbar")).toHaveAttribute("value", "0");
  await add("USD", "5.25", "USD current");
  await page.goto("/dashboard");
  await budgetCurrency.selectOption("USD");
  await recentCurrency.selectOption("USD");
  await expect(budget.getByRole("progressbar")).toHaveAttribute("value", "10.5");
  await expect(budget).toContainText("5.25");
  await expect(budget).not.toContainText("999");
  await expect(recent.getByRole("listitem")).toHaveCount(2);
  await expect(recent.getByText("USD current", { exact: true })).toBeVisible();
  if (info.project.name.includes("mobile")) await page.setViewportSize({ width: 320, height: 844 });
  await page
    .getByRole("region", { name: "Overview activity", exact: true })
    .screenshot({ path: info.outputPath("overview-activity-currencies.png") });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    .toBe(true);
});
