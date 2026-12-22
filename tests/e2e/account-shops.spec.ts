import { test, expect } from "@playwright/test";
import { signUpAndSignIn } from "./helpers";
import { formatInTimeZone } from "date-fns-tz";

test("shop groups scope account tabs, totals and quick entries without moving balances", async ({
  page,
}, info) => {
  test.setTimeout(240000);
  await signUpAndSignIn(page);
  const origin = new URL(page.url()).origin;
  const post = async (path: string, data: unknown) => {
    const response = await page.request.post(path, { headers: { origin }, data });
    expect(response.status()).toBe(201);
    return response.json();
  };
  const categories = (await (await page.request.get("/api/categories")).json()).categories;
  const date = formatInTimeZone(new Date(), "Asia/Yangon", "yyyy-MM-dd");
  const ids: Record<string, string> = {};
  for (const shop of ["Service", "Stationary", "Icecream"]) {
    for (const [suffix, currency, type] of [
      ["Cash MMK", "MMK", "CASH"],
      ["Cash THB", "THB", "CASH"],
      ["KPay", "MMK", "WALLET"],
    ]) {
      const account = await post("/api/settings/accounts", {
        name: `${shop} ${suffix}`,
        shop,
        currency,
        type,
        openingBalance: "1000",
      });
      ids[`${shop}-${currency}-${type}`] = account.id;
    }
    await post("/api/transactions", {
      kind: "INCOME",
      amount: shop === "Service" ? "100" : "500",
      currency: "MMK",
      accountId: ids[`${shop}-MMK-CASH`],
      categoryId: categories.find((c: { type: string }) => c.type === "INCOME").id,
      date,
      requestKey: crypto.randomUUID(),
      note: `${shop} sale`,
    });
  }
  const result = await (await page.request.get("/api/transactions?shop=Service")).json();
  expect(result.total).toBe(1);
  expect(result.totals[0].income).toBe("100.00");
  expect(result.rows[0].note).toBe("Service sale");
  const empty = await (
    await page.request.get(`/api/transactions?shop=Service&account=${ids["Icecream-MMK-CASH"]}`)
  ).json();
  expect(empty.total).toBe(0);
  for (const path of ["/dashboard", "/transactions"]) {
    await page.goto(path);
    await page.addStyleTag({ content: "nextjs-portal {display:none !important;}" });
    const nav = page.getByRole("navigation", {
      name: path === "/dashboard" ? "Overview accounts" : "Transaction accounts",
    });
    await nav.getByRole("link", { name: "Service", exact: true }).click();
    await expect(page).toHaveURL(/shop=Service/);
    await expect(nav.getByRole("link", { name: /Service Cash/ })).toHaveCount(2);
    await expect(nav.getByRole("link", { name: /Icecream Cash/ })).toHaveCount(0);
    if (path === "/dashboard") {
      const summary = page.getByRole("region", { name: "Summary", exact: true });
      await expect(summary).toContainText("100");
      await expect(
        page.getByRole("region", { name: "Recent transactions", exact: true }),
      ).toContainText("Service");
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await nav.screenshot({ path: info.outputPath(path.slice(1) + "-shops.png") });
  }
  await page.goto("/dashboard?shop=Service");
  await page.addStyleTag({ content: "nextjs-portal {display:none !important;}" });
  await page.getByRole("button", { name: "Add transaction", exact: true }).click();
  await page.getByRole("button", { name: "Add income", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Add income", exact: true });
  await expect(dialog.getByRole("combobox", { name: "Shop", exact: true })).toHaveValue("Service");
  await expect(
    dialog.getByRole("combobox", { name: "Account", exact: true }).locator("option"),
  ).toHaveCount(2);
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.goto(`/transactions/new?shop=Service&account=${ids["Service-THB-CASH"]}`);
  await expect(page.getByRole("combobox", { name: "Shop", exact: true })).toHaveValue("Service");
  await expect(page.getByRole("combobox", { name: "Currency", exact: true })).toHaveValue("THB");
  await expect(page.getByRole("combobox", { name: "Account", exact: true })).toHaveValue(
    ids["Service-THB-CASH"],
  );
  await page.goto("/settings/accounts");
  const account = page
    .getByRole("article")
    .filter({ has: page.getByRole("heading", { name: /Service Cash MMK/ }) });
  await account.getByRole("button", { name: "Edit", exact: true }).click();
  const edit = page.getByRole("dialog", { name: "Edit account", exact: true });
  await expect(edit.getByLabel("Shop / group", { exact: true })).toHaveValue("Service");
  await edit.getByLabel("Shop / group", { exact: true }).fill("Service updated");
  await edit.getByRole("button", { name: "Save", exact: true }).click();
  await expect(edit).toBeHidden();
  const accounts = await (await page.request.get("/api/settings/accounts")).json();
  expect(accounts.find((a: { id: string }) => a.id === ids["Service-MMK-CASH"]).balance).toBe(
    "1100.00",
  );
});
