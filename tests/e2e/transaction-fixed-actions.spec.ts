import { test, expect } from "@playwright/test";
import { signUpAndSignIn } from "./helpers";

test("new and edit transaction actions stay visible while the phone page scrolls", async ({
  page,
}, info) => {
  await signUpAndSignIn(page);
  const checkActions = async (name: string) => {
    for (const width of [390, 320]) {
      await page.setViewportSize({ width, height: 640 });
      await page.evaluate(() => window.scrollTo(0, 0));
      const actions = page.locator("[data-transaction-actions]");
      for (const label of ["Save", "Save & add another"])
        await expect(actions.getByRole("button", { name: label, exact: true })).toBeInViewport();
      await expect(actions.getByRole("link", { name: "Cancel", exact: true })).toBeInViewport();
      const before = (await actions.boundingBox())!;
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      const after = (await actions.boundingBox())!;
      expect(Math.abs(before.y - after.y)).toBeLessThan(2);
      expect(after.x + after.width).toBeLessThanOrEqual(width);
      await expect(page.getByLabel("Repeat this transaction", { exact: true })).toBeInViewport();
      const fab = (await page
        .getByRole("button", { name: "Add transaction", exact: true })
        .boundingBox())!;
      expect(fab.y >= after.y + after.height || fab.y + fab.height <= after.y).toBe(true);
      await page.screenshot({ path: info.outputPath(`${name}-${width}.png`) });
      const amount = page.getByLabel("Amount", { exact: true });
      await amount.focus();
      const keyboard = async (height: number, offsetTop = 0) =>
        page.evaluate(
          ({ height, offsetTop }) => {
            const viewport = window.visualViewport!;
            Object.defineProperties(viewport, {
              height: { configurable: true, value: innerHeight - height },
              offsetTop: { configurable: true, value: offsetTop },
              scale: { configurable: true, value: 1 },
            });
            viewport.dispatchEvent(new Event("resize"));
          },
          { height, offsetTop },
        );
      await keyboard(280);
      await expect
        .poll(async () => {
          const box = (await actions.boundingBox())!;
          return Math.round(box.y + box.height);
        })
        .toBe(360);
      for (const label of ["Save", "Save & add another"])
        await expect(actions.getByRole("button", { name: label, exact: true })).toBeVisible();
      await expect
        .poll(
          async () =>
            (await amount.boundingBox())!.y + (await amount.boundingBox())!.height <=
            (await actions.boundingBox())!.y,
        )
        .toBe(true);
      await keyboard(280, 24);
      await expect
        .poll(
          async () =>
            (await amount.boundingBox())!.y >=
            (await page.locator(".app-topbar").boundingBox())!.height,
        )
        .toBe(true);
      await expect
        .poll(async () => {
          const box = (await actions.boundingBox())!;
          return Math.round(box.y + box.height);
        })
        .toBe(384);
      await page.screenshot({ path: info.outputPath(`${name}-${width}-keyboard.png`) });
      await keyboard(0);
      await expect
        .poll(async () => {
          const box = (await actions.boundingBox())!;
          return Math.round(box.y + box.height);
        })
        .toBe(568);
    }
  };
  await page.goto("/transactions/new?type=INCOME");
  await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
  await checkActions("new");
  await page.getByLabel("Amount", { exact: true }).fill("100");
  const category = page.locator('select[aria-label="Category"]');
  await category.selectOption(
    (await category.getByRole("option", { name: /Salary/ }).getAttribute("value"))!,
  );
  await page.getByRole("button", { name: "Save", exact: true }).tap();
  await expect(page).toHaveURL(/\/transactions\/[^/?]+\?saved=1$/);
  await page.evaluate(() => document.documentElement.classList.add("dark"));
  await checkActions("edit");
  await page.getByLabel("Amount", { exact: true }).fill("125");
  await page.getByRole("button", { name: "Save & add another", exact: true }).tap();
  await expect(page).toHaveURL(/\/transactions\/new\?type=INCOME$/);
  const accounts = await (await page.request.get("/api/settings/accounts")).json();
  expect(accounts[0].balance).toBe("125.00");
  await page.getByRole("link", { name: "Cancel", exact: true }).tap();
  await expect(page).toHaveURL(/\/transactions$/);
});
