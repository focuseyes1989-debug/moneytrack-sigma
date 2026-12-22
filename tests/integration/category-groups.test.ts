import { beforeEach, afterAll, it, expect, vi } from "vitest";
const { authMock } = vi.hoisted(() => ({ authMock: vi.fn() }));
vi.mock("@/auth", () => ({ auth: authMock }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), unstable_cache: (fn: unknown) => fn }));
vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  cache: <T>(fn: T) => fn,
}));
import { prisma } from "@/lib/prisma";
import { resetTestDatabase } from "../../scripts/test-db";
import { transactionUser } from "@/lib/transactions/access";
import { saveCategory, deleteCategory, setCategoryArchived } from "@/lib/categories/service";
import { getDashboardSummary } from "@/lib/queries/dashboard";
import { selectedCurrencies } from "@/lib/currency-selection";
import { getCategoryTotals } from "@/lib/queries/category-totals";
import { listTransactions } from "@/lib/queries/transactions";
import { getCategories } from "@/lib/queries/categories";
import { getReportData, reportUser } from "@/lib/queries/reports";
import * as transactions from "@/app/api/transactions/route";
import * as budgets from "@/app/api/budgets/route";
import { getBudgetSnapshot } from "@/lib/queries/budgets";
import { formatInTimeZone } from "date-fns-tz";

const categoryInput = {
  name: "Fuel",
  nameMy: "ဓာတ်ဆီဖိုး",
  type: "EXPENSE",
  icon: "car",
  color: "#059669",
};
function request(path: string, method = "GET", data?: unknown) {
  return new Request(`${process.env.APP_URL}${path}`, {
    method,
    headers: { origin: process.env.APP_URL!, "content-type": "application/json" },
    body: data === undefined ? undefined : JSON.stringify(data),
  });
}
async function owner() {
  const user = await prisma.user.create({
    data: {
      email: `${crypto.randomUUID()}@example.test`,
      emailVerified: new Date(),
      financialAccounts: {
        create: { name: "Cash", type: "CASH", currency: "MMK", isDefault: true },
      },
      categories: { create: { name: "Old Food", nameMy: "အစားအသောက်", type: "EXPENSE" } },
    },
    include: { financialAccounts: true, categories: true },
  });
  authMock.mockResolvedValue({
    user: { id: user.id, mfaVerified: true, sessionVersion: 0, deviceId: crypto.randomUUID() },
  });
  return {
    user,
    context: await transactionUser(),
    account: user.financialAccounts[0],
    old: user.categories[0],
  };
}
beforeEach(async () => {
  await resetTestDatabase();
  authMock.mockReset();
});
afterAll(async () => {
  await prisma.$disconnect();
});

it("deletes unused defaults and archives used defaults without losing transactions or balances", async () => {
  const o = await owner();
  await prisma.category.update({ where: { id: o.old.id }, data: { isDefault: true } });
  const unused = await prisma.category.create({
    data: {
      userId: o.user.id,
      name: "Default unused",
      nameMy: "Default unused",
      type: "INCOME",
      isDefault: true,
    },
  });
  expect((await deleteCategory(o.user.id, unused.id)).code).toBe("deleted");
  expect(await prisma.category.findUnique({ where: { id: unused.id } })).toBeNull();
  const response = await transactions.POST(
    request("/api/transactions", "POST", {
      kind: "EXPENSE",
      amount: "25",
      currency: "MMK",
      accountId: o.account.id,
      categoryId: o.old.id,
      date: o.context.today,
      requestKey: crypto.randomUUID(),
    }),
  );
  expect(response.status).toBe(201);
  const before = await prisma.financialAccount.findUniqueOrThrow({ where: { id: o.account.id } });
  expect((await deleteCategory(o.user.id, o.old.id)).code).toBe("archived");
  expect((await prisma.category.findUniqueOrThrow({ where: { id: o.old.id } })).isArchived).toBe(
    true,
  );
  expect(
    await prisma.transaction.count({
      where: { userId: o.user.id, categoryId: o.old.id, deletedAt: null },
    }),
  ).toBe(1);
  expect(
    (
      await prisma.financialAccount.findUniqueOrThrow({ where: { id: o.account.id } })
    ).balance.toFixed(2),
  ).toBe(before.balance.toFixed(2));
});

