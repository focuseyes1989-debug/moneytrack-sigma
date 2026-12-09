import { test, expect } from "@playwright/test";
import { signUpAndSignIn } from "./helpers";

test("phone bottom navigation has centered quick add and icon-only destinations", async ({
  page,
}, info) => {
  await signUpAndSignIn(page);
  await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 });
    const nav = page.getByRole("navigation", { name: "MoneyTrack", exact: true });
    await expect(nav).toBeInViewport();
    await expect(nav.getByRole("link")).toHaveCount(6);
    const add = nav.getByRole("button", { name: "Add transaction", exact: true });
    const box = (await add.boundingBox())!;
    expect(Math.abs(box.x + box.width / 2 - width / 2)).toBeLessThan(2);
    expect(
      await nav
        .locator("a > span")
        .evaluateAll((nodes) =>
          nodes.every(
            (node) =>
              getComputedStyle(node).position === "absolute" &&
              node.getBoundingClientRect().width <= 1,
          ),
        ),
    ).toBe(true);
    await page.screenshot({ path: info.outputPath(`bottom-nav-${width}.png`) });
    for (const [label, href] of [
      ["Transactions", "/transactions"],
      ["Categories", "/categories"],
      ["Budgets", "/budgets"],
      ["Reports", "/reports"],
      ["Debts", "/debts"],
      ["Overview", "/dashboard"],
    ]) {
      await nav.getByRole("link", { name: label, exact: true }).tap();
      await expect(page).toHaveURL(new RegExp(`${href}(?:\\?|$)`));
      await expect(nav.getByRole("link", { name: label, exact: true })).toHaveAttribute(
        "aria-current",
        "page",
      );
      for (const [inset, offsetTop] of [
        [280, 0],
        [280, 280],
        [0, 0],
      ]) {
        await page.evaluate(
          ({ value, offsetTop }) => {
            Object.defineProperties(window.visualViewport!, {
              height: { configurable: true, value: innerHeight - value },
              offsetTop: { configurable: true, value: offsetTop },
              scale: { configurable: true, value: 1 },
            });
            window.visualViewport!.dispatchEvent(new Event("resize"));
          },
          { value: inset, offsetTop },
        );
        if (inset) await expect(page.locator(".mobile-bottom-nav")).toBeHidden();
        else await expect(page.locator(".mobile-bottom-nav")).toBeInViewport();
      }
      if (label === "Debts") {
        await expect(nav.getByRole("link", { name: "Settings", exact: true })).toHaveCount(0);
        await page.getByRole("button", { name: "Menu", exact: true }).tap();
        const menu = page.getByRole("dialog");
        await menu.getByRole("link", { name: "Settings", exact: true }).tap();
        await expect(page).toHaveURL(/\/settings$/);
        await page.getByLabel("Name", { exact: true }).focus();
        await page.setViewportSize({ width, height: 544 });
        await expect(page.locator(".mobile-bottom-nav")).toBeHidden();
        await page.setViewportSize({ width, height: 844 });
        await expect(page.locator(".mobile-bottom-nav")).toBeInViewport();
      }
    }
    await add.tap();
    const chooser = page.getByRole("dialog");
    for (const label of ["Add income", "Add expense", "Transfer"])
      await expect(chooser.getByRole("button", { name: label, exact: true })).toBeVisible();
    await chooser.getByRole("button", { name: "Add income", exact: true }).tap();
    const entry = page.getByRole("dialog", { name: "Add income", exact: true });
    await expect(entry).toBeVisible();
    await entry.getByRole("button", { name: "Cancel", exact: true }).tap();
  }
});
