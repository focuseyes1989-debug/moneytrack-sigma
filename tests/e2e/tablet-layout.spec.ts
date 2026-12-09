import { test, expect } from "@playwright/test";
import { signUpAndSignIn } from "./helpers";

test("tablet portrait and landscape layouts keep navigation, cards, pickers and keyboard actions usable", async ({
  page,
}, info) => {
  test.setTimeout(300000);
  await signUpAndSignIn(page);
  const origin = new URL(page.url()).origin;
  const account = (await (await page.request.get("/api/settings/accounts")).json())[0];
  const categories = (await (await page.request.get("/api/categories")).json()).categories;
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Yangon",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const post = async (path: string, data: unknown) => {
    const r = await page.request.post(path, { headers: { origin }, data });
    expect(r.status()).toBe(201);
    return r.json();
  };
  for (const kind of ["INCOME", "EXPENSE"])
    await post("/api/transactions", {
      kind,
      accountId: account.id,
      categoryId: categories.find((c: { type: string }) => c.type === kind).id,
      currency: "MMK",
      amount: kind === "INCOME" ? "10000" : "1500",
      date: today,
      requestKey: crypto.randomUUID(),
    });
  await post("/api/budgets", {
    period: "MONTHLY",
    amount: "2000",
    currency: "MMK",
    startDate: today.slice(0, 7) + "-01",
  });
  await post("/api/debts", {
    type: "PAYABLE",
    person: "Tablet loan",
    currency: "MMK",
    amount: "500",
    date: today,
    requestKey: crypto.randomUUID(),
  });
  const keyboard = async (gap: number) =>
    page.evaluate((value) => {
      Object.defineProperties(window.visualViewport!, {
        height: { configurable: true, value: innerHeight - value },
        offsetTop: { configurable: true, value: 0 },
        scale: { configurable: true, value: 1 },
      });
      window.visualViewport!.dispatchEvent(new Event("resize"));
    }, gap);
  for (const [width, height] of [
    [768, 1024],
    [820, 1180],
    [1024, 768],
    [1180, 820],
  ]) {
    await page.setViewportSize({ width, height });
    await keyboard(0);
    for (const path of [
      "/dashboard",
      "/transactions",
      "/categories",
      "/budgets",
      "/reports",
      "/debts",
      "/settings/accounts",
    ]) {
      await page.goto(path);
      const menu = page.getByRole("button", { name: "Menu", exact: true });
      await expect(menu).toBeVisible();
      await expect(page.locator(".mobile-bottom-nav")).toBeHidden();
      expect((await page.locator(".app-topbar").boundingBox())!.height).toBeLessThanOrEqual(140);
      await expect
        .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
        .toBe(true);
      if (path === "/transactions") {
        if (width < 1024) {
          await expect(page.getByRole("table")).toBeHidden();
          await expect(
            page
              .locator("main ul")
              .filter({ has: page.locator('a[href^="/transactions/"]') })
              .first(),
          ).toBeVisible();
        } else await expect(page.getByRole("table")).toBeVisible();
      }
      if (path === "/settings/accounts") {
        const tabs = page.getByRole("navigation", { name: "Settings sections", exact: true });
        expect(await tabs.evaluate((el) => getComputedStyle(el).display)).toBe("flex");
      }
      if (path === "/dashboard")
        await page.screenshot({ path: info.outputPath(`overview-${width}.png`) });
    }
    // Searchable selectors on a touch tablet use a sheet without opening the keyboard automatically.
    await page.goto("/transactions/new?type=EXPENSE");
    const pickerControl = page.getByRole("combobox", { name: "Category", exact: true });
    await pickerControl.click();
    const picker = page.locator("dialog[data-combo-box-picker][open]");
    await expect(picker).toBeVisible();
    expect(await page.evaluate(() => document.activeElement?.tagName === "INPUT")).toBe(false);
    const pickerBox = (await picker.boundingBox())!;
    expect(pickerBox.x).toBeGreaterThanOrEqual(0);
    expect(pickerBox.y + pickerBox.height).toBeLessThanOrEqual(height);
    const search = picker.getByRole("searchbox", { name: "Search options", exact: true });
    await expect(search).toBeVisible();
    await search.fill("Food");
    await keyboard(280);
    await expect
      .poll(async () => {
        const box = (await picker.boundingBox())!;
        return box.y + box.height <= height - 280;
      })
      .toBe(true);
    await expect(search).toBeVisible();
    await keyboard(0);
    await picker.getByRole("button", { name: "Close", exact: true }).click();
    const actions = page.locator("[data-transaction-actions]");
    await expect(actions.getByRole("button", { name: "Save", exact: true })).toBeInViewport();
    await page.getByLabel("Amount", { exact: true }).focus();
    await keyboard(280);
    await expect
      .poll(async () =>
        Math.round((await actions.boundingBox())!.y + (await actions.boundingBox())!.height),
      )
      .toBe(height - 280);
    await page.screenshot({ path: info.outputPath(`form-keyboard-${width}.png`) });
    await keyboard(0);
    await actions.getByRole("link", { name: "Cancel", exact: true }).click();
    await page.goto("/dashboard");
    await page
      .getByRole("button", { name: "Add transaction", exact: true })
      .filter({ visible: true })
      .click();
    await page.getByRole("dialog").getByRole("button", { name: "Add income", exact: true }).click();
    const entry = page.getByRole("dialog", { name: "Add income", exact: true });
    await entry.locator('input[name="amount"]').focus();
    await keyboard(280);
    await expect
      .poll(async () => {
        const box = (await entry.boundingBox())!;
        return box.y + box.height <= height - 280;
      })
      .toBe(true);
    await expect(entry.getByRole("button", { name: "Save entry", exact: true })).toBeVisible();
    await keyboard(0);
    await entry.getByRole("button", { name: "Cancel", exact: true }).click();
  }
});
