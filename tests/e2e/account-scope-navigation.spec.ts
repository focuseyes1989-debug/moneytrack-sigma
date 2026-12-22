import { test, expect } from "@playwright/test";
import { signUpAndSignIn } from "./helpers";

test("Overview carries shop and account scope into Transactions on desktop and phone", async ({
  page,
}, info) => {
  await signUpAndSignIn(page);
  const origin = new URL(page.url()).origin;
  const response = await page.request.post("/api/settings/accounts", {
    headers: { origin },
    data: {
      name: "Service cash",
      shop: "Service",
      currency: "THB",
      type: "CASH",
      openingBalance: "100",
    },
  });
  expect(response.status()).toBe(201);
  const { id } = await response.json();
  const mobile = info.project.name === "mobile-chromium";
  for (const query of [`shop=Service&account=${id}`, "shop=Service", ""]) {
    await page.goto(`/dashboard?${query}`);
    await page.addStyleTag({ content: "nextjs-portal {display:none !important;}" });
    const link = page
      .getByRole("link", { name: "Transactions", exact: true })
      .filter({ visible: true });
    await expect(link).toHaveCount(1);
    if (mobile)
      await expect(
        page
          .getByRole("navigation", { name: "MoneyTrack", exact: true })
          .getByRole("link", { name: "Transactions", exact: true }),
      ).toBeVisible();
    await link.click();
    await expect(page).toHaveURL(/\/transactions/);
    const url = new URL(page.url());
    expect(url.searchParams.get("shop")).toBe(query ? "Service" : null);
    expect(url.searchParams.get("account")).toBe(query.includes("account=") ? id : null);
    const nav = page.getByRole("navigation", { name: "Transaction accounts", exact: true });
    await expect(nav.getByRole("combobox", { name: "Choose account", exact: true })).toHaveValue(
      query.includes("account=") ? id : "",
    );
  }
});
