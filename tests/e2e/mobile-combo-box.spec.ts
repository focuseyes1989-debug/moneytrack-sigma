import { test, expect } from "@playwright/test";
import { signUpAndSignIn } from "./helpers";

test("mobile pickers are compact, searchable and save native form values", async ({
  page,
}, info) => {
  test.skip(!info.project.name.includes("mobile"), "Touch picker flow");
  test.setTimeout(180000);
  await signUpAndSignIn(page);
  await page.goto("/transactions/new?type=EXPENSE");
  await page.setViewportSize({ width: 390, height: 844 });
  const currency = page.getByLabel("Currency", { exact: true });
  await currency.tap();
  let picker = page.getByRole("dialog", { name: "Currency", exact: true });
  await expect(picker).toBeVisible();
  await expect(picker.getByRole("option", { selected: true })).toContainText("MMK");
  await picker.screenshot({ path: info.outputPath("currency-light.png") });
  await page.touchscreen.tap(5, 5);
  await expect(picker).toBeHidden();
  await expect(currency).toHaveValue("MMK");
  await currency.tap();
  await expect(picker).toBeVisible();
  await picker.getByRole("option", { name: /THB/ }).click();
  await expect(picker).toBeHidden();
  await expect(currency).toHaveValue("THB");
  await expect(page.getByLabel("Account", { exact: true }).locator("option:checked")).toContainText(
    "THB Cash",
  );
  await page.getByLabel("Category", { exact: true }).tap();
  picker = page.getByRole("dialog", { name: "Category", exact: true });
  await picker.getByRole("searchbox", { name: "Search options" }).fill("Food");
  await expect(picker.getByRole("option")).toHaveCount(1);
  await picker.screenshot({ path: info.outputPath("category-search.png") });
  await picker.getByRole("option", { name: /Food/ }).click();
  await page.getByLabel("Amount", { exact: true }).fill("500");
  await page.getByLabel("Note", { exact: true }).fill("Mobile picker test");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page).toHaveURL(/\/transactions\/[^/?]+\?saved=1$/);
  await page.goto("/transactions");
  const filters = page
    .locator("details")
    .filter({ has: page.locator('select[name="currency"]') })
    .first();
  if (!(await filters.getAttribute("open"))) await filters.locator(":scope > summary").click();
  await page.locator('select[name="currency"]').tap();
  picker = page.getByRole("dialog", { name: "Currency", exact: true });
  await picker.getByRole("option", { name: /THB/ }).click();
  await expect(page).toHaveURL(/currency=THB/);
  await expect(
    page.getByText("Mobile picker test", { exact: true }).filter({ visible: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Add transaction", exact: true }).tap();
  await page.getByRole("dialog").getByRole("button", { name: "Add income", exact: true }).click();
  const entry = page.getByRole("dialog", { name: "Add income", exact: true });
  await expect(entry).toBeVisible();
  await page.setViewportSize({ width: 320, height: 640 });
  const save = entry.getByRole("button", { name: "Save entry", exact: true });
  const cancel = entry.getByRole("button", { name: "Cancel", exact: true });
  await expect(save).toBeInViewport();
  await expect(cancel).toBeInViewport();
  const footerTop = (await save.boundingBox())!.y;
  const fields = entry.locator("[data-entry-scroll]");
  expect(await fields.evaluate((node) => node.scrollHeight > node.clientHeight)).toBe(true);
  await fields.evaluate((node) => {
    node.scrollTop = node.scrollHeight;
  });
  await expect(save).toBeInViewport();
  expect(Math.abs((await save.boundingBox())!.y - footerTop)).toBeLessThan(2);
  await entry.screenshot({ path: info.outputPath("fixed-footer-320.png") });
  await fields.evaluate((node) => {
    node.scrollTop = 0;
  });
  await page.evaluate(() => document.documentElement.classList.add("dark"));
  await entry.getByLabel("Currency", { exact: true }).tap();
  picker = page.getByRole("dialog", { name: "Currency", exact: true });
  await expect(picker).toBeVisible();
  const box = (await picker.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(320);
  await picker.screenshot({ path: info.outputPath("nested-currency-dark-320.png") });
  await picker.getByRole("option", { name: /USD/ }).click();
  await expect(entry).toBeVisible();
  await expect(entry.getByLabel("Currency", { exact: true })).toHaveValue("USD");
  await expect(
    entry.getByLabel("Account", { exact: true }).locator("option:checked"),
  ).toContainText("USD Cash");
  await entry.getByLabel("Currency", { exact: true }).tap();
  await page
    .getByRole("dialog", { name: "Currency", exact: true })
    .getByRole("button", { name: /Close/ })
    .click();
  await expect(entry).toBeVisible();
  await expect(entry.getByLabel("Currency", { exact: true })).toHaveValue("USD");
});

test("desktop pickers open by the field, search and save selections", async ({ page }, info) => {
  test.skip(info.project.name.includes("mobile"), "Desktop picker flow");
  await signUpAndSignIn(page);
  await page.goto("/transactions/new?type=EXPENSE");
  const category = page.locator('select[aria-label="Category"]');
  await category.click();
  const picker = page.getByRole("dialog", { name: "Category", exact: true });
  await expect(picker).toBeVisible();
  await picker.getByRole("searchbox", { name: "Search options" }).fill("Food");
  await expect(picker.getByRole("option")).toHaveCount(1);
  const fieldBox = (await category.boundingBox())!;
  const pickerBox = (await picker.boundingBox())!;
  expect(pickerBox.width).toBeLessThanOrEqual(400);
  expect(Math.abs(fieldBox.x - pickerBox.x)).toBeLessThan(2);
  expect(
    Math.min(
      Math.abs(pickerBox.y + pickerBox.height - fieldBox.y),
      Math.abs(pickerBox.y - fieldBox.y - fieldBox.height),
    ),
  ).toBeLessThan(10);
  await picker.screenshot({ path: info.outputPath("desktop-search-picker.png") });
  await picker.getByRole("option", { name: /Food/ }).click();
  await expect(picker).toBeHidden();
  await category.focus();
  await page.keyboard.press("ArrowDown");
  await expect(picker).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(picker).toBeHidden();
  await page.getByLabel("Amount", { exact: true }).fill("250");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page).toHaveURL(/\/transactions\/[^/?]+\?saved=1$/);
});
