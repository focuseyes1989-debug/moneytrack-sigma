import { test, expect } from "@playwright/test";
import { signUpAndSignIn } from "./helpers";

test("date range presets use a compact mobile picker and apply immediately", async ({
  page,
}, info) => {
  test.setTimeout(180000);
  await signUpAndSignIn(page);
  await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
  for (const path of ["/transactions", "/dashboard", "/reports"]) {
    await page.goto(path);
    const filters = page.locator("summary").filter({ hasText: /^Filters/ });
    if (await filters.count()) {
      if (!(await filters.evaluate((el) => el.parentElement?.hasAttribute("open"))))
        await filters.click();
    }
    const trigger = page.getByRole("button", { name: /^Date range/ }).first();
    const ready = async () => {
      if (await filters.isVisible()) {
        if (!(await filters.evaluate((el) => el.parentElement?.hasAttribute("open"))))
          await filters.click();
      }
      await expect(trigger).toBeEnabled();
    };
    await trigger.click();
    const calendar = page.getByRole("dialog", { name: "Date range", exact: true });
    const mobile = info.project.name === "mobile-chromium";
    if (mobile) {
      const combo = calendar.getByRole("combobox", { name: "Quick date ranges", exact: true });
      await expect(combo).toBeVisible();
      await expect(calendar.getByRole("button", { name: "Today", exact: true })).toBeHidden();
      await combo.click();
      const picker = page.getByRole("dialog", { name: "Quick date ranges", exact: true });
      await expect(picker).toBeVisible();
      await picker.getByRole("option", { name: "Yesterday", exact: true }).click();
      await expect(calendar).toBeHidden();
      await expect(page).toHaveURL(/[?&]from=\d{4}-\d{2}-\d{2}/);
      await expect(trigger).toBeEnabled();
      const yesterday = new URL(page.url());
      expect(yesterday.searchParams.get("from")).toBe(yesterday.searchParams.get("to"));
      await trigger.click();
      await combo.click();
      await page
        .getByRole("dialog", { name: "Quick date ranges", exact: true })
        .getByRole("option", { name: "Last 7 days", exact: true })
        .click();
    } else {
      await expect(calendar.getByRole("combobox")).toBeHidden();
      for (const name of ["Today", "Yesterday"]) {
        await calendar.getByRole("button", { name, exact: true }).click();
        await expect(calendar).toBeHidden();
        await expect(trigger).toBeEnabled();
        await expect(page).toHaveURL(/[?&]from=\d{4}-\d{2}-\d{2}/);
        const selected = new URL(page.url());
        expect(selected.searchParams.get("from")).toBe(selected.searchParams.get("to"));
        await trigger.click();
      }
      await calendar.getByRole("button", { name: "Last 7 days", exact: true }).click();
    }
    await expect(calendar).toBeHidden();
    await expect(page).toHaveURL(/[?&]from=\d{4}-\d{2}-\d{2}/);
    await expect(trigger).toBeEnabled();
    const url = new URL(page.url());
    const start = Date.parse(url.searchParams.get("from")!);
    const end = Date.parse(url.searchParams.get("to")!);
    expect((end - start) / 86400000).toBe(6);
    if (!mobile) {
      const appliedUrl = page.url();
      await trigger.click();
      await expect(calendar.getByRole("grid")).toBeVisible();
      await calendar.getByRole("button", { name: "Cancel", exact: true }).click();
      expect(page.url()).toBe(appliedUrl);
    }
    if (mobile) {
      const appliedUrl = page.url();
      await trigger.click();
      const combo = calendar.getByRole("combobox", { name: "Quick date ranges", exact: true });
      await expect(combo).toHaveValue("last-7-days");
      await combo.click();
      await page
        .getByRole("dialog", { name: "Quick date ranges", exact: true })
        .getByRole("option", { name: "Custom range", exact: true })
        .click();
      await expect(calendar).toBeVisible();
      expect(page.url()).toBe(appliedUrl);
      await calendar.getByRole("button", { name: "Cancel", exact: true }).click();
    }
    // Every open starts a new two-click range, even with a previously applied range.
    const label = (iso: string) =>
      new Intl.DateTimeFormat("en-US", {
        dateStyle: "full",
        timeZone: "UTC",
      }).format(new Date(iso + "T12:00:00Z"));
    const endIso = url.searchParams.get("to")!;
    const firstIso = new Date(Date.parse(endIso) - 2 * 86400000).toISOString().slice(0, 10);
    await trigger.click();
    const beforeFirst = page.url();
    await calendar.getByRole("button", { name: label(endIso), exact: true }).click();
    await expect(calendar).toBeVisible();
    expect(page.url()).toBe(beforeFirst);
    await expect(calendar.getByRole("button", { name: "Apply range", exact: true })).toHaveCount(0);
    // Reverse order is normalized by the calendar.
    await calendar.getByRole("button", { name: label(firstIso), exact: true }).click();
    await expect(calendar).toBeHidden();
    await expect(page).toHaveURL(new RegExp("from=" + firstIso));
    await expect(page).toHaveURL(new RegExp("to=" + endIso));
    await expect(trigger).toBeEnabled();
    await trigger.click();
    await calendar.getByRole("button", { name: label(endIso), exact: true }).click();
    await expect(calendar).toBeVisible();
    await calendar.getByRole("button", { name: label(endIso), exact: true }).click();
    await expect(calendar).toBeHidden();
    await expect(page).toHaveURL(new RegExp("from=" + endIso));
    await expect(page).toHaveURL(new RegExp("to=" + endIso));
    await expect(trigger).toBeEnabled();
    // Cancel after the first date discards the incomplete draft.
    await trigger.click();
    const singleDayUrl = page.url();
    await calendar.getByRole("button", { name: label(endIso), exact: true }).click();
    await expect(calendar).toBeVisible();
    expect(page.url()).toBe(singleDayUrl);
    await calendar.getByRole("button", { name: "Cancel", exact: true }).click();
    expect(page.url()).toBe(singleDayUrl);
    // Reload and bare page entry both preserve the last committed range.
    await page.reload();
    await expect(page).toHaveURL(new RegExp("from=" + endIso));
    await page.goto(path);
    await expect(page).toHaveURL(new RegExp("from=" + endIso));
    await expect(page).toHaveURL(new RegExp("to=" + endIso));
    // Explicit links override the saved range.
    await page.goto(
      path +
        "?from=" +
        firstIso +
        "&to=" +
        firstIso +
        (path === "/transactions" ? "" : "&preset=custom"),
    );
    await expect(page).toHaveURL(new RegExp("from=" + firstIso));
    await page.goto(path);
    await expect(page).toHaveURL(new RegExp("from=" + endIso));
    // Reset/Clear must not resurrect a remembered date.
    await expect(trigger).toBeEnabled();
    if (path === "/transactions") {
      await page.getByRole("link", { name: "Clear", exact: true }).click();
    } else {
      await page
        .getByRole("button", { name: /^Date range/ })
        .first()
        .click();
      await calendar.getByRole("button", { name: "Reset", exact: true }).click();
    }
    await expect(page).not.toHaveURL(/[?&]from=/);
    await ready();
    if (path === "/transactions") {
      const cookie = (await page.context().cookies()).find(
        (item) => item.name.startsWith("moneytrack-range-") && item.name.endsWith("-transactions"),
      );
      expect(JSON.parse(decodeURIComponent(cookie!.value))).toEqual({});
    }
    await page.reload();
    await ready();
    await expect(page).not.toHaveURL(/[?&]from=/);
    await page.goto(path);
    if (path !== "/transactions")
      await expect(page).toHaveURL(
        new RegExp("preset=" + (path === "/dashboard" ? "all-time" : "this-month")),
      );
    await ready();
    await expect(page).not.toHaveURL(/[?&]from=/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  }
});
