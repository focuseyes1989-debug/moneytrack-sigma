import { test, expect } from "@playwright/test";
import { signUpAndSignIn } from "./helpers";

test("compact header keeps language and icon controls usable", async ({ page }, info) => {
  await signUpAndSignIn(page);
  await page.goto("/settings");
  await page.addStyleTag({ content: "nextjs-portal {display:none !important;}" });
  const mobile = info.project.name === "mobile-chromium";
  await expect(
    page.getByText("Manage your profile, money and security.", { exact: true }),
  ).toHaveCount(0);
  if (mobile) await page.getByRole("button", { name: "Menu", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "MM", exact: true }).filter({ visible: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "EN", exact: true }).filter({ visible: true }),
  ).toBeVisible();
  await page.screenshot({ path: info.outputPath("compact-controls.png") });
  await page
    .getByRole("button", { name: "Switch appearance", exact: true })
    .filter({ visible: true })
    .click();
  if (mobile) {
    await expect(
      page.getByRole("button", { name: "EN", exact: true }).filter({ visible: true }),
    ).toHaveCount(0);
    await page.getByRole("button", { name: "Menu", exact: true }).click();
  }
  await page.getByRole("button", { name: "MM", exact: true }).filter({ visible: true }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "my");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
