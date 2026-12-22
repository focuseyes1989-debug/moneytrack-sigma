import { test, expect } from "@playwright/test";
import { signUpAndSignIn } from "./helpers";

test("unused default category can be deleted through the confirmation dialog", async ({ page }) => {
  test.setTimeout(180000);
  await signUpAndSignIn(page);
  await page.goto("/categories");
  await page.addStyleTag({ content: "nextjs-portal {display:none !important;}" });
  const food = page
    .getByRole("listitem")
    .filter({ has: page.getByRole("heading", { name: "Food", exact: true }) });
  await expect(food).toContainText("Default");
  const remove = food.getByRole("button", { name: "Delete", exact: true });
  await expect(remove).toBeEnabled();
  await remove.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Permanently delete this unused category?");
  await dialog.getByRole("button", { name: "Confirm", exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(food).toHaveCount(0);
  await page.reload();
  await expect(food).toHaveCount(0);
  const categories = (await (await page.request.get("/api/categories")).json()).categories;
  expect(categories.some((row: { name: string }) => row.name === "Food")).toBe(false);
});
