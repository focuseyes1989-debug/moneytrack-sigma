import { test, expect } from "@playwright/test";
import fs from "node:fs/promises";
import * as XLSX from "xlsx";
import { parse } from "csv-parse/sync";
import { formatInTimeZone } from "date-fns-tz";
import { signUpAndSignIn } from "./helpers";

test("CSV/PDF/Excel exports include separate loan totals; loan-only periods can download the selected currency", async ({
  page,
}, info) => {
  test.setTimeout(240000);
  await signUpAndSignIn(page);
  const origin = new URL(page.url()).origin;
  const post = async (path: string, data: unknown) => {
    const r = await page.request.post(path, { headers: { origin }, data });
    expect(r.status()).toBe(201);
    return r.json();
  };
  const date = formatInTimeZone(new Date(), "Asia/Yangon", "yyyy-MM-dd");
  const prev = new Date(`${date}T12:00:00Z`);
  prev.setUTCDate(prev.getUTCDate() - 1);
  const from = prev.toISOString().slice(0, 10);
  const accounts: Record<string, string> = {};
  let mmkLoan = "",
    mmkPayment = "";
  for (const [currency, amount, repaid] of [
    ["MMK", "300", "50"],
    ["THB", "40", "10"],
  ]) {
    const a = await post("/api/settings/accounts", {
      name: `${currency} Export lender`,
      type: "BANK",
      currency,
      openingBalance: "1000",
    });
    const b = await post("/api/settings/accounts", {
      name: `${currency} Export borrower`,
      type: "CASH",
      currency,
      openingBalance: "0",
    });
    accounts[currency] = a.id;
    const loan = await post("/api/account-loans", {
      lenderAccountId: a.id,
      borrowerAccountId: b.id,
      amount,
      date: from,
      requestKey: crypto.randomUUID(),
    });
    const payment = await post(`/api/account-loans/${loan.id}/payments`, {
      amount: repaid,
      date,
      requestKey: crypto.randomUUID(),
    });
    if (currency === "MMK") {
      mmkLoan = loan.id;
      mmkPayment = payment.id;
    }
  }
  await page.goto(`/reports?preset=custom&from=${from}&to=${date}&currency=all`);
  await expect(page.getByRole("region", { name: "Report summary", exact: true })).toHaveCount(0);
  const selector = page.getByRole("combobox", { name: "Chart and export currency", exact: true });
  await expect(selector).toBeVisible();
  await selector.selectOption("THB");
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "CSV", exact: true }).click(),
  ]);
  expect(download.suggestedFilename()).toContain("THB.csv");
  const rows = parse(await fs.readFile((await download.path())!, "utf8"), {
    bom: true,
    relax_column_count: true,
  }) as string[][];
  expect(rows.find((row) => row[0] === "Account loans lent")).toEqual([
    "Account loans lent",
    "40.00",
    "1",
    "THB",
  ]);
  expect(rows.find((row) => row[0] === "Account loan repayments")).toEqual([
    "Account loan repayments",
    "10.00",
    "1",
    "THB",
  ]);
  expect(rows.find((row) => row[0] === "Total income")?.[1]).toBe("0.00");
  const categories = (await (await page.request.get("/api/categories")).json()).categories;
  for (const [kind, amount] of [
    ["INCOME", "100"],
    ["EXPENSE", "20"],
  ])
    await post("/api/transactions", {
      kind,
      amount,
      currency: "MMK",
      accountId: accounts.MMK,
      categoryId: categories.find((r: { type: string }) => r.type === kind).id,
      date,
      requestKey: crypto.randomUUID(),
    });
  const params = new URLSearchParams({
    preset: "custom",
    from,
    to: date,
    currency: "MMK",
    language: "en",
  });
  const json = await (await page.request.get(`/api/reports?${params}&format=json`)).json();
  expect(json.summary).toMatchObject({ income: "100.00", expense: "20.00", net: "80.00" });
  expect(json.accountLoans).toEqual(
    expect.arrayContaining([
      { type: "LOAN", currency: "MMK", amount: "300.00", count: 1 },
      { type: "REPAYMENT", currency: "MMK", amount: "50.00", count: 1 },
    ]),
  );
  for (const format of ["csv", "xlsx", "pdf"]) {
    const r = await page.request.get(`/api/reports?${params}&format=${format}`);
    expect(r.ok()).toBe(true);
    const bytes = await r.body();
    await fs.writeFile(info.outputPath(`api-account-loans.${format}`), bytes);
    if (format === "csv") {
      const csv = parse(bytes.toString("utf8"), {
        bom: true,
        relax_column_count: true,
      }) as string[][];
      expect(csv.find((row) => row[0] === "Account loans lent")?.slice(1)).toEqual([
        "300.00",
        "1",
        "MMK",
      ]);
      expect(csv.find((row) => row[0] === "Account loan repayments")?.slice(1)).toEqual([
        "50.00",
        "1",
        "MMK",
      ]);
      expect(csv.find((row) => row[0] === "Total income")?.[1]).toBe("100.00");
      expect(csv.find((row) => row[0] === "Total expense")?.[1]).toBe("20.00");
    } else if (format === "xlsx") {
      const book = XLSX.read(bytes, { type: "buffer" });
      expect(book.Sheets["Account loans"].B2.v).toBe("300.00");
      expect(book.Sheets["Account loans"].B3.v).toBe("50.00");
      expect(book.Sheets.Summary.B6.v).toBe("100.00");
      expect(book.Sheets.Summary.B7.v).toBe("20.00");
    } else expect(bytes.subarray(0, 5).toString()).toBe("%PDF-");
  }
  const today = new URLSearchParams({ ...Object.fromEntries(params), from: date });
  const repaymentOnly = await (await page.request.get(`/api/reports?${today}&format=json`)).json();
  expect(repaymentOnly.accountLoans).toEqual([
    { type: "REPAYMENT", currency: "MMK", amount: "50.00", count: 1 },
  ]);
  const reverse = await page.request.delete(
    `/api/account-loans/${mmkLoan}/payments/${mmkPayment}`,
    { headers: { origin } },
  );
  expect(reverse.ok()).toBe(true);
  const after = await (await page.request.get(`/api/reports?${today}&format=json`)).json();
  expect(after.accountLoans).toEqual([]);
  expect(after.summary).toMatchObject({ income: "100.00", expense: "20.00" });
});
