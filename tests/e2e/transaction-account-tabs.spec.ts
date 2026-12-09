import { test, expect } from "@playwright/test";
import { signUpAndSignIn } from "./helpers";

test("Transaction account tabs preserve filters, reset pagination and update totals", async ({
  page,
}) => {
  test.setTimeout(180000);
  await signUpAndSignIn(page);
  await page.addStyleTag({ content: "nextjs-portal { display:none !important; }" });
  const origin = new URL(page.url()).origin;
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Yangon",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const post = async (path: string, data: unknown) => {
    const response = await page.request.post(path, { headers: { origin }, data });
    expect(response.status()).toBe(201);
    return response.json();
  };
  const accounts = await (await page.request.get("/api/settings/accounts")).json();
  const second = await post("/api/settings/accounts", {
    name: "Test Bank",
    currency: "MMK",
    type: "BANK",
    openingBalance: "0",
  });
  const categories = (await (await page.request.get("/api/categories")).json()).categories;
  for (const [accountId, amount, note] of [
    [accounts[0].id, "111", "First account entry"],
    [second.id, "777", "Second account entry"],
  ]) {
    await post("/api/transactions", {
      kind: "INCOME",
      accountId,
      amount,
      note,
      currency: "MMK",
      categoryId: categories.find((r: { type: string }) => r.type === "INCOME").id,
      date: today,
      requestKey: crypto.randomUUID(),
    });
  }
  await page.goto(`/transactions?from=${today}&to=${today}&type=INCOME&sort=amount_desc&page=2`);
  const nav = page.getByRole("navigation", { name: "Transaction accounts" });
  await nav.getByRole("link", { name: /Test Bank/ }).click();
  await expect(page).toHaveURL(new RegExp(`account=${second.id}`));
  await expect(page.locator("main")).toContainText(/🇲🇲\s+777/);
  expect(new URL(page.url()).searchParams.has("page")).toBe(false);
  expect(new URL(page.url()).searchParams.get("type")).toBe("INCOME");
  expect(new URL(page.url()).searchParams.get("sort")).toBe("amount_desc");
  const recent = page.locator("main");
  await expect(recent).toContainText("Second account entry");
  await expect(recent).not.toContainText("First account entry");
  await page.reload();
  await expect(nav.getByRole("link", { name: /Test Bank/ })).toHaveAttribute(
    "aria-current",
    "page",
  );
  expect(new URL(page.url()).searchParams.get("from")).toBe(today);
  await nav.getByRole("link", { name: /All accounts/ }).click();
  await expect(page.locator("main")).toContainText(/🇲🇲\s+888/);
  await expect(recent).toContainText("First account entry");
  await expect(recent).toContainText("Second account entry");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
});