it("preserves old links and balances while grouping, and aggregates filters, reports and group budgets", async () => {
  const o = await owner();
  const today = formatInTimeZone(new Date(), "Asia/Yangon", "yyyy-MM-dd");
  async function expense(categoryId: string, amount: string) {
    const r = await transactions.POST(
      request("/api/transactions", "POST", {
        kind: "EXPENSE",
        amount,
        currency: "MMK",
        accountId: o.account.id,
        categoryId,
        requestKey: crypto.randomUUID(),
        date: today,
        note: "group integration",
      }),
    );
    expect(r.status).toBe(201);
    return r.json();
  }
  await expense(o.old.id, "25");
  const oldTx = await prisma.transaction.findFirstOrThrow({ where: { categoryId: o.old.id } });
  const root = await saveCategory(o.user.id, categoryInput);
  const car = await saveCategory(o.user.id, {
    ...categoryInput,
    name: "Car",
    nameMy: "ကား",
    parentId: root.id,
  });
  const bike = await saveCategory(o.user.id, {
    ...categoryInput,
    name: "Motorcycle",
    nameMy: "ဆိုင်ကယ်",
    parentId: root.id,
  });
  await saveCategory(
    o.user.id,
    { ...categoryInput, name: o.old.name, nameMy: o.old.nameMy, version: 1, parentId: root.id },
    o.old.id,
  );
  expect((await prisma.transaction.findUniqueOrThrow({ where: { id: oldTx.id } })).categoryId).toBe(
    o.old.id,
  );
  expect(
    (
      await prisma.financialAccount.findUniqueOrThrow({ where: { id: o.account.id } })
    ).balance.toFixed(2),
  ).toBe("-25.00");
  await expense(car.id, "80");
  await expense(bike.id, "15");
  const filtered = await (
    await transactions.GET(request(`/api/transactions?category=${root.id}`))
  ).json();
  expect(filtered.total).toBe(3);
  expect(filtered.totals).toEqual([
    { currency: "MMK", income: "0.00", expense: "120.00", net: "-120.00" },
  ]);
  const childFiltered = await (
    await transactions.GET(request(`/api/transactions?category=${car.id}`))
  ).json();
  expect(childFiltered.total).toBe(1);
  expect(childFiltered.totals[0].expense).toBe("80.00");
  expect(childFiltered.rows[0].categoryId).toBe(car.id);
  expect(filtered.rows.some((row: any) => row.category.name === "Fuel → Car")).toBe(true);
  const parentBudget = await budgets.POST(
    request("/api/budgets", "POST", {
      categoryId: root.id,
      amount: "100",
      currency: "MMK",
      period: "MONTHLY",
      startDate: today,
      repeat: false,
      emailAlerts: false,
    }),
  );
  expect(parentBudget.status).toBe(201);
  const childBudget = await budgets.POST(
    request("/api/budgets", "POST", {
      categoryId: car.id,
      amount: "100",
      currency: "MMK",
      period: "MONTHLY",
      startDate: today,
      repeat: false,
      emailAlerts: false,
    }),
  );
  expect(childBudget.status).toBe(201);
  const snapshot = await getBudgetSnapshot(o.user.id, o.context.timeZone, new Date().toISOString());
  expect(snapshot.rows.find((row) => row.categoryId === root.id)?.spent).toBe("120.00");
  expect(snapshot.rows.find((row) => row.categoryId === car.id)?.spent).toBe("80.00");
  const categories = await getCategories(o.context);
  expect(categories.categories.find((row) => row.id === root.id)?.monthlyTotal).toBe("120.00");
  expect(categories.categories.find((row) => row.id === root.id)?.transactionCount).toBe(3);
  const report = await getReportData(await reportUser(), { preset: "this-month" });
  expect(report.categoryGroups?.find((row) => row.id === root.id)?.amount).toBe("120.00");
  expect(report.summary.expense).toBe("120.00");
  const totals = await getCategoryTotals(o.context);
  expect(totals.expense).toBe("120.00");
  expect(totals.rows.find((row) => row.id === root.id)?.amount).toBe("120.00");
  expect(totals.rows.find((row) => row.id === car.id)?.amount).toBe("80.00");
  expect(totals.net).toBe("-120.00");
});

