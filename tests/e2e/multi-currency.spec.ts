import { test, expect, type Page } from "@playwright/test";
import { signUpAndSignIn } from "./helpers";

test("category totals and report cards share MMK THB USD rows and hide inactive currencies", async ({
  page,
}, info) => {
  test.setTimeout(240000);
  await signUpAndSignIn(page);
  const totals = () =>
    page.getByRole("region", { name: "Income & expense by category", exact: true });
  await expect(totals().getByRole("status")).toContainText(
    "No entries for this period and currency.",
  );
  await page.goto("/reports?currency=USD");
  await expect(
    page.getByRole("region", { name: "Reports", exact: true }).getByRole("status"),
  ).toContainText("No entries for this period and currency.");
  await expect(page.getByRole("button", { name: "CSV", exact: true })).toHaveCount(0);
  await expect(page.locator('select[name="currency"]')).toBeVisible();
  const origin = new URL(page.url()).origin;
  const accounts: Record<string, string> = {};
  for (const currency of ["THB", "USD"]) {
    const response = await page.request.post(`${origin}/api/settings/accounts`, {
      headers: { origin },
      data: { name: `${currency} Cash`, type: "CASH", currency, openingBalance: "0" },
    });
    expect(response.status()).toBe(201);
    accounts[currency] = (await response.json()).id;
  }
  const add = async (currency: string, kind: string, amount: string) => {
    await page.goto(`/transactions/new?type=${kind}`);
    await page.getByLabel("Currency", { exact: true }).selectOption(currency);
    if (accounts[currency])
      await expect(page.getByLabel("Account", { exact: true })).toHaveValue(accounts[currency]);
    await page.getByLabel("Amount", { exact: true }).fill(amount);
    const category = page.getByRole("combobox", { name: "Category", exact: true });
    await category.selectOption(
      (await category
        .getByRole("option", { name: new RegExp(kind === "INCOME" ? "Salary" : "Food") })
        .getAttribute("value"))!,
    );
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: "Transaction details", exact: true }),
    ).toBeVisible();
  };
  await add("MMK", "INCOME", "100000");
  await add("MMK", "EXPENSE", "20000");
  await add("THB", "INCOME", "2000");
  await add("THB", "EXPENSE", "500");
  await page.goto("/dashboard");
  await expect(totals()).toHaveCount(1);
  await expect(totals().getByRole("group", { name: "USD", exact: true })).toHaveCount(0);
  await page.goto("/reports");
  await expect(
    page
      .getByRole("region", { name: "Report summary", exact: true })
      .getByRole("group", { name: "USD", exact: true }),
  ).toHaveCount(0);
  await add("USD", "INCOME", "30.50");
  await add("USD", "EXPENSE", "30.50");
  await page.goto("/dashboard");
  await expect(totals()).toHaveCount(1);
  await expect(totals().getByRole("heading", { name: "Total income", exact: true })).toHaveCount(1);
  for (const [currency, income, expense, net] of [
    ["MMK", "100,000", "20,000", "80,000"],
    ["THB", "2,000", "500", "1,500"],
    ["USD", "30.50", "30.50", "0.00"],
  ]) {
    for (const [label, value] of [
      ["Total income", income],
      ["Total expense", expense],
      ["Net savings", net],
    ]) {
      await expect(
        totals()
          .getByRole("heading", { name: label, exact: true })
          .locator("..")
          .getByRole("group", { name: currency, exact: true }),
      ).toContainText(value);
    }
    await expect(
      totals()
        .getByRole("listitem")
        .filter({ hasText: "Food" })
        .getByRole("group", { name: currency, exact: true }),
    ).toContainText(expense);
  }
  await expect(totals().getByRole("listitem").filter({ hasText: "Food" })).toHaveCount(1);
  await totals().screenshot({ path: info.outputPath("shared-category-currencies.png") });
  await chooseRange(page, "Last month");
  await expect(totals().getByRole("status")).toContainText(
    "No entries for this period and currency.",
  );
  await expect(totals().getByRole("group", { name: "THB", exact: true })).toHaveCount(0);
  await chooseRange(page, "Today");
  await expect(
    totals()
      .getByRole("heading", { name: "Total expense", exact: true })
      .locator("..")
      .getByRole("group", { name: "USD", exact: true }),
  ).toContainText("30.50");
  await page.goto("/reports");
  const report = page.getByRole("region", { name: "Reports", exact: true });
  const summary = page.getByRole("region", { name: "Report summary", exact: true });
  await expect(report).toHaveCount(1);
  await expect(summary.locator("article")).toHaveCount(6);
  for (const [currency, value] of [
    ["MMK", "20,000"],
    ["THB", "500"],
    ["USD", "30.50"],
  ]) {
    await expect(
      summary
        .getByRole("heading", { name: "Total expense", exact: true })
        .locator("..")
        .getByRole("group", { name: currency, exact: true }),
    ).toContainText(value);
  }
  await expect(
    summary
      .getByRole("heading", { name: "Net savings", exact: true })
      .locator("..")
      .getByRole("group", { name: "USD", exact: true }),
  ).toContainText("0.00");
  await summary.screenshot({ path: info.outputPath("shared-report-currencies.png") });
  const categoryTable = page.getByRole("table", { name: "Category breakdown", exact: true });
  await expect(
    categoryTable
      .getByRole("row")
      .filter({ has: page.getByRole("rowheader", { name: "Food", exact: true }) }),
  ).toHaveCount(1);
  await page
    .getByRole("combobox", { name: "Chart and export currency", exact: true })
    .selectOption("THB");
  await expect(
    page
      .getByRole("region", { name: "Report charts", exact: true })
      .getByRole("heading", { name: "Charts · 🇹🇭", exact: true }),
  ).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "CSV", exact: true }).click();
  expect((await download).suggestedFilename()).toContain("THB");
  await chooseRange(page, "Last month");
  await expect(report.getByRole("status")).toContainText(
    "No entries for this period and currency.",
  );
  await expect(
    page.getByRole("combobox", { name: "Chart and export currency", exact: true }),
  ).toHaveCount(0);
  await expect(page.locator('select[name="currency"]')).toHaveValue("all");
  await chooseRange(page, "Today");
  await expect(summary.getByRole("group", { name: "USD", exact: true })).toHaveCount(6);
  await page.locator('select[name="currency"]').selectOption("USD");
  await expect(summary.getByRole("group", { name: "MMK", exact: true })).toHaveCount(0);
  await expect(summary.getByRole("group", { name: "USD", exact: true })).toHaveCount(6);
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    .toBe(true);
});
async function chooseRange(page: Page, preset: string) {
  await page.getByRole("button", { name: /^Date range/ }).click();
  const calendar = page.getByRole("dialog", { name: "Date range", exact: true });
  await calendar.getByRole("button", { name: preset, exact: true }).click();
  await calendar.getByRole("button", { name: "Apply range", exact: true }).click();
}
