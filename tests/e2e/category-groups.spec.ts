import { test, expect, type Locator } from "@playwright/test";
import { signUpAndSignIn } from "./helpers";

async function chooseRange(dialog: Locator, name: string, value: string) {
  const combo = dialog.getByRole("combobox", { name: "Quick date ranges", exact: true });
  if (await combo.isVisible()) await combo.selectOption(value);
  else await dialog.getByRole("button", { name, exact: true }).click();
}

test("category groups appear in entry pickers and group budgets; portrait pages keep bottom navigation contained", async ({
  page,
}, info) => {
  test.setTimeout(240000);
  await signUpAndSignIn(page);
  await page.goto("/settings/categories");
  await expect(page).toHaveURL(/\/categories$/);
  await page.getByRole("button", { name: "New category", exact: true }).click();
  let dialog = page.getByRole("dialog");
  await dialog.getByLabel("Name", { exact: true }).fill("E2E Fuel");
  await dialog.getByLabel("Hex color", { exact: true }).fill("#F97316");
  await dialog.locator("summary").filter({ hasText: "Choose an icon" }).click();
  await dialog.getByLabel("Icon group", { exact: true }).selectOption("transport");
  await dialog
    .getByRole("searchbox", { name: "Search icons or emoji", exact: true })
    .fill("petrol");
  const fuelIcon = dialog.getByRole("button", {
    name: "Petrol diesel gasoline motorcycle fuel",
    exact: true,
  });
  await fuelIcon.click();
  await expect(fuelIcon).toHaveAttribute("aria-pressed", "true");

  await dialog.getByRole("button", { name: "Save category", exact: true }).click();
  await expect(dialog).not.toBeVisible();
  const group = page
    .getByRole("listitem")
    .filter({ has: page.getByRole("heading", { name: "E2E Fuel", exact: true }) });
  await expect(group).toBeVisible();
  await group.getByRole("button", { name: "+ Add subcategory", exact: true }).click();
  dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel("Group (optional)", { exact: true })).toHaveValue(/.+/);
  const parent = await dialog.getByLabel("Group (optional)", { exact: true }).inputValue();
  await dialog.getByRole("button", { name: "Expense", exact: true }).click();
  await expect(dialog.getByLabel("Group (optional)", { exact: true })).toHaveValue(parent);
  await dialog.getByLabel("Name", { exact: true }).fill("Car");
  await dialog.locator("summary").filter({ hasText: "Choose an icon" }).click();
  await dialog.getByLabel("Icon group", { exact: true }).selectOption("emoji");
  await dialog
    .getByRole("searchbox", { name: "Search icons or emoji", exact: true })
    .fill("Car travel");
  await dialog.getByRole("button", { name: "Car travel emoji", exact: true }).click();

  await dialog.getByRole("button", { name: "Save category", exact: true }).click();
  await expect(dialog).not.toBeVisible();
  await expect(page.getByRole("heading", { name: /E2E Fuel →.*Car/ })).toBeVisible();
  await page.reload();
  const categoryChild = page.getByRole("heading", { name: /E2E Fuel →.*Car/ });
  await expect(categoryChild).toHaveCount(0);
  const groupToggle = group.getByRole("button", { name: "E2E Fuel", exact: true });
  await expect(groupToggle).toHaveAttribute("aria-expanded", "false");
  await groupToggle.click();
  await expect(categoryChild).toBeVisible();
  const cardGrid = group.locator(":scope > ul");
  const nestedCard = categoryChild.locator("xpath=ancestor::li[1]");
  const mainIcon = group.locator("span[style]").first();
  await expect
    .poll(async () => nestedCard.evaluate((element) => getComputedStyle(element).borderLeftColor))
    .toBe(await mainIcon.evaluate((element) => getComputedStyle(element).backgroundColor));

  for (const [width, columns] of [
    [1024, 3],
    [1280, 4],
    [390, 1],
  ]) {
    await page.setViewportSize({ width, height: 900 });
    await expect
      .poll(() =>
        cardGrid.evaluate(
          (element) => getComputedStyle(element).gridTemplateColumns.split(" ").length,
        ),
      )
      .toBe(columns);
    if (width === 1280)
      await page.screenshot({ path: info.outputPath("subcategory-desktop-grid.png") });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      .toBe(true);
  }
  await page.setViewportSize(
    info.project.name.includes("mobile")
      ? { width: 393, height: 851 }
      : { width: 1280, height: 720 },
  );

  await groupToggle.click();
  await expect(categoryChild).toHaveCount(0);
  const categorySearch = page.getByRole("searchbox", { name: "Search categories", exact: true });
  await categorySearch.fill("car");
  await expect(group).toBeVisible();
  await expect(categoryChild).toBeVisible();
  await expect(page.getByRole("heading", { name: "Food", exact: true })).toHaveCount(0);
  await expect(
    group.getByRole("button", { name: "Move earlier", exact: true }).first(),
  ).toBeDisabled();
  await categorySearch.fill("no-category-match-xyz");
  await expect(page.getByText("No matching categories.", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Clear search", exact: true }).click();
  await expect(categoryChild).toHaveCount(0);
  await group.getByRole("button", { name: "Move earlier", exact: true }).first().click();
  await expect(page.getByText("Category order saved.", { exact: true })).toBeVisible();
  await groupToggle.focus();
  await page.keyboard.press("Enter");
  await expect(categoryChild).toBeVisible();
  await groupToggle.click();
  await page.goto("/transactions/new?type=EXPENSE");
  await page.getByLabel("Amount", { exact: true }).fill("85");
  const picker = page.getByLabel("Category", { exact: true });
  const previousViewport = page.viewportSize()!;
  await page.setViewportSize({ width: 900, height: 1000 });
  const accountBounds = await page.getByLabel("Account", { exact: true }).boundingBox();
  const categoryBounds = await picker.boundingBox();
  expect(Math.abs(accountBounds!.y - categoryBounds!.y)).toBeLessThan(2);
  expect(Math.abs(accountBounds!.height - categoryBounds!.height)).toBeLessThan(2);
  await page.screenshot({ path: info.outputPath("transaction-form-aligned.png") });
  await page.setViewportSize(previousViewport);
  if (info.project.name.includes("mobile")) {
    const extras = page.locator("details").filter({ hasText: "Tags & attachment (optional)" });
    await expect(extras).toHaveAttribute("data-mobile-ready", "true");
    await expect(extras).not.toHaveAttribute("open");
    await extras.locator("summary").click();
    await expect(extras).toHaveAttribute("open");
    await extras.locator("summary").click();
  }

  await expect(page.getByLabel("Subcategory", { exact: true })).toHaveCount(0);
  await picker.selectOption(
    (await picker.getByRole("option", { name: /E2E Fuel/ }).getAttribute("value"))!,
  );
  const subcategory = page.getByLabel("Subcategory", { exact: true });
  await subcategory.selectOption(
    (await subcategory.getByRole("option", { name: /Car/ }).getAttribute("value"))!,
  );
  await page.getByLabel("Note", { exact: true }).fill("E2E grouped expense");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page).toHaveURL(/\/transactions\/[^/?]+/);
  await expect(
    page.getByLabel("Category", { exact: true }).getByRole("option", { selected: true }),
  ).toContainText("E2E Fuel");
  await expect(
    page.getByLabel("Subcategory", { exact: true }).getByRole("option", { selected: true }),
  ).toContainText("Car");
  await page.goto("/transactions");
  const filterPanel = page.locator("details").filter({ has: page.locator("form") });
  const openFilters = async () => {
    await expect(
      page.getByRole("button", { name: /^Date range/, includeHidden: true }),
    ).toBeEnabled();
    if (info.project.name.includes("mobile")) {
      await expect(filterPanel).toHaveAttribute("data-mobile-ready", "true");
      if (!(await filterPanel.evaluate((element) => (element as HTMLDetailsElement).open)))
        await filterPanel.locator(":scope > summary").click();
    }
  };
  if (info.project.name.includes("mobile")) {
    await expect(filterPanel).toHaveAttribute("data-mobile-ready", "true");
    await expect(filterPanel).not.toHaveAttribute("open");
  }
  await openFilters();
  const rangeButton = page.getByRole("button", { name: /^Date range/, includeHidden: true });
  const moreFilters = page.locator("summary").filter({ hasText: "More filters" });
  await expect(page.locator('input[name="min"]')).toBeHidden();
  await moreFilters.click();
  await expect(page.locator('input[name="min"]')).toBeVisible();
  if (!info.project.name.includes("mobile")) {
    const firstRow = await Promise.all([
      rangeButton.boundingBox(),
      page.locator('select[name="type"]').boundingBox(),
      page.locator('select[name="currency"]').boundingBox(),
    ]);
    expect(
      Math.max(...firstRow.map((box) => box!.y)) - Math.min(...firstRow.map((box) => box!.y)),
    ).toBeLessThan(2);
    for (const box of firstRow) expect(box!.height).toBe(44);
    const amountRow = await Promise.all([
      page.locator('input[name="min"]').boundingBox(),
      page.locator('input[name="max"]').boundingBox(),
      page.locator('select[name="sort"]').boundingBox(),
    ]);
    expect(
      Math.max(...amountRow.map((box) => box!.y)) - Math.min(...amountRow.map((box) => box!.y)),
    ).toBeLessThan(2);
    await moreFilters.click();
    expect((await filterPanel.boundingBox())!.height).toBeLessThan(360);
    await filterPanel.screenshot({ path: info.outputPath("compact-filters.png") });
  }

  await openFilters();
  await rangeButton.click();
  let rangeDialog = page.getByRole("dialog", { name: "Date range", exact: true });
  await chooseRange(rangeDialog, "Today", "today");
  await expect(page).toHaveURL(/[?&]from=\d{4}-\d{2}-\d{2}/);
  await expect(rangeButton).toBeEnabled();
  const fromDateInput = page.locator('input[name="from"]');
  const toDateInput = page.locator('input[name="to"]');
  const dateToday = await fromDateInput.inputValue();
  expect(dateToday).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  await expect(toDateInput).toHaveValue(dateToday);
  await openFilters();
  await rangeButton.click();
  rangeDialog = page.getByRole("dialog", { name: "Date range", exact: true });
  await rangeDialog.getByRole("button", { name: "Reset", exact: true }).click();
  await expect(page).not.toHaveURL(/[?&]from=/);
  await expect(rangeButton).toBeEnabled();
  await expect(fromDateInput).toHaveValue("");
  await openFilters();
  await rangeButton.click();
  rangeDialog = page.getByRole("dialog", { name: "Date range", exact: true });
  const monthPrefix = dateToday.slice(0, 7);
  const calendarLabel = (iso: string) =>
    new Intl.DateTimeFormat("en-US", { dateStyle: "full", timeZone: "UTC" }).format(
      new Date(iso + "T12:00:00Z"),
    );
  await rangeDialog
    .getByRole("button", { name: calendarLabel(monthPrefix + "-01"), exact: true })
    .click();
  await expect(rangeDialog).toBeVisible();
  await page.screenshot({ path: info.outputPath("date-range-calendar.png") });
  await rangeDialog
    .getByRole("button", { name: calendarLabel(monthPrefix + "-03"), exact: true })
    .click();
  await expect(rangeDialog).toBeHidden();
  await expect(page).toHaveURL(new RegExp("from=" + monthPrefix + "-01"));
  await expect(rangeButton).toBeEnabled();
  await expect(fromDateInput).toHaveValue(monthPrefix + "-01");
  await expect(toDateInput).toHaveValue(monthPrefix + "-03");
  await openFilters();
  await rangeButton.click();
  rangeDialog = page.getByRole("dialog", { name: "Date range", exact: true });
  await chooseRange(rangeDialog, "Today", "today");
  await expect(page).toHaveURL(new RegExp("from=" + dateToday));
  await expect(rangeButton).toBeEnabled();
  await openFilters();
  await expect(page.getByRole("button", { name: "Apply filters", exact: true })).toHaveCount(0);
  await page.locator('select[name="currency"]').selectOption("USD");
  await expect(page).toHaveURL(/currency=USD/);
  await expect(
    page.getByText("E2E grouped expense", { exact: true }).filter({ visible: true }),
  ).toHaveCount(0);
  await openFilters();
  await page.locator('select[name="currency"]').selectOption("MMK");
  await expect(page).toHaveURL(/currency=MMK/);
  await openFilters();
  await page.locator('input[name="search"]').fill("no matching note");
  await expect(page).toHaveURL(/search=no\+matching\+note/);
  await expect(
    page.getByText("E2E grouped expense", { exact: true }).filter({ visible: true }),
  ).toHaveCount(0);
  await openFilters();
  await page.locator('input[name="search"]').fill("");
  await expect(page).not.toHaveURL(/[?&]search=/);
  await openFilters();
  if (!(await page.locator('input[name="min"]').isVisible())) await moreFilters.click();
  await page.locator('input[name="min"]').fill("100");
  await expect(page).toHaveURL(/min=100/);
  await expect(
    page.getByText("E2E grouped expense", { exact: true }).filter({ visible: true }),
  ).toHaveCount(0);
  await openFilters();
  await moreFilters.click();
  await page.locator('select[name="currency"]').selectOption("USD");
  await expect(page).toHaveURL(/min=100/);
  await expect(page).toHaveURL(/currency=USD/);
  await openFilters();
  if (!(await page.locator('input[name="min"]').isVisible())) await moreFilters.click();
  await page.locator('input[name="min"]').fill("");
  await expect(page).not.toHaveURL(/[?&]min=/);
  await openFilters();
  await page.locator('select[name="currency"]').selectOption("MMK");
  await expect(page).toHaveURL(/currency=MMK/);
  await openFilters();
  const groupFilter = page.getByLabel("Category", { exact: true });
  const childFilter = page.getByLabel("Subcategory", { exact: true });
  await expect(childFilter).toHaveCount(0);
  const groupFilterId = (await groupFilter
    .getByRole("option", { name: "E2E Fuel", exact: true })
    .getAttribute("value"))!;
  await groupFilter.selectOption(groupFilterId);
  await expect(childFilter.getByRole("option", { selected: true })).toHaveText(
    "Group + all subcategories",
  );
  await expect.poll(() => new URL(page.url()).searchParams.get("category")).toBe(groupFilterId);
  await expect(
    page.getByText("E2E grouped expense", { exact: true }).filter({ visible: true }),
  ).toBeVisible();
  const filteredTotals = page.getByRole("group", { name: "Filtered totals · MMK", exact: true });
  await expect(
    filteredTotals.getByRole("heading", { name: "Total expense", exact: true }).locator(".."),
  ).toContainText("85");
  await expect(
    filteredTotals.getByRole("heading", { name: "Net balance", exact: true }).locator(".."),
  ).toContainText("85");
  await openFilters();
  const childFilterId = (await childFilter
    .getByRole("option", { name: "Car", exact: true })
    .getAttribute("value"))!;
  await childFilter.selectOption(childFilterId);
  await expect.poll(() => new URL(page.url()).searchParams.get("category")).toBe(childFilterId);
  await page.reload();
  await expect(groupFilter).toHaveValue(groupFilterId);
  await expect(childFilter).toHaveValue(childFilterId);
  await openFilters();
  await groupFilter.selectOption({ label: "Food" });
  await expect.poll(() => new URL(page.url()).searchParams.get("category")).not.toBe(childFilterId);
  await expect(childFilter).toHaveCount(0);
  await page.goto("/budgets");
  await page.getByRole("button", { name: "New budget", exact: true }).click();
  dialog = page.getByRole("dialog");
  await dialog.getByLabel("Budget for", { exact: true }).selectOption({ label: "E2E Fuel" });
  await dialog.getByLabel("Base budget", { exact: true }).fill("100");
  await dialog.getByRole("button", { name: "Save budget", exact: true }).click();
  await expect(dialog).not.toBeVisible();
  await page.goto("/dashboard");
  await expect(
    page.getByRole("heading", { name: "Your budgets need attention", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("progressbar", { name: "E2E Fuel", exact: true })).toHaveAttribute(
    "value",
    "85",
  );
  await page.goto("/dashboard");
  await page
    .getByRole("button", { name: "Add transaction", exact: true })
    .filter({ visible: true })
    .click();
  await page.getByRole("dialog").getByRole("button", { name: "Add expense", exact: true }).click();
  const quickDialog = page.getByRole("dialog");
  const quickGroup = quickDialog.getByLabel("Category", { exact: true });
  await quickGroup.selectOption(
    (await quickGroup.getByRole("option", { name: /E2E Fuel/ }).getAttribute("value"))!,
  );
  const quickSub = quickDialog.getByLabel("Subcategory", { exact: true });
  await quickSub.selectOption(
    (await quickSub.getByRole("option", { name: /Car/ }).getAttribute("value"))!,
  );
  await quickGroup.selectOption(
    (await quickGroup.getByRole("option", { name: /Food/ }).getAttribute("value"))!,
  );
  await expect(quickDialog.getByLabel("Subcategory", { exact: true })).toHaveCount(0);
  await quickDialog.getByRole("button", { name: "Close", exact: true }).click();
  const totalsPanel = page.getByRole("region", {
    name: /^Income & expense by category(?: · MMK)?$/,
    exact: true,
  });
  await expect(
    totalsPanel.getByRole("heading", { name: "Total expense", exact: true }),
  ).toBeVisible();
  await expect(totalsPanel.getByRole("listitem").filter({ hasText: "E2E Fuel" })).toContainText(
    "85",
  );
  await expect(totalsPanel.getByRole("listitem").filter({ hasText: "Food" })).toHaveCount(0);
  const fuelTotal = totalsPanel.getByRole("listitem").filter({ hasText: "E2E Fuel" });
  const carTotal = fuelTotal.getByRole("listitem").filter({ hasText: "Car" });
  await expect(carTotal).toHaveCount(0);
  await fuelTotal.getByRole("button", { name: "Show subcategories (1)", exact: true }).click();
  await expect(fuelTotal.getByRole("listitem").filter({ hasText: "Car" })).toContainText("85");
  await fuelTotal.getByRole("button", { name: "Hide subcategories (1)", exact: true }).click();
  await expect(carTotal).toHaveCount(0);
  await expect(totalsPanel.getByRole("button", { name: "View totals", exact: true })).toHaveCount(
    0,
  );
  await totalsPanel.getByRole("combobox", { name: "Currency", exact: true }).selectOption("USD");
  await expect(page).toHaveURL(/currency=USD/);
  await expect(totalsPanel.getByRole("listitem")).toHaveCount(0);
  await totalsPanel.getByRole("combobox", { name: "Currency", exact: true }).selectOption("MMK");
  await expect(page).toHaveURL(/currency=MMK/);
  await totalsPanel.getByRole("button", { name: /^Date range/ }).click();
  let overviewCalendar = page.getByRole("dialog", { name: "Date range", exact: true });
  await chooseRange(overviewCalendar, "Last month", "last-month");
  await expect(page).toHaveURL(/\/dashboard\?preset=custom/);
  await expect(totalsPanel.getByRole("listitem")).toHaveCount(0);
  await expect(totalsPanel.getByText("No entries for this period and currency.")).toHaveCount(1);
  await totalsPanel.getByRole("button", { name: /^Date range/ }).click();
  overviewCalendar = page.getByRole("dialog", { name: "Date range", exact: true });
  await chooseRange(overviewCalendar, "All time", "all-time");
  await expect(page).toHaveURL(/preset=all-time/);
  await expect(totalsPanel.getByRole("listitem").filter({ hasText: "E2E Fuel" })).toContainText(
    "85",
  );
  await page.goto("/reports");
  await page.getByRole("button", { name: /^Date range/ }).click();
  const reportCalendar = page.getByRole("dialog", { name: "Date range", exact: true });
  await chooseRange(reportCalendar, "Today", "today");
  await expect(page).toHaveURL(/preset=custom/);
  const reportParams = new URL(page.url()).searchParams;
  expect(reportParams.get("from")).toBe(reportParams.get("to"));
  await expect(page.getByRole("button", { name: "Apply", exact: true })).toHaveCount(0);
  await page.getByRole("combobox", { name: "Currency", exact: true }).selectOption("USD");
  await expect(page).toHaveURL(/currency=USD/);
  await page.getByRole("combobox", { name: "Currency", exact: true }).selectOption("MMK");
  await expect(page).toHaveURL(/currency=MMK/);
  const csvDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "CSV", exact: true }).first().click();
  const download = await csvDownload;
  expect(download.suggestedFilename()).toContain(".csv");
  const widths = info.project.name.includes("mobile") ? [320, 390] : [1280];
  for (const width of widths) {
    await page.setViewportSize({ width, height: 844 });
    for (const path of ["/dashboard", "/transactions", "/categories", "/budgets", "/reports"]) {
      await page.goto(path);
      const heading =
        path === "/dashboard"
          ? "Hello, Quality Test."
          : path === "/categories"
            ? "Categories"
            : path.slice(1, 2).toUpperCase() + path.slice(2);
      await expect(
        page.getByRole("heading", {
          name: path === "/reports" ? /^Reports(?: · MMK)?$/ : heading,
          exact: true,
        }),
      ).toBeVisible();
      const nav = page.getByRole("navigation", { name: "MoneyTrack", exact: true });
      await expect(nav).toBeVisible();
      await expect
        .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
        .toBe(true);
      await expect
        .poll(() =>
          nav.evaluate(
            (element) =>
              getComputedStyle(element).position === "fixed" &&
              element.scrollWidth <= element.clientWidth,
          ),
        )
        .toBe(true);
      if (path === "/dashboard") {
        await expect(
          page.getByRole("region", {
            name: /^Income & expense by category(?: · MMK)?$/,
            exact: true,
          }),
        ).toBeVisible();
        if (width === 390)
          await page.screenshot({
            path: info.outputPath("overview-category-totals.png"),
            fullPage: true,
          });
      }
      if (path === "/categories") {
        await expect(
          page.getByRole("region", {
            name: /^Income & expense by category(?: · MMK)?$/,
            exact: true,
          }),
        ).toHaveCount(0);
        await expect(
          page.getByRole("navigation", { name: "Settings sections", exact: true }),
        ).toHaveCount(0);
        await expect(nav.getByRole("link", { name: "Categories", exact: true })).toHaveAttribute(
          "aria-current",
          "page",
        );
      }

      if (width === 390 && path === "/categories")
        await page.screenshot({
          path: info.outputPath("category-groups-portrait.png"),
          fullPage: true,
        });
    }
  }
});

