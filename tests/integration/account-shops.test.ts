import { beforeEach, afterAll, it, expect, vi } from "vitest";
vi.mock("@/auth", () => ({ auth: vi.fn() }));
import { prisma } from "@/lib/prisma";
import { resetTestDatabase } from "../../scripts/test-db";
import { dashboardPeriod } from "@/lib/dashboard/math";
import { listTransactions, transactionOptions } from "@/lib/queries/transactions";
import {
  getDashboardSummary,
  getDashboardTrend,
  getDashboardRecent,
} from "@/lib/queries/dashboard";
import { getCategoryTotals } from "@/lib/queries/category-totals";
import { ensureCurrencyAccount, saveAccount } from "@/lib/settings/accounts";
import { writeTransaction } from "@/lib/transactions/service";
import { createAccountLoan, repayAccountLoan } from "@/lib/account-loans/service";
beforeEach(resetTestDatabase);
afterAll(() => prisma.$disconnect());
it("shop scopes all ledgers and totals, keeps currencies separate and excludes transfers/loans", async () => {
  const user = await prisma.user.create({ data: { email: "shops@example.test" } });
  const period = dashboardPeriod(new Date(), user.timeZone);
  const context = { ...period, id: user.id, currency: user.currency, language: user.language };
  const a = await prisma.financialAccount.create({
    data: { userId: user.id, name: "Service cash", shop: "Service", balance: "1000" },
  });
  const b = await prisma.financialAccount.create({
    data: { userId: user.id, name: "Icecream cash", shop: "Icecream", balance: "1000" },
  });
  const category = await prisma.category.create({
    data: { userId: user.id, name: "Sale", nameMy: "Sale", type: "INCOME" },
  });
  for (const account of [a, b])
    await writeTransaction(context, {
      kind: "INCOME",
      accountId: account.id,
      currency: "MMK",
      amount: account.id === a.id ? "100" : "500",
      categoryId: category.id,
      date: period.today,
      requestKey: crypto.randomUUID(),
    });
  await writeTransaction(context, {
    kind: "TRANSFER",
    accountId: a.id,
    toAccountId: b.id,
    currency: "MMK",
    amount: "50",
    date: period.today,
    requestKey: crypto.randomUUID(),
  });
  const loan = await createAccountLoan(context, {
    lenderAccountId: a.id,
    borrowerAccountId: b.id,
    amount: "20",
    date: period.today,
    requestKey: crypto.randomUUID(),
    note: "Shop loan",
  });
  await repayAccountLoan(context, loan, {
    amount: "10",
    date: period.today,
    requestKey: crypto.randomUUID(),
    note: "Shop repayment",
  });
  const listing = await listTransactions(context, { shop: "Service" });
  expect(listing.total).toBe(4);
  expect(listing.rows.every((r) => r.accountId === a.id)).toBe(true);
  expect(listing.totals[0]).toMatchObject({ income: "100.00", expense: "0.00", net: "100.00" });
  const ctx = {
    ...period,
    userId: user.id,
    name: "",
    language: user.language,
    currency: user.currency,
    now: new Date(),
    shop: "Service",
    shopAccountIds: [a.id],
  };
  expect(await getDashboardSummary(ctx)).toMatchObject({ income: "100.00", expense: "0.00" });
  const trend = await getDashboardTrend(ctx);
  expect(trend.at(-1)?.income).toBe("100.00");
  const recent = await getDashboardRecent(ctx);
  expect(recent).toHaveLength(4);
  const totals = await getCategoryTotals(
    { ...context, today: period.today },
    { currency: "MMK" },
    undefined,
    "Service",
  );
  expect(totals.income).toBe("100.00");
  const empty = await listTransactions(context, { shop: "Service", account: b.id });
  expect(empty.total).toBe(0);
  const thb = await ensureCurrencyAccount(user.id, "THB", "Service");
  expect(thb.shop).toBe("Service");
  expect((await ensureCurrencyAccount(user.id, "THB", "Icecream")).id).not.toBe(thb.id);
  const old = await prisma.financialAccount.findUniqueOrThrow({ where: { id: a.id } });
  await saveAccount(
    user.id,
    {
      name: old.name,
      type: old.type,
      currency: old.currency,
      version: old.version,
      shop: "Renamed",
    },
    a.id,
  );
  expect(
    (await prisma.financialAccount.findUniqueOrThrow({ where: { id: a.id } })).balance.toFixed(2),
  ).toBe(old.balance.toFixed(2));
});

it("archived accounts and their shops leave selectors while historical entries remain", async () => {
  const user = await prisma.user.create({ data: { email: "archived-shop@example.test" } });
  const period = dashboardPeriod(new Date(), user.timeZone);
  const context = { ...period, id: user.id, currency: user.currency, language: user.language };
  const account = await prisma.financialAccount.create({
    data: { userId: user.id, name: "PocketMoney", shop: "PocketMoney" },
  });
  const category = await prisma.category.create({
    data: { userId: user.id, name: "Historical sale", nameMy: "Historical sale", type: "INCOME" },
  });
  await writeTransaction(context, {
    kind: "INCOME",
    accountId: account.id,
    currency: "MMK",
    amount: "100",
    categoryId: category.id,
    date: period.today,
    requestKey: crypto.randomUUID(),
  });
  await prisma.financialAccount.update({ where: { id: account.id }, data: { isArchived: true } });
  expect((await transactionOptions(context, true)).accounts).toHaveLength(0);
  const history = await listTransactions(context, {});
  expect(history.total).toBe(1);
  expect(history.rows[0].accountName).toBe("PocketMoney");
  expect(history.totals[0].income).toBe("100.00");
});
