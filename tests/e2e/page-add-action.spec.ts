import { test, expect } from "@playwright/test";
import { signUpAndSignIn } from "./helpers";

test("shared plus opens the page's category/budget form and restores transaction actions on other pages", async ({
  page,
}, info) => {
  test.setTimeout(240000);
  await signUpAndSignIn(page);
  await page.addStyleTag({ content: "nextjs-portal {display:none !important;}" });
  const mobile = info.project.name === "mobile-chromium";
  const plus = () =>
    mobile
      ? page.getByRole("navigation", { name: "MoneyTrack", exact: true }).getByRole("button")
      : page.locator("[data-quick-add]");
  for (const [path, label, heading] of [
    ["/categories", "New category", "New category"],
    ["/budgets", "New budget", "New budget"],
    ["/transactions", "Add transaction", "Add transaction"],
    ["/reports", "Add transaction", "Add transaction"],
  ]) {
    if (mobile) {
      const names: Record<string, string> = {
        "/categories": "Categories",
        "/budgets": "Budgets",
        "/transactions": "Transactions",
        "/reports": "Reports",
      };
      await page
        .getByRole("navigation", { name: "MoneyTrack", exact: true })
        .getByRole("link", { name: names[path], exact: true })
        .click();
    } else
      await page
        .getByRole("link", {
          name:
            path === "/categories"
              ? "Categories"
              : path === "/budgets"
                ? "Budgets"
                : path === "/transactions"
                  ? "Transactions"
                  : "Reports",
          exact: true,
        })
        .filter({ visible: true })
        .first()
        .click();
    await expect(page).toHaveURL(new RegExp(`${path}$`));
    await expect(plus()).toHaveAttribute("aria-label", label);
    await plus().click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    if (path === "/categories" || path === "/budgets") {
      await expect(dialog.getByRole("heading", { name: heading, exact: true })).toBeVisible();
      await expect(dialog.getByRole("button", { name: "Add income", exact: true })).toHaveCount(0);
      await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
    } else {
      await expect(dialog.getByRole("button", { name: "Add income", exact: true })).toBeVisible();
      await page.keyboard.press("Escape");
    }
    await expect(dialog).toBeHidden();
  }
});
