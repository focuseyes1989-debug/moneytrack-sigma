import { test, expect } from "@playwright/test";
import { signUpAndSignIn } from "./helpers";

test("opening, selecting and cancelling date ranges keep the page scroll position", async ({
  page,
}, info) => {
  test.setTimeout(240000);
  await signUpAndSignIn(page);
  for (const path of ["/transactions", "/dashboard", "/reports"]) {
    await page.goto(path);
    await page.addStyleTag({
      content: "nextjs-portal { display:none !important; } main { min-height:2200px; }",
    });
    const filters = page.locator("summary").filter({ hasText: /^Filters/ });
    if (
      (await filters.count()) &&
      !(await filters.evaluate((el) => el.parentElement?.hasAttribute("open")))
    )
      await filters.click();
    const trigger = page.getByRole("button", { name: /^Date range/ }).first();
    await expect(trigger).toBeEnabled();
    await trigger.evaluate((el) =>
      window.scrollTo({
        top: Math.max(0, el.getBoundingClientRect().top + window.scrollY - 230),
        behavior: "instant",
      }),
    );
    const before = await page.evaluate(() => window.scrollY);
    await trigger.click();
    const calendar = page.getByRole("dialog", { name: "Date range", exact: true });
    await expect(calendar).toBeVisible();
    expect(Math.abs((await page.evaluate(() => window.scrollY)) - before)).toBeLessThan(5);
    if (info.project.name === "mobile-chromium") {
      await calendar.getByRole("combobox", { name: "Quick date ranges", exact: true }).click();
      await page
        .getByRole("dialog", { name: "Quick date ranges", exact: true })
        .getByRole("option", { name: "Yesterday", exact: true })
        .click();
    } else await calendar.getByRole("button", { name: "Yesterday", exact: true }).click();
    await expect(calendar).toBeHidden();
    await expect(page).toHaveURL(/[?&]from=/);
    await expect(trigger).toBeEnabled();
    expect(Math.abs((await page.evaluate(() => window.scrollY)) - before)).toBeLessThan(5);
    await trigger.click();
    await calendar.getByRole("button", { name: "Cancel", exact: true }).click();
    await expect(calendar).toBeHidden();
    expect(Math.abs((await page.evaluate(() => window.scrollY)) - before)).toBeLessThan(5);
  }
});
