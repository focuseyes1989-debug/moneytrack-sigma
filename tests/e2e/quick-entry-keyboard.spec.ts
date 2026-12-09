import { test, expect } from "@playwright/test";
import { signUpAndSignIn } from "./helpers";

test("quick income expense and transfer actions stay above the phone keyboard", async ({
  page,
}, info) => {
  test.setTimeout(180000);
  await signUpAndSignIn(page);
  const origin = new URL(page.url()).origin;
  const account = await page.request.post("/api/settings/accounts", {
    headers: { origin },
    data: { name: "Second cash", type: "CASH", currency: "MMK", openingBalance: "0" },
  });
  expect(account.status()).toBe(201);
  await page.reload();
  await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
  const keyboard = async (height: number, offsetTop = 0) =>
    page.evaluate(
      ({ height, offsetTop }) => {
        Object.defineProperties(window.visualViewport!, {
          height: { configurable: true, value: innerHeight - height },
          offsetTop: { configurable: true, value: offsetTop },
          scale: { configurable: true, value: 1 },
        });
        window.visualViewport!.dispatchEvent(new Event("resize"));
      },
      { height, offsetTop },
    );
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 640 });
    for (const [label, amount] of [
      ["Add income", "100"],
      ["Add expense", "25"],
      ["Transfer", "10"],
    ]) {
      await page.getByRole("button", { name: "Add transaction", exact: true }).tap();
      await page.getByRole("dialog").getByRole("button", { name: label, exact: true }).tap();
      const entry = page.getByRole("dialog", { name: label, exact: true });
      await expect(entry).toBeVisible();
      if (label !== "Transfer") {
        const category = entry.getByRole("combobox", { name: "Category", exact: true });
        await category.selectOption(
          (await category
            .getByRole("option", { name: label === "Add income" ? /Salary/ : /Food/ })
            .getAttribute("value"))!,
        );
      }
      await entry.locator('input[name="amount"]').fill(amount);
      const note = entry.locator('textarea[name="note"]');
      await note.fill("Keyboard flow test");
      await keyboard(280, 24);
      await expect
        .poll(async () => {
          const box = (await entry.boundingBox())!;
          return Math.round(box.y + box.height);
        })
        .toBe(372);
      const save = entry.getByRole("button", { name: "Save entry", exact: true });
      const cancel = entry.getByRole("button", { name: "Cancel", exact: true });
      expect(
        (await save.boundingBox())!.y + (await save.boundingBox())!.height,
      ).toBeLessThanOrEqual(384);
      await expect(cancel).toBeVisible();
      const fields = entry.locator("[data-entry-scroll]");
      await expect
        .poll(async () => {
          const field = (await note.boundingBox())!;
          const bounds = (await fields.boundingBox())!;
          return field.y >= bounds.y && field.y + field.height <= bounds.y + bounds.height;
        })
        .toBe(true);
      const y = (await save.boundingBox())!.y;
      await fields.evaluate((node) => {
        node.scrollTop = 0;
      });
      expect(Math.abs((await save.boundingBox())!.y - y)).toBeLessThan(2);
      await entry.screenshot({
        path: info.outputPath(`${label.replaceAll(" ", "-")}-${width}-keyboard.png`),
      });
      await save.tap();
      await expect(entry).toBeHidden();
      await keyboard(0);
    }
  }
  const accounts = await (await page.request.get("/api/settings/accounts")).json();
  expect(accounts.find((row: { name: string }) => row.name === "Main Account").balance).toBe(
    "130.00",
  );
  expect(accounts.find((row: { name: string }) => row.name === "Second cash").balance).toBe(
    "20.00",
  );
});
