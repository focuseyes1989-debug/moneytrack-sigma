import { test, expect } from "@playwright/test";
import { signUpAndSignIn } from "./helpers";

test("many accounts remain searchable and selected tabs stay visible", async ({ page }, info) => {
  await signUpAndSignIn(page);
  const origin = new URL(page.url()).origin;
  for (let i = 0; i < 10; i++) {
    const response = await page.request.post("/api/settings/accounts", {
      headers: { origin },
      data: {
        name: `Business account number ${i}`,
        type: "BANK",
        currency: "MMK",
        openingBalance: "100",
      },
    });
    expect(response.status()).toBe(201);
  }
  for (const path of ["/dashboard", "/transactions"]) {
    await page.goto(path);
    await page.addStyleTag({ content: "nextjs-portal {display:none !important;}" });
    const nav = page.getByRole("navigation", {
      name: path === "/dashboard" ? "Overview accounts" : "Transaction accounts",
    });
    await nav.getByRole("combobox", { name: "Choose account" }).click();
    const picker = page.getByRole("dialog", { name: "Choose account" });
    await picker.getByRole("searchbox").fill("number 9");
    await expect(picker.getByRole("option")).toHaveCount(1);
    await picker.getByRole("option").click();
    await expect(page).toHaveURL(/account=/);
    const active = nav.locator('a[aria-current="page"]');
    await expect(active).toContainText("Business account number 9");
    await expect
      .poll(async () =>
        active.evaluate((node) => {
          const bounds = node.getBoundingClientRect();
          const parent = node.parentElement!.parentElement!.getBoundingClientRect();
          return bounds.left >= parent.left - 1 && bounds.right <= parent.right + 1;
        }),
      )
      .toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await nav.screenshot({ path: info.outputPath(path.slice(1) + "-accounts.png") });
  }
});
