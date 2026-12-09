import { test, expect } from "@playwright/test";
import { formatInTimeZone } from "date-fns-tz";
import { signUpAndSignIn } from "./helpers";

for (const view of ["reports", "overview"] as const) {
  test(`${view} tooltips remain readable on narrow touch screens`, async ({ page }, info) => {
    test.setTimeout(180000);
    await signUpAndSignIn(page);
    const origin = new URL(page.url()).origin;
    const accounts = await (await page.request.get("/api/settings/accounts")).json();
    const categories = (await (await page.request.get("/api/categories")).json()).categories;
    for (const [kind, name, amount] of [
      ["INCOME", "Salary", "1000000"],
      ["EXPENSE", "Food", "122000"],
      ["EXPENSE", "Transport", "45000"],
    ]) {
      const response = await page.request.post("/api/transactions", {
        headers: { origin },
        data: {
          kind,
          amount,
          currency: "MMK",
          accountId: accounts[0].id,
          categoryId: categories.find((c: { name: string }) => c.name === name).id,
          date: formatInTimeZone(new Date(), "Asia/Yangon", "yyyy-MM-dd"),
          requestKey: crypto.randomUUID(),
        },
      });
      expect(response.status()).toBe(201);
    }
    await page.goto(view === "reports" ? "/reports" : "/dashboard");
    if (view === "overview")
      await expect(page.getByRole("heading", { name: "Quick actions", exact: true })).toHaveCount(
        0,
      );

    for (const width of [390, 320]) {
      await page.setViewportSize({ width, height: 844 });
      for (const dark of [false, true]) {
        await page.evaluate(
          (value) => document.documentElement.classList.toggle("dark", value),
          dark,
        );
        const charts =
          view === "reports"
            ? page.locator(".report-chart-grid > section")
            : page.getByRole("region", { name: "Overview charts", exact: true }).locator("section");
        const count = view === "reports" ? 4 : 2;
        await expect(charts).toHaveCount(count);
        for (let index = 0; index < count; index++) {
          const chart = charts.nth(index);
          const surface = chart.locator(".recharts-wrapper > svg.recharts-surface").first();
          await surface.scrollIntoViewIfNeeded();
          await surface.evaluate((el) => el.scrollIntoView({ block: "center" }));
          const box = (await surface.boundingBox())!;
          const x =
            view === "reports"
              ? box.x + box.width * (index === 1 ? 0.8 : 0.55)
              : index === 1
                ? box.x + box.width / 2 + box.height * 0.38
                : box.x + box.width * 0.95;
          const y = box.y + box.height * (view === "overview" && index === 1 ? 0.5 : 0.45);
          await page.touchscreen.tap(x, y);
          const tip = chart.locator(".recharts-tooltip-wrapper");
          await expect(tip).toBeVisible();
          expect(
            await chart
              .locator(":focus")
              .evaluateAll((elements) =>
                elements.every((el) => getComputedStyle(el).outlineStyle === "none"),
              ),
          ).toBe(true);
          const panel = tip.locator(":scope > div");
          await expect(panel).toHaveCSS(
            "background-color",
            dark ? "rgb(24, 24, 27)" : "rgb(255, 255, 255)",
          );
          if (view === "overview")
            await expect(panel).toContainText(index === 0 ? "167,000" : "122,000");
          const tipBox = (await panel.boundingBox())!;
          expect(tipBox.x).toBeGreaterThanOrEqual(0);
          expect(tipBox.x + tipBox.width).toBeLessThanOrEqual(width + 1);
          for (const row of await panel.locator("dl > div").all()) {
            const label = (await row.locator("dt").boundingBox())!;
            const value = (await row.locator("dd").boundingBox())!;
            expect(
              label.x + label.width <= value.x + 1 || label.y + label.height <= value.y + 1,
            ).toBe(true);
          }
          await chart.screenshot({
            path: info.outputPath(`tooltip-${width}-${dark ? "dark" : "light"}-${index}.png`),
          });
          await page.touchscreen.tap(5, 5);
          await expect(tip).toBeHidden();
          await page.touchscreen.tap(x, y);
          await expect(tip).toBeVisible();
          await page.keyboard.press("Escape");
          await expect(tip).toBeHidden();
          await page.touchscreen.tap(x, y);
          await expect(tip).toBeVisible();
          await page.evaluate(() => window.scrollBy(0, 40));
          await expect(tip).toBeHidden();
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
          true,
        );
      }
    }
  });
}
