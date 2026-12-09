import { beforeEach, afterAll, it, expect, vi } from "vitest";
vi.mock("@/auth", () => ({ auth: vi.fn() }));
import { randomUUID } from "node:crypto";
import { fromZonedTime } from "date-fns-tz";
import { prisma } from "@/lib/prisma";
import { dashboardPeriod } from "@/lib/dashboard/math";
import { listTransactions } from "@/lib/queries/transactions";
import {
  getDashboardRecent,
  getDashboardSummary,
  getDashboardTrend,
  getDashboardExpenses,
} from "@/lib/queries/dashboard";
import { getCategoryTotals } from "@/lib/queries/category-totals";
import { getDebtPaymentTotals } from "@/lib/queries/debt-payment-totals";
import type { DashboardContext } from "@/lib/dashboard/types";
import { saveDebt, payDebt, voidDebtPayment } from "@/lib/debts/service";
import { resetTestDatabase } from "../../scripts/test-db";
beforeEach(resetTestDatabase);
afterAll(() => prisma.$disconnect());
it("Overview isolates same-currency accounts across summaries, charts, categories and debt activity", async () => {
  const { user, account, categories } = await fixture();
  const second = await prisma.financialAccount.create({
    data: { userId: user.id, name: "Second", currency: "MMK", balance: "777" },
  });
  await prisma.transaction.create({
    data: {
      userId: user.id,
      accountId: second.id,
      categoryId: categories[0].id,
      type: "INCOME",
      currency: "MMK",
      amount: "777",
      date: fromZonedTime("2026-12-07T12:00:00", user.timeZone),
    },
  });
  const ctx: DashboardContext = {
    ...user,
    userId: user.id,
    name: "Test",
    now: new Date("2026-12-07T13:00:00Z"),
    accountId: second.id,
  };
  expect(await getDashboardSummary(ctx)).toMatchObject({
    income: "777.00",
    expense: "0.00",
    currentBalance: "777.00",
  });
  expect(await getDashboardRecent(ctx)).toHaveLength(1);
  expect(
    (await getDashboardRecent({ ...ctx, accountId: account.id })).some((row) => row.debtId),
  ).toBe(true);
  expect(await getDashboardExpenses(ctx)).toEqual([]);
  expect((await getDashboardTrend(ctx)).at(-1)).toMatchObject({
    income: "777.00",
    expense: "0.00",
  });
  expect(await getCategoryTotals(user, {}, second.id)).toMatchObject({
    income: "777.00",
    expense: "0.00",
  });
  const other = await prisma.user.create({ data: { email: `${randomUUID()}@example.test` } });
  expect(await getDashboardRecent({ ...ctx, userId: other.id })).toEqual([]);
  expect(await getDashboardSummary({ ...ctx, userId: other.id })).toMatchObject({
    income: "0.00",
    currentBalance: "0.00",
  });
});
it("Reports aggregate debt cash flows only within the chosen dates, currency and owner", async () => {
  const { user, payable, paymentId, pay } = await fixture();
  const totals = await getDebtPaymentTotals(user.id, "2026-12-07", "2026-12-07", [
    "MMK",
    "THB",
    "USD",
  ]);
  expect(totals).toHaveLength(2);
  expect(totals).toEqual(
    expect.arrayContaining([
      { type: "PAYABLE", currency: "MMK", amount: "40.00", count: 1 },
      { type: "RECEIVABLE", currency: "MMK", amount: "15.00", count: 1 },
    ]),
  );
  expect(await getDebtPaymentTotals(user.id, "2026-12-01", "2026-12-06", ["MMK"])).toEqual([]);
  expect(await getDebtPaymentTotals(user.id, "2026-12-07", "2026-12-07", ["THB"])).toEqual([]);
  const other = await prisma.user.create({ data: { email: `${randomUUID()}@example.test` } });
  expect(await getDebtPaymentTotals(other.id, "2026-12-07", "2026-12-07", ["MMK"])).toEqual([]);
  await pay(payable, "5");
  expect(
    (await getDebtPaymentTotals(user.id, "2026-12-07", "2026-12-07", ["MMK"])).find(
      (row) => row.type === "PAYABLE",
    )?.amount,
  ).toBe("45.00");
  await voidDebtPayment(user.id, payable, paymentId);
  expect(
    (await getDebtPaymentTotals(user.id, "2026-12-07", "2026-12-07", ["MMK"])).find(
      (row) => row.type === "PAYABLE",
    )?.amount,
  ).toBe("5.00");
  const account = await prisma.financialAccount.create({
    data: { userId: user.id, name: "USD", currency: "USD" },
  });
  const id = await saveDebt(user, {
    person: "USD loan",
    type: "RECEIVABLE",
    currency: "USD",
    amount: "1",
    date: "2026-12-01",
    requestKey: randomUUID(),
  });
  for (const amount of ["0.15", "0.10"])
    await payDebt(user, id, {
      accountId: account.id,
      amount,
      date: "2026-12-07",
      requestKey: randomUUID(),
    });
  expect(await getDebtPaymentTotals(user.id, "2026-12-07", "2026-12-07", ["USD"])).toEqual([
    { type: "RECEIVABLE", currency: "USD", amount: "0.25", count: 2 },
  ]);
  expect((await listTransactions(user, { type: "INCOME" })).totals[0].income).toBe("100.00");
});
it("Overview recent merges only the last ten active records while summary totals exclude debt principal", async () => {
  const { user, payable, paymentId, pay } = await fixture();
  const ctx: DashboardContext = {
    ...user,
    userId: user.id,
    name: "Test",
    now: new Date("2026-12-07T13:00:00Z"),
  };
  const rows = await getDashboardRecent(ctx);
  expect(rows).toHaveLength(4);
  expect(rows.find((row) => row.id === `debt:${paymentId}`)).toMatchObject({
    debtKind: "PAYABLE",
    amount: "40.00",
    debtId: payable,
  });
  expect(rows.some((row) => row.debtKind === "RECEIVABLE")).toBe(true);
  expect(await getDashboardSummary(ctx)).toMatchObject({
    income: "100.00",
    expense: "20.00",
    balance: "80.00",
  });
  expect(await getDashboardRecent({ ...ctx, currency: "THB" })).toHaveLength(0);
  const other = await prisma.user.create({ data: { email: `${randomUUID()}@example.test` } });
  expect(await getDashboardRecent({ ...ctx, userId: other.id })).toHaveLength(0);
  await voidDebtPayment(user.id, payable, paymentId);
  expect((await getDashboardRecent(ctx)).some((row) => row.id === `debt:${paymentId}`)).toBe(false);
  for (let i = 1; i <= 12; i++) await pay(payable, String(i), `Recent ${i}`);
  const recent = await getDashboardRecent(ctx);
  expect(recent).toHaveLength(10);
  expect(recent.every((row) => row.debtKind === "PAYABLE")).toBe(true);
  expect(recent[0].note).toBe("Recent 12");
  expect(new Set(recent.map((row) => row.id)).size).toBe(10);
  expect(await getDashboardSummary(ctx)).toMatchObject({
    income: "100.00",
    expense: "20.00",
    balance: "80.00",
  });
});
async function fixture() {
  const row = await prisma.user.create({ data: { email: `${randomUUID()}@example.test` } });
  const user = { ...row, ...dashboardPeriod(new Date("2026-12-07T12:00:00Z"), row.timeZone) };
  const account = await prisma.financialAccount.create({
    data: { userId: user.id, name: "Cash", balance: "1000" },
  });
  const categories = await Promise.all(
    (["INCOME", "EXPENSE"] as const).map((type) =>
      prisma.category.create({ data: { userId: user.id, name: type, nameMy: type, type } }),
    ),
  );
  for (const [index, category] of categories.entries())
    await prisma.transaction.create({
      data: {
        userId: user.id,
        accountId: account.id,
        categoryId: category.id,
        type: category.type,
        currency: "MMK",
        amount: index ? "20" : "100",
        date: fromZonedTime("2026-12-07T12:00:00", user.timeZone),
        note: "ordinary",
      },
    });
  const debt = async (type: "PAYABLE" | "RECEIVABLE") =>
    saveDebt(user, {
      person: type,
      type,
      currency: "MMK",
      amount: "1000",
      date: "2026-12-01",
      requestKey: randomUUID(),
    });
  const payable = await debt("PAYABLE"),
    receivable = await debt("RECEIVABLE");
  const pay = async (id: string, amount: string, note = "repay") =>
    payDebt(user, id, {
      accountId: account.id,
      amount,
      date: "2026-12-07",
      note,
      requestKey: randomUUID(),
    });
  const paymentId = await pay(payable, "40");
  await pay(receivable, "15", "collection");
  return { user, account, categories, payable, receivable, pay, paymentId };
}
it("merges debt payments without adding principal to income/expense totals; applies filters and excludes reversals", async () => {
  const { user, account, categories, payable, paymentId } = await fixture();
  const all = await listTransactions(user, {});
  expect(all.total).toBe(4);
  expect(all.rows.map((r) => r.kind).sort()).toEqual([
    "DEBT_COLLECTION",
    "DEBT_PAYMENT",
    "EXPENSE",
    "INCOME",
  ]);
  expect(all.totals).toEqual([
    { currency: "MMK", income: "100.00", expense: "20.00", net: "80.00" },
  ]);
  const incoming = await listTransactions(user, { type: "INCOME" });
  expect(incoming.rows).toHaveLength(1);
  expect(incoming.rows[0].kind).toBe("INCOME");
  const debt = await listTransactions(user, {
    type: "DEBT_PAYMENT",
    account: account.id,
    currency: "MMK",
    from: "2026-12-07",
    to: "2026-12-07",
    min: "30",
    max: "50",
    search: "repay",
  });
  expect(debt.rows).toHaveLength(1);
  expect(debt.rows[0].id).toBe(`debt:${paymentId}`);
  expect(debt.rows[0].localDate).toBe("2026-12-07");
  expect(debt.totals[0]).toMatchObject({ income: "0.00", expense: "0.00", net: "0.00" });
  expect(
    (await listTransactions(user, { category: categories[1].id })).rows.map((r) => r.kind),
  ).toEqual(["EXPENSE"]);
  expect((await listTransactions(user, { currency: "THB" })).total).toBe(0);
  expect((await listTransactions(user, { from: "2026-12-08" })).total).toBe(0);
  const other = await prisma.user.create({ data: { email: `${randomUUID()}@example.test` } });
  expect((await listTransactions({ ...user, id: other.id }, {})).total).toBe(0);
  await voidDebtPayment(user.id, payable, paymentId);
  const after = await listTransactions(user, {});
  expect(after.total).toBe(3);
  expect(after.totals).toEqual(all.totals);
});
it("paginates and sorts the combined ledger deterministically and omits deleted debt parents", async () => {
  const { user, payable, pay } = await fixture();
  for (let i = 0; i < 25; i++) await pay(payable, "1");
  const first = await listTransactions(user, { sort: "amount_asc" });
  const second = await listTransactions(user, { sort: "amount_asc", page: 2 });
  expect(first.total).toBe(29);
  expect(first.pages).toBe(2);
  expect(first.rows).toHaveLength(20);
  expect(second.rows).toHaveLength(9);
  const rows = [...first.rows, ...second.rows];
  expect(new Set(rows.map((r) => r.id)).size).toBe(29);
  expect(rows.map((r) => Number(r.amount))).toEqual(
    [...rows.map((r) => Number(r.amount))].sort((a, b) => a - b),
  );
  const byDate = await listTransactions(user, { sort: "date_desc", page: 2 });
  expect(byDate.rows).toHaveLength(9);
  await prisma.debt.update({ where: { id: payable }, data: { deletedAt: new Date() } });
  expect((await listTransactions(user, {})).total).toBe(3);
});