test("quick add offers all three transaction types and compact header keeps one row", async ({
  page,
}, info) => {
  test.setTimeout(180000);
  await signUpAndSignIn(page);
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 });
    const preferencesLoaded = page.waitForResponse(
      (response) =>
        response.url().endsWith("/api/settings/preferences") &&
        response.request().method() === "GET",
    );
    await page.goto("/dashboard");
    await preferencesLoaded;
    const header = page.locator("header.app-topbar");
    await expect(header.getByRole("link", { name: /Install app/ })).toHaveCount(0);
    const controls = header.locator('[aria-label="Quick settings"]');
    await expect(controls).toBeVisible();
    const menu = header.getByRole("button", { name: "Menu", exact: true });
    const notification = header.getByRole("button", { name: /^Notifications/ });
    await expect(menu).toBeVisible();
    await expect(header.getByRole("link", { name: "Settings", exact: true })).toBeHidden();
    await expect(header.getByRole("button", { name: "Sign out", exact: true })).toBeHidden();
    const positions = await Promise.all([
      header.getByRole("link", { name: "MoneyTrack", exact: true }).boundingBox(),
      notification.boundingBox(),
      menu.boundingBox(),
    ]);
    const centers = positions.map((box) => box!.y + box!.height / 2);
    expect(Math.max(...centers) - Math.min(...centers)).toBeLessThan(2);
    expect(positions[0]!.x + positions[0]!.width).toBeLessThan(positions[1]!.x);
    expect(positions[1]!.x).toBeLessThan(positions[2]!.x);
    await menu.click();
    const settingsMenu = page.getByRole("dialog");
    await expect(settingsMenu).toBeVisible();
    await expect(menu).toHaveAttribute("aria-expanded", "true");
    await expect(settingsMenu.getByRole("link", { name: "Settings", exact: true })).toHaveAttribute(
      "href",
      "/settings",
    );
    await expect(settingsMenu.getByRole("button", { name: "Sign out", exact: true })).toBeVisible();
    const toggleTheme = async () => {
      const saved = page.waitForResponse(
        (response) =>
          response.url().endsWith("/api/settings/preferences/display") &&
          !!response.request().postDataJSON()?.theme,
      );
      await settingsMenu.getByRole("button", { name: "Switch appearance", exact: true }).click();
      const response = await saved;
      expect(response.ok()).toBe(true);
      const dark = response.request().postDataJSON().theme === "DARK";
      await expect
        .poll(() => page.locator("html").evaluate((node) => node.classList.contains("dark")))
        .toBe(dark);
      await expect(settingsMenu).toHaveCount(0);
      await expect(menu).toBeFocused();
    };
    await toggleTheme();
    await menu.click();
    await toggleTheme();
    await menu.click();
    const saveBurmese = page.waitForResponse(
      (response) =>
        response.url().endsWith("/api/settings/preferences/display") &&
        response.request().postDataJSON()?.language === "my",
    );
    await settingsMenu.getByRole("button", { name: "မြန်မာ", exact: true }).click();
    expect((await saveBurmese).ok()).toBe(true);
    await expect(page.locator("html")).toHaveAttribute("lang", "my");
    await expect(settingsMenu).toHaveCount(0);
    await header.getByRole("button", { name: "မီနူး", exact: true }).click();
    const saveEnglish = page.waitForResponse(
      (response) =>
        response.url().endsWith("/api/settings/preferences/display") &&
        response.request().postDataJSON()?.language === "en",
    );
    await settingsMenu.getByRole("button", { name: "EN", exact: true }).click();
    expect((await saveEnglish).ok()).toBe(true);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(settingsMenu).toHaveCount(0);
    await expect(menu).toBeFocused();
    await menu.click();
    await page.screenshot({ path: info.outputPath(`mobile-header-menu-${width}.png`) });
    await page.keyboard.press("Escape");
    await expect(settingsMenu).toHaveCount(0);
    await expect(menu).toBeFocused();
    await notification.click();
    await expect(page.getByRole("region", { name: "Notifications", exact: true })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("region", { name: "Notifications", exact: true })).toHaveCount(0);
    const nav = page.getByRole("navigation", { name: "MoneyTrack", exact: true });
    const tops = await nav
      .locator("a")
      .evaluateAll((nodes) => nodes.map((node) => Math.round(node.getBoundingClientRect().top)));
    expect(new Set(tops).size).toBe(1);
    expect(await nav.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      .toBe(true);
    for (const label of ["Add income", "Add expense", "Transfer"]) {
      const add = page.getByRole("button", { name: "Add transaction", exact: true });
      await add.filter({ visible: true }).click();
      const chooser = page.getByRole("dialog");
      for (const option of ["Add income", "Add expense", "Transfer"])
        await expect(chooser.getByRole("button", { name: option, exact: true })).toBeVisible();
      if (width === 390 && label === "Add income")
        await page.screenshot({ path: info.outputPath("quick-add-portrait.png") });
      await chooser.getByRole("button", { name: label, exact: true }).click();
      await expect(
        page.getByRole("dialog").getByRole("heading", { name: label, exact: true }),
      ).toBeVisible();
      await page.getByRole("dialog").getByRole("button", { name: "Close", exact: true }).click();
      await expect(page.getByRole("dialog")).toHaveCount(0);
    }
  }
});