it("rejects cross-user parents, mixed types, cycles, deeper nesting and active-child archival", async () => {
  const a = await owner();
  const b = await owner();
  const root = await saveCategory(a.user.id, categoryInput);
  const child = await saveCategory(a.user.id, { ...categoryInput, name: "Car", parentId: root.id });
  await expect(
    saveCategory(b.user.id, { ...categoryInput, name: "Foreign", parentId: root.id }),
  ).rejects.toThrow("invalidParent");
  await expect(
    saveCategory(a.user.id, {
      ...categoryInput,
      name: "Salary",
      type: "INCOME",
      parentId: root.id,
    }),
  ).rejects.toThrow("invalidParent");
  await expect(
    saveCategory(a.user.id, { ...categoryInput, name: "Third level", parentId: child.id }),
  ).rejects.toThrow("invalidParent");
  await expect(
    saveCategory(a.user.id, { ...categoryInput, version: 1, parentId: root.id }, root.id),
  ).rejects.toThrow("invalidParent");
  await expect(
    setCategoryArchived(a.user.id, root.id, { version: 1, isArchived: true }),
  ).rejects.toThrow("groupHasChildren");
  await expect(deleteCategory(a.user.id, root.id)).rejects.toThrow("groupHasChildren");
  await expect(
    prisma.category.update({ where: { id: child.id }, data: { parentId: b.old.id } }),
  ).rejects.toThrow();
  expect((await prisma.category.findUniqueOrThrow({ where: { id: child.id } })).parentId).toBe(
    root.id,
  );
  await deleteCategory(a.user.id, child.id);
  await deleteCategory(a.user.id, root.id);
  expect(await prisma.category.findUnique({ where: { id: root.id } })).toBeNull();
});

it("category totals respect local date boundaries, currency, deletion, transfers and ownership", async () => {
  const o = await owner();
  const salary = await prisma.category.create({
    data: { userId: o.user.id, name: "Salary", nameMy: "လစာ", type: "INCOME" },
  });
  const usd = await prisma.financialAccount.create({
    data: { userId: o.user.id, name: "USD", type: "CASH", currency: "USD" },
  });
  const base = {
    userId: o.user.id,
    accountId: o.account.id,
    categoryId: o.old.id,
    type: "EXPENSE" as const,
    currency: "MMK" as const,
    amount: "1.25",
    date: new Date("2026-01-01T17:29:59.999Z"),
  };
  await prisma.transaction.createMany({
    data: [
      base,
      { ...base, amount: "99", date: new Date("2026-01-01T17:30:00Z") },
      { ...base, amount: "55", deletedAt: new Date() },
      { ...base, amount: "44", transferGroupId: crypto.randomUUID() },
      { ...base, amount: "12", accountId: usd.id, currency: "USD" },
      { ...base, type: "INCOME", categoryId: salary.id, amount: "10.50" },
    ],
  });
  const other = await owner();
  await prisma.transaction.create({
    data: {
      ...base,
      userId: other.user.id,
      accountId: other.account.id,
      categoryId: other.old.id,
      amount: "999",
    },
  });
  const params = { preset: "custom", from: "2026-01-01", to: "2026-01-01" };
  const totals = await getCategoryTotals(o.context, params);
  expect(totals.expense).toBe("1.25");
  expect(totals.income).toBe("10.50");
  expect(totals.net).toBe("9.25");
  expect(totals.rows.find((row) => row.id === o.old.id)?.count).toBe(1);
  expect(totals.rows.some((row) => row.id === other.old.id)).toBe(false);
  const dollar = await getCategoryTotals(o.context, { ...params, currency: "USD" });
  expect(dollar.expense).toBe("12.00");
  expect(dollar.income).toBe("0.00");
  const all = await getCategoryTotals(o.context, { preset: "all-time" });
  expect(all.expense).toBe("100.25");
  const invalid = await getCategoryTotals(o.context, {
    preset: "custom",
    from: "2026-01-02",
    to: "2026-01-01",
  });
  expect(invalid.invalidRange).toBe(true);
  expect(invalid.preset).toBe("this-month");
});

