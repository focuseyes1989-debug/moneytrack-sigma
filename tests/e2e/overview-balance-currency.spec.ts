import { test, expect } from "@playwright/test";
import { formatInTimeZone } from "date-fns-tz";
import { signUpAndSignIn } from "./helpers";

test("overview hides zero accounts and account cards open filtered transactions", async ({
  page,
}, info) => {
  await signUpAndSignIn(page);
  const origin = new URL(page.url()).origin;
  const hero = page.getByRole("region", { name: "All accounts", exact: true });
  await expect(hero.getByRole("listitem")).toHaveCount(0);
  await expect(hero).toContainText("No accounts with a non-zero balance.");
  const ids: Record<string, string> = {};
  for (const [name, currency, openingBalance] of [
    ["THB Cash", "THB", "1500"],
    ["USD Cash", "USD", "0"],
    ["MMK Bank", "MMK", "400"],
  ]) {
    const response = await page.request.post("/api/settings/accounts", {
      headers: { origin },
      data: { name, type: "CASH", currency, openingBalance },
    });
    expect(response.status()).toBe(201);
    ids[currency] = (await response.json()).id;
  }
  await page.goto("/dashboard");
  await expect(hero.getByRole("listitem")).toHaveCount(2);
  await expect(hero.getByRole("listitem", { name: "THB Cash", exact: true })).toContainText(
    "1,500",
  );
  await expect(hero.getByRole("listitem", { name: "Main Account", exact: true })).toHaveCount(0);
  await expect(hero.getByRole("listitem", { name: "USD Cash", exact: true })).toHaveCount(0);
  const categories = (await (await page.request.get("/api/categories")).json()).categories;
  const add = async (currency: string, kind: string, amount: string, note: string) => {
    const response = await page.request.post("/api/transactions", {
      headers: { origin },
      data: {
        currency,
        kind,
        amount,
        note,
        date: formatInTimeZone(new Date(), "Asia/Yangon", "yyyy-MM-dd"),
        accountId: ids[currency],
        categoryId: categories.find(
          (row: { name: string }) => row.name === (kind === "INCOME" ? "Salary" : "Food"),
        ).id,
        requestKey: crypto.randomUUID(),
      },
    });
    expect(response.status()).toBe(201);
  };
  await add("USD", "EXPENSE", "5.25", "USD expense");
  await page.goto("/dashboard");
  await expect(hero.getByRole("listitem")).toHaveCount(3);
  await expect(hero.getByRole("listitem", { name: "USD Cash", exact: true })).toContainText("5.25");
  await add("USD", "INCOME", "5.25", "USD repayment");
  await add("THB", "EXPENSE", "300", "THB account entry");
  await add("MMK", "EXPENSE", "20", "Other account entry");
  await page.goto("/dashboard");
  await expect(hero.getByRole("listitem")).toHaveCount(2);
  await expect(hero.getByRole("listitem", { name: "USD Cash", exact: true })).toHaveCount(0);
  await expect(hero.getByRole("listitem", { name: "THB Cash", exact: true })).toContainText(
    "1,200",
  );
  if (info.project.name.includes("mobile")) await page.setViewportSize({ width: 320, height: 844 });
  const cards = hero.getByRole("listitem");
  const first = (await cards.nth(0).boundingBox())!;
  const second = (await cards.nth(1).boundingBox())!;
  expect(Math.abs(first.y - second.y)).toBeLessThan(2);
  expect(second.x).toBeGreaterThan(first.x);
  await hero.screenshot({ path: info.outputPath("nonzero-account-links.png") });
  await hero.getByRole("link", { name: "THB Cash — View transactions", exact: true }).click();
  await expect.poll(() => new URL(page.url()).searchParams.get("account")).toBe(ids.THB);
  await expect(page.locator('select[name="account"]')).toHaveValue(ids.THB);
  await expect(
    page.getByText("THB account entry", { exact: true }).filter({ visible: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Other account entry", { exact: true }).filter({ visible: true }),
  ).toHaveCount(0);
  await expect(
    page.getByText("USD expense", { exact: true }).filter({ visible: true }),
  ).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
