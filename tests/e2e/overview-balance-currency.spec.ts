import { currencyFlag } from "@/lib/currency-display";
import { test, expect } from "@playwright/test";
import { formatInTimeZone } from "date-fns-tz";
import { signUpAndSignIn } from "./helpers";

test("current balance selects active currencies including zero balances with history", async ({
  page,
}, info) => {
  test.setTimeout(180000);
  await signUpAndSignIn(page);
  const hero = page.getByRole("region", { name: "Current balance", exact: true });
  const value = hero.getByRole("status", { name: "Current balance", exact: true });
  const picker = hero.getByRole("combobox", { name: "Current balance · Currency", exact: true });
  await expect(hero).toHaveCount(1);
  await expect(picker).toHaveCount(0);
  await expect(value).toHaveText("—");
  const origin = new URL(page.url()).origin;
  const accountRows = await (await page.request.get(`${origin}/api/settings/accounts`)).json();
  const accounts: Record<string, string> = {
    MMK: accountRows.find((a: { currency: string }) => a.currency === "MMK").id,
  };
  for (const [currency, openingBalance] of [
    ["THB", "1500"],
    ["USD", "0"],
  ]) {
    const response = await page.request.post(`${origin}/api/settings/accounts`, {
      headers: { origin },
      data: { name: `${currency} Cash`, type: "CASH", currency, openingBalance },
    });
    expect(response.status()).toBe(201);
    accounts[currency] = (await response.json()).id;
  }
  await page.goto("/dashboard");
  await expect(picker.locator("option")).toHaveText(["THB"].map(currencyFlag));
  await expect(picker).toHaveValue("THB");
  await expect(value).toContainText("1,500");
  const categories = (await (await page.request.get(`${origin}/api/categories`)).json()).categories;
  const today = formatInTimeZone(new Date(), "Asia/Yangon", "yyyy-MM-dd");
  const previous = new Date(`${today}T12:00:00Z`);
  previous.setUTCMonth(previous.getUTCMonth() - 1, 15);
  const oldDay = previous.toISOString().slice(0, 10);
  const add = async (currency: string, kind: string, amount: string, date = today) => {
    const response = await page.request.post(`${origin}/api/transactions`, {
      headers: { origin },
      data: {
        currency,
        kind,
        amount,
        date,
        accountId: accounts[currency],
        categoryId: categories.find(
          (c: { name: string }) => c.name === (kind === "INCOME" ? "Salary" : "Food"),
        ).id,
        requestKey: crypto.randomUUID(),
      },
    });
    expect(response.status()).toBe(201);
  };
  await add("MMK", "INCOME", "1000");
  await add("MMK", "EXPENSE", "1000");
  await add("USD", "EXPENSE", "5.25", oldDay);
  await page.goto("/dashboard");
  await expect(picker.locator("option")).toHaveText(["MMK", "THB", "USD"].map(currencyFlag));
  await expect(picker).toHaveValue("MMK");
  await expect(value).toContainText("0");
  await picker.selectOption("THB");
  await expect(value).toContainText("1,500");
  await picker.selectOption("USD");
  await expect(value).toContainText("-");
  await expect(value).toContainText("5.25");
  await expect(hero.getByRole("status")).toHaveCount(1);
  await add("USD", "INCOME", "5.25", oldDay);
  await page.goto("/dashboard");
  await expect(picker.locator("option")).toHaveText(["MMK", "THB", "USD"].map(currencyFlag));
  await picker.selectOption("USD");
  await expect(value).toContainText("0.00");
  await expect(value).not.toContainText("1,500");
  if (info.project.name.includes("mobile")) await page.setViewportSize({ width: 320, height: 844 });
  await hero.screenshot({ path: info.outputPath("current-balance-currency.png") });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    .toBe(true);
});
