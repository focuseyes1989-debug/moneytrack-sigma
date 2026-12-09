import { currencyOptionLabel } from "@/lib/currency-display";
import { test, expect } from "@playwright/test";
import { formatInTimeZone } from "date-fns-tz";
import { signUpAndSignIn } from "./helpers";

test("overview has one chart per type with independent active-currency selectors", async ({
  page,
}, info) => {
  test.setTimeout(180000);
  await signUpAndSignIn(page);
  const trend = page.getByRole("region", { name: "Income vs expense", exact: true });
  const expense = page.getByRole("region", { name: "Where your money went", exact: true });
  await expect(trend).toHaveCount(1);
  await expect(expense).toHaveCount(1);
  await expect(trend.getByRole("combobox")).toHaveCount(0);
  await expect(expense.getByRole("combobox")).toHaveCount(0);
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
  const today = formatInTimeZone(new Date(), "Asia/Yangon", "yyyy-MM-dd");
  const previous = new Date(`${today}T12:00:00Z`);
  previous.setUTCMonth(previous.getUTCMonth() - 1, 15);
  const old = new Date(`${today}T12:00:00Z`);
  old.setUTCMonth(old.getUTCMonth() - 8, 15);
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
  await add("USD", "EXPENSE", "50", old.toISOString().slice(0, 10));
  await add("MMK", "INCOME", "100000");
  await add("MMK", "EXPENSE", "20000");
  await add("THB", "INCOME", "2000");
  await add("THB", "EXPENSE", "500");
  await page.goto("/dashboard");
  const trendCurrency = trend.getByRole("combobox", {
    name: "Income vs expense · Currency",
    exact: true,
  });
  const expenseCurrency = expense.getByRole("combobox", {
    name: "Where your money went · Currency",
    exact: true,
  });
  await expect(trendCurrency.locator("option")).toHaveText(["MMK", "THB"].map(currencyOptionLabel));
  await expect(expenseCurrency.locator("option")).toHaveText(
    ["MMK", "THB"].map(currencyOptionLabel),
  );
  await add("USD", "INCOME", "30.50");
  await add("USD", "EXPENSE", "10.25", previous.toISOString().slice(0, 10));
  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { name: "Income vs expense", exact: true })).toHaveCount(
    1,
  );
  await expect(
    page.getByRole("heading", { name: "Where your money went", exact: true }),
  ).toHaveCount(1);
  await expect(trendCurrency.locator("option")).toHaveText(
    ["MMK", "THB", "USD"].map(currencyOptionLabel),
  );
  await expect(expenseCurrency.locator("option")).toHaveText(
    ["MMK", "THB"].map(currencyOptionLabel),
  );
  await trendCurrency.selectOption("USD");
  await expect(
    trend.getByRole("img", { name: "Income vs expense · USD", exact: true }),
  ).toBeVisible();
  await trend.locator("details > summary").click();
  await expect(trend.getByRole("table")).toContainText("30.50");
  await expect(trend.getByRole("table")).toContainText("10.25");
  await expect(trend.getByRole("table")).not.toContainText("50.00");
  await expect(trend.getByRole("table")).not.toContainText("100,000");
  await expenseCurrency.selectOption("THB");
  await expect(
    expense.getByRole("img", { name: "Where your money went · THB", exact: true }),
  ).toBeVisible();
  await expect(expense.getByRole("listitem").filter({ hasText: "Food" })).toContainText("500");
  await expect(trendCurrency).toHaveValue("USD");
  await expenseCurrency.selectOption("MMK");
  await expect(expense.getByRole("listitem").filter({ hasText: "Food" })).toContainText("20,000");
  await expect(trendCurrency).toHaveValue("USD");
  await add("USD", "EXPENSE", "5.25");
  await page.goto("/dashboard");
  await expect(expenseCurrency.locator("option")).toHaveText(
    ["MMK", "THB", "USD"].map(currencyOptionLabel),
  );
  await expenseCurrency.selectOption("USD");
  await expect(
    expense.getByRole("img", { name: "Where your money went · USD", exact: true }),
  ).toBeVisible();
  await expect(expense.getByRole("listitem").filter({ hasText: "Food" })).toContainText("5.25");
  if (!info.project.name.includes("mobile")) {
    await expense.locator(".recharts-pie-sector path").first().scrollIntoViewIfNeeded();
    const sector = await expense.locator(".recharts-pie-sector path").first().boundingBox();
    expect(sector).not.toBeNull();
    await page.mouse.move(sector!.x + sector!.width * 0.9, sector!.y + sector!.height * 0.5);
    await expect(expense.locator(".recharts-tooltip-wrapper")).toBeVisible();
    await expense.screenshot({ path: info.outputPath("expense-tooltip-readable.png") });
    await page.mouse.move(0, 0);
  }
  if (info.project.name.includes("mobile")) await page.setViewportSize({ width: 320, height: 844 });
  await page
    .getByRole("region", { name: "Overview charts", exact: true })
    .screenshot({ path: info.outputPath("overview-currency-charts.png") });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    .toBe(true);
});