it("filtered totals cover all pages and keep currencies separate while excluding transfers and deleted rows", async () => {
  const o = await owner();
  const salary = await prisma.category.create({
    data: { userId: o.user.id, name: "Salary", nameMy: "လစာ", type: "INCOME" },
  });
  const usd = await prisma.financialAccount.create({
    data: { userId: o.user.id, name: "USD", type: "CASH", currency: "USD" },
  });
  const base = {
    userId: o.user.id,
    accountId: o.account.id,
    categoryId: o.old.id,
    type: "EXPENSE" as const,
    currency: "MMK" as const,
    amount: "1.25",
    date: new Date(),
    note: "included",
  };
  await prisma.transaction.createMany({
    data: [
      ...Array.from({ length: 25 }, () => base),
      { ...base, type: "INCOME", categoryId: salary.id, amount: "100" },
      { ...base, currency: "USD", accountId: usd.id, amount: "7.50" },
      { ...base, amount: "999", deletedAt: new Date() },
      { ...base, amount: "555", transferGroupId: crypto.randomUUID() },
      { ...base, amount: "222", note: "unmatched" },
    ],
  });
  const first = await listTransactions(o.context, { search: "included" });
  const second = await listTransactions(o.context, { search: "included", page: 2 });
  expect(first.rows).toHaveLength(20);
  expect(second.rows.length).toBeGreaterThan(0);
  expect(second.totals).toEqual(first.totals);
  expect(first.totals).toEqual([
    { currency: "MMK", income: "100.00", expense: "31.25", net: "68.75" },
    { currency: "USD", income: "0.00", expense: "7.50", net: "-7.50" },
  ]);
  const transfer = await listTransactions(o.context, { type: "TRANSFER", currency: "MMK" });
  expect(transfer.total).toBe(1);
  expect(transfer.totals).toEqual([
    { currency: "MMK", income: "0.00", expense: "0.00", net: "0.00" },
  ]);
  const empty = await listTransactions(o.context, { search: "missing", currency: "THB" });
  expect(empty.totals).toEqual([{ currency: "THB", income: "0.00", expense: "0.00", net: "0.00" }]);
});

it("keeps MMK and THB balances, monthly categories and report totals independent", async () => {
  const o = await owner();
  const thb = await prisma.financialAccount.create({
    data: { userId: o.user.id, name: "THB Cash", type: "CASH", currency: "THB", balance: "1500" },
  });
  await prisma.financialAccount.update({ where: { id: o.account.id }, data: { balance: "80000" } });
  const salary = await prisma.category.create({
    data: { userId: o.user.id, name: "Salary", nameMy: "Salary", type: "INCOME" },
  });
  const base = { userId: o.user.id, date: new Date() };
  await prisma.transaction.createMany({
    data: [
      {
        ...base,
        accountId: o.account.id,
        categoryId: salary.id,
        type: "INCOME",
        currency: "MMK",
        amount: "100000",
      },
      {
        ...base,
        accountId: o.account.id,
        categoryId: o.old.id,
        type: "EXPENSE",
        currency: "MMK",
        amount: "20000",
      },
      {
        ...base,
        accountId: thb.id,
        categoryId: salary.id,
        type: "INCOME",
        currency: "THB",
        amount: "2000",
      },
      {
        ...base,
        accountId: thb.id,
        categoryId: o.old.id,
        type: "EXPENSE",
        currency: "THB",
        amount: "500",
      },
      {
        ...base,
        accountId: thb.id,
        categoryId: o.old.id,
        type: "EXPENSE",
        currency: "THB",
        amount: "9999",
        deletedAt: new Date(),
      },
    ],
  });
  const contexts = selectedCurrencies(undefined, o.context.currency).map((currency) => ({
    ...o.context,
    userId: o.user.id,
    name: "",
    now: new Date(),
    currency,
  }));
  const summaries = await Promise.all(contexts.map(getDashboardSummary));
  expect(
    summaries.map(({ income, expense, balance, currentBalance }) => ({
      income,
      expense,
      balance,
      currentBalance,
    })),
  ).toEqual([
    { income: "100000.00", expense: "20000.00", balance: "80000.00", currentBalance: "80000.00" },
    { income: "2000.00", expense: "500.00", balance: "1500.00", currentBalance: "1500.00" },
  ]);
  const categories = await getCategories(o.context);
  expect(categories.categories.find((c) => c.id === o.old.id)?.monthlyTotals).toEqual([
    { currency: "MMK", amount: "20000.00" },
    { currency: "THB", amount: "500.00" },
  ]);
  const user = await reportUser();
  for (const [currency, expense] of [
    ["MMK", "20000.00"],
    ["THB", "500.00"],
  ]) {
    expect((await getCategoryTotals(o.context, { currency })).expense).toBe(expense);
    expect((await getReportData(user, { currency })).summary.expense).toBe(expense);
  }
  expect(selectedCurrencies("MMK", "THB")).toEqual(["MMK"]);
  expect(selectedCurrencies("both", "USD")).toEqual(["MMK", "THB", "USD"]);
  expect(selectedCurrencies(undefined, "USD")).toEqual(["USD"]);
});
