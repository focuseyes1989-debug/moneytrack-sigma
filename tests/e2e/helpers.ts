import { expect, type Page } from "@playwright/test";
import { testMailKey } from "../../scripts/test-mail";
const password = "E2e-only-password-2026!";
export async function signUpAndSignIn(page: Page) {
  const email = `e2e-${crypto.randomUUID()}@example.test`;
  await page.addInitScript(() => localStorage.setItem("moneytrack-language", "en"));
  await page.goto("/register");
  await page.getByLabel("Name", { exact: true }).fill("Quality Test");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByLabel("Confirm password", { exact: true }).fill(password);
  const registration = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/auth/register") && response.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Create account", exact: true }).click();
  expect((await registration).status()).toBe(202);
  const origin = new URL(page.url()),
    mailOrigin = `http://127.0.0.1:${Number(origin.port) + 1}`;
  let link = "";
  await expect
    .poll(async () => {
      const response = await page.request.get(
        `${mailOrigin}/inbox?to=${encodeURIComponent(email)}`,
        { headers: { authorization: `Bearer ${testMailKey}` } },
      );
      const inbox = (await response.json()) as { emails: Array<{ text: string }> };
      link =
        inbox.emails.at(-1)?.text.match(/http:\/\/127\.0\.0\.1:\d+\/verify-email#[^\s]+/)?.[0] ??
        "";
      return link;
    })
    .not.toBe("");
  await page.goto(link);
  await page.getByRole("button", { name: "Verify email", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Email verified");
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard(?:\?|$)/);
  await expect(
    page.getByRole("heading", { name: "This month · Income", exact: true }).first(),
  ).toBeVisible();
  return email;
}
export async function addEntry(
  page: Page,
  type: "INCOME" | "EXPENSE",
  amount: string,
  note: string,
) {
  await page.goto(`/transactions/new?type=${type}`);
  await page.getByLabel("Amount", { exact: true }).fill(amount);
  const category = type === "INCOME" ? "Salary" : "Food";
  const option = page
    .getByLabel("Category", { exact: true })
    .getByRole("option", { name: new RegExp(category) });
  await page
    .getByLabel("Category", { exact: true })
    .selectOption((await option.getAttribute("value")) ?? "");
  await page.getByLabel("Note", { exact: true }).fill(note);
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page).toHaveURL(/\/transactions\/[^/?]+/);
  await expect(
    page.getByRole("heading", { name: "Transaction details", exact: true }),
  ).toBeVisible();
  await page.goto("/transactions");
  await expect(page.getByRole("heading", { name: "Transactions", exact: true })).toBeVisible();
}
