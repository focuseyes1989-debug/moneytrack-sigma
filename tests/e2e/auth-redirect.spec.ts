import { test, expect } from "@playwright/test";
import { signUpAndSignIn } from "./helpers";

test("protected route and logout keep the configured canonical origin", async ({
  page,
  baseURL,
}) => {
  await page.goto("/dashboard");
  await expect(page).toHaveURL(`${baseURL}/login?callbackUrl=%2Fdashboard`);
  await signUpAndSignIn(page);
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page).toHaveURL(`${baseURL}/login`);
  await page.goto("/dashboard");
  await expect(page).toHaveURL(`${baseURL}/login?callbackUrl=%2Fdashboard`);
});
