import { beforeEach, afterAll, it, expect, vi } from "vitest";
const { authMock } = vi.hoisted(() => ({ authMock: vi.fn() }));
vi.mock("@/auth", () => ({ auth: authMock }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  cache: <T>(fn: T) => fn,
}));
import { prisma } from "@/lib/prisma";
import { resetTestDatabase } from "../../scripts/test-db";
import { dashboardPeriod } from "@/lib/dashboard/math";
import {
  createAccountLoan,
  repayAccountLoan,
  reverseAccountLoanPayment,
  cancelAccountLoan,
  listAccountLoans,
} from "@/lib/account-loans/service";
import { writeTransaction } from "@/lib/transactions/service";
import { getDashboardSummary, getDashboardRecent } from "@/lib/queries/dashboard";
import { listTransactions } from "@/lib/queries/transactions";
import { getAccountLoanTotals } from "@/lib/queries/account-loan-totals";
import { accountAction } from "@/lib/settings/accounts";
import * as route from "@/app/api/account-loans/route";
beforeEach(async () => {
  await resetTestDatabase();
  authMock.mockResolvedValue(null);
});
it("Reports count each internal loan/payment once by its own date and currency, exclude reversals/cancellations and preserve decimal precision", async () => {
  const f = await fixture();
  const yesterday = new Date(`${f.context.today}T12:00:00Z`);
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  const start = yesterday.toISOString().slice(0, 10);
  const id = await createAccountLoan(f.context, { ...f.input, date: start });
  const payment = await repayAccountLoan(f.context, id, f.payment("2000"));
  expect(await getAccountLoanTotals(f.user.id, start, f.context.today, ["MMK"])).toEqual(
    expect.arrayContaining([
      { type: "LOAN", currency: "MMK", amount: "10000.00", count: 1 },
      { type: "REPAYMENT", currency: "MMK", amount: "2000.00", count: 1 },
    ]),
  );
  expect(await getAccountLoanTotals(f.user.id, f.context.today, f.context.today, ["MMK"])).toEqual([
    { type: "REPAYMENT", currency: "MMK", amount: "2000.00", count: 1 },
  ]);
  expect(await getAccountLoanTotals(f.user.id, start, start, ["MMK"])).toEqual([
    { type: "LOAN", currency: "MMK", amount: "10000.00", count: 1 },
  ]);
  expect(await getAccountLoanTotals(f.user.id, start, f.context.today, ["THB"])).toEqual([]);
  expect(await getAccountLoanTotals(f.user.id, start, f.context.today, [])).toEqual([]);
  const other = await prisma.user.create({ data: { email: "other-report-loans@example.test" } });
  expect(await getAccountLoanTotals(other.id, start, f.context.today, ["MMK"])).toEqual([]);
  await repayAccountLoan(f.context, id, f.payment("1000"));
  await reverseAccountLoanPayment(f.user.id, id, payment);
  expect(await getAccountLoanTotals(f.user.id, f.context.today, f.context.today, ["MMK"])).toEqual([
    { type: "REPAYMENT", currency: "MMK", amount: "1000.00", count: 1 },
  ]);
  const a = await prisma.financialAccount.create({
    data: { userId: f.user.id, name: "USD lender", currency: "USD", balance: "1000" },
  });
  const b = await prisma.financialAccount.create({
    data: { userId: f.user.id, name: "USD borrower", currency: "USD" },
  });
  for (const amount of ["0.15", "0.10"]) {
    const loan = await createAccountLoan(f.context, {
      ...f.input,
      lenderAccountId: a.id,
      borrowerAccountId: b.id,
      amount,
      requestKey: crypto.randomUUID(),
    });
    await repayAccountLoan(f.context, loan, f.payment("0.05"));
  }
  const cancelled = await createAccountLoan(f.context, {
    ...f.input,
    lenderAccountId: a.id,
    borrowerAccountId: b.id,
    amount: "0.01",
    requestKey: crypto.randomUUID(),
  });
  await cancelAccountLoan(f.user.id, cancelled, 1);
  expect(await getAccountLoanTotals(f.user.id, start, f.context.today, ["USD"])).toEqual(
    expect.arrayContaining([
      { type: "LOAN", currency: "USD", amount: "0.25", count: 2 },
      { type: "REPAYMENT", currency: "USD", amount: "0.10", count: 2 },
    ]),
  );
  expect(
    await getDashboardSummary({ ...f.context, userId: f.user.id, name: "Test", now: new Date() }),
  ).toMatchObject({ income: "0.00", expense: "0.00" });
});
afterAll(() => prisma.$disconnect());
async function fixture() {
  const user = await prisma.user.create({
    data: {
      email: `${crypto.randomUUID()}@example.test`,
      language: "en",
      emailVerified: new Date(),
    },
  });
  const a = await prisma.financialAccount.create({
    data: { userId: user.id, name: "Account A", currency: "MMK", balance: "100000" },
  });
  const b = await prisma.financialAccount.create({
    data: { userId: user.id, name: "Account B", currency: "MMK", balance: "50000" },
  });
  const context = {
    id: user.id,
    currency: user.currency,
    language: user.language,
    ...dashboardPeriod(new Date(), user.timeZone),
  };
  const input = {
    lenderAccountId: a.id,
    borrowerAccountId: b.id,
    amount: "10000",
    date: context.today,
    requestKey: crypto.randomUUID(),
  };
  const payment = (amount: string) => ({
    amount,
    date: context.today,
    requestKey: crypto.randomUUID(),
  });
  const balances = async () =>
    Promise.all(
      [a, b].map(async (x) =>
        (await prisma.financialAccount.findUniqueOrThrow({ where: { id: x.id } })).balance.toFixed(
          2,
        ),
      ),
    );
  return { user, a, b, context, input, payment, balances };
}
it("matches A=100000 B=50000 → lend 10000 → spend 60000 → income 50000 → repay in installments; loan cash is excluded from every income/expense scope", async () => {
  const f = await fixture();
  const id = await createAccountLoan(f.context, f.input);
  expect(await f.balances()).toEqual(["90000.00", "60000.00"]);
  expect(await createAccountLoan(f.context, f.input)).toBe(id);
  expect(await f.balances()).toEqual(["90000.00", "60000.00"]);
  for (const [type, amount] of [
    ["EXPENSE", "60000"],
    ["INCOME", "50000"],
  ] as const) {
    const c = await prisma.category.create({
      data: { userId: f.user.id, name: type, nameMy: type, type },
    });
    await writeTransaction(f.context, {
      kind: type,
      currency: "MMK",
      amount,
      accountId: f.b.id,
      categoryId: c.id,
      date: f.context.today,
      requestKey: crypto.randomUUID(),
    });
  }
  const partial = f.payment("2000");
  const p = await repayAccountLoan(f.context, id, partial);
  expect(await repayAccountLoan(f.context, id, partial)).toBe(p);
  expect((await listAccountLoans(f.user.id))[0]).toMatchObject({
    remaining: "8000.00",
    paid: "2000.00",
  });
  await repayAccountLoan(f.context, id, f.payment("8000"));
  expect(await f.balances()).toEqual(["100000.00", "40000.00"]);
  expect((await listAccountLoans(f.user.id))[0].remaining).toBe("0.00");
  for (const accountId of [undefined, f.a.id, f.b.id]) {
    const ctx = { ...f.context, userId: f.user.id, name: "Test", now: new Date(), accountId };
    expect(await getDashboardSummary(ctx)).toMatchObject({
      income: accountId === f.a.id ? "0.00" : "50000.00",
      expense: accountId === f.a.id ? "0.00" : "60000.00",
    });
    expect((await listTransactions(f.context, accountId ? { account: accountId } : {})).total).toBe(
      accountId === f.a.id ? 3 : accountId === f.b.id ? 5 : 8,
    );
    expect(
      (await listTransactions(f.context, accountId ? { account: accountId } : {})).totals,
    ).toEqual([
      {
        currency: "MMK",
        income: accountId === f.a.id ? "0.00" : "50000.00",
        expense: accountId === f.a.id ? "0.00" : "60000.00",
        net: accountId === f.a.id ? "0.00" : "-10000.00",
      },
    ]);
  }
  expect(await prisma.debt.count()).toBe(0);
});
it("loan ledger keeps shared pagination, directions, filters and totals correct and removes cancelled/reversed events", async () => {
  const f = await fixture();
  const id = await createAccountLoan(f.context, { ...f.input, note: "Opening loan note" });
  const payment = await repayAccountLoan(f.context, id, {
    ...f.payment("2000"),
    note: "Installment note",
  });
  const opening = await listTransactions(f.context, { type: "ACCOUNT_LOAN" });
  expect(opening.total).toBe(2);
  expect(new Set(opening.rows.map((r) => r.id)).size).toBe(2);
  expect(opening.rows.map((r) => [r.accountId, r.type]).sort()).toEqual(
    [
      [f.a.id, "EXPENSE"],
      [f.b.id, "INCOME"],
    ].sort(),
  );
  expect(opening.rows.every((r) => r.loanId === id && r.kind === "ACCOUNT_LOAN")).toBe(true);
  expect(opening.totals[0]).toMatchObject({ income: "0.00", expense: "0.00", net: "0.00" });
  const repayment = await listTransactions(f.context, {
    type: "ACCOUNT_REPAYMENT",
    account: f.b.id,
    currency: "MMK",
    from: f.context.today,
    to: f.context.today,
    min: "1999",
    max: "2001",
    search: "Installment",
  });
  expect(repayment.total).toBe(1);
  expect(repayment.rows[0]).toMatchObject({
    kind: "ACCOUNT_REPAYMENT",
    accountId: f.b.id,
    type: "EXPENSE",
    amount: "2000.00",
    localDate: f.context.today,
    loanId: id,
  });
  expect((await listTransactions(f.context, { type: "INCOME", account: f.b.id })).total).toBe(0);
  expect((await listTransactions(f.context, { type: "TRANSFER" })).total).toBe(0);
  expect((await listTransactions(f.context, { category: "nonexistent" })).total).toBe(0);
  expect((await listTransactions(f.context, { currency: "THB" })).total).toBe(0);
  expect((await listTransactions(f.context, { search: "missing" })).total).toBe(0);
  const other = await prisma.user.create({ data: { email: "other-ledger@example.test" } });
  expect((await listTransactions({ ...f.context, id: other.id }, {})).total).toBe(0);
  await reverseAccountLoanPayment(f.user.id, id, payment);
  expect((await listTransactions(f.context, { type: "ACCOUNT_REPAYMENT" })).total).toBe(0);
  for (let i = 0; i < 12; i++) await repayAccountLoan(f.context, id, f.payment("1"));
  const first = await listTransactions(f.context, { sort: "amount_asc" });
  const second = await listTransactions(f.context, { sort: "amount_asc", page: 2 });
  expect(first.total).toBe(26);
  expect(first.rows).toHaveLength(20);
  expect(second.rows).toHaveLength(6);
  expect(new Set([...first.rows, ...second.rows].map((r) => r.id)).size).toBe(26);
  const spare = await createAccountLoan(f.context, {
    ...f.input,
    amount: "1",
    requestKey: crypto.randomUUID(),
  });
  await cancelAccountLoan(f.user.id, spare, 1);
  expect((await listTransactions(f.context, {})).total).toBe(26);
});
it("Overview recent includes internal loan legs per account/currency, keeps last ten and omits reversals without inflating summary", async () => {
  const f = await fixture();
  const id = await createAccountLoan(f.context, { ...f.input, note: "Recent opening" });
  const payment = await repayAccountLoan(f.context, id, {
    ...f.payment("2000"),
    note: "Recent repayment",
  });
  const ctx = { ...f.context, userId: f.user.id, name: "Test", now: new Date() };
  const all = await getDashboardRecent(ctx);
  expect(all).toHaveLength(4);
  expect(all.slice(0, 2).every((row) => row.loanKind === "ACCOUNT_REPAYMENT")).toBe(true);
  expect(all.every((row) => row.loanId === id)).toBe(true);
  const a = await getDashboardRecent({ ...ctx, accountId: f.a.id });
  expect(a).toHaveLength(2);
  expect(a).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        loanKind: "ACCOUNT_LOAN",
        type: "EXPENSE",
        amount: "10000.00",
        account: "Account A",
      }),
      expect.objectContaining({
        loanKind: "ACCOUNT_REPAYMENT",
        type: "INCOME",
        amount: "2000.00",
        account: "Account A",
      }),
    ]),
  );
  const b = await getDashboardRecent({ ...ctx, accountId: f.b.id });
  expect(b).toHaveLength(2);
  expect(b).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ loanKind: "ACCOUNT_LOAN", type: "INCOME" }),
      expect.objectContaining({ loanKind: "ACCOUNT_REPAYMENT", type: "EXPENSE" }),
    ]),
  );
  expect(await getDashboardRecent({ ...ctx, currency: "THB" })).toEqual([]);
  const other = await prisma.user.create({ data: { email: "other-recent-loans@example.test" } });
  expect(await getDashboardRecent({ ...ctx, userId: other.id })).toEqual([]);
  for (const accountId of [undefined, f.a.id, f.b.id])
    expect(await getDashboardSummary({ ...ctx, accountId })).toMatchObject({
      income: "0.00",
      expense: "0.00",
      balance: "0.00",
    });
  await reverseAccountLoanPayment(f.user.id, id, payment);
  expect((await getDashboardRecent(ctx)).every((row) => row.loanKind === "ACCOUNT_LOAN")).toBe(
    true,
  );
  for (let i = 0; i < 12; i++)
    await repayAccountLoan(f.context, id, { ...f.payment("1"), note: `Recent ${i}` });
  const recent = await getDashboardRecent({ ...ctx, now: new Date() });
  expect(recent).toHaveLength(10);
  expect(new Set(recent.map((row) => row.id)).size).toBe(10);
  expect(recent.every((row) => row.loanKind === "ACCOUNT_REPAYMENT")).toBe(true);
  expect(recent[0].note).toBe("Recent 11");
  const cancelled = await createAccountLoan(f.context, {
    ...f.input,
    amount: "1",
    requestKey: crypto.randomUUID(),
  });
  await cancelAccountLoan(f.user.id, cancelled, 1);
  expect(
    (await getDashboardRecent({ ...ctx, now: new Date() })).some((row) => row.loanId === cancelled),
  ).toBe(false);
});
it("rejects insufficient funds, foreign/different-currency/same accounts, future dates and overpayment without partial balance changes", async () => {
  const f = await fixture();
  const foreign = await prisma.user.create({ data: { email: "other@example.test" } });
  const other = await prisma.financialAccount.create({
    data: { userId: foreign.id, name: "Other", currency: "MMK" },
  });
  const thb = await prisma.financialAccount.create({
    data: { userId: f.user.id, name: "THB", currency: "THB" },
  });
  for (const change of [
    { amount: "100001" },
    { borrowerAccountId: other.id },
    { borrowerAccountId: thb.id },
    { borrowerAccountId: f.a.id },
    { date: "2099-01-01" },
  ])
    await expect(
      createAccountLoan(f.context, { ...f.input, ...change, requestKey: crypto.randomUUID() }),
    ).rejects.toThrow();
  expect(await f.balances()).toEqual(["100000.00", "50000.00"]);
  const id = await createAccountLoan(f.context, f.input);
  await expect(repayAccountLoan(f.context, id, f.payment("10001"))).rejects.toThrow("overpayment");
  await expect(
    repayAccountLoan({ ...f.context, id: foreign.id }, id, f.payment("1")),
  ).rejects.toThrow("notFound");
  await prisma.financialAccount.update({ where: { id: f.b.id }, data: { balance: "0" } });
  await expect(repayAccountLoan(f.context, id, f.payment("1"))).rejects.toThrow(
    "insufficientFunds",
  );
  const account = await prisma.financialAccount.findUniqueOrThrow({ where: { id: f.b.id } });
  await expect(accountAction(f.user.id, f.b.id, account.version, "delete")).rejects.toThrow(
    "accountHasLoan",
  );
  expect(await prisma.accountLoanPayment.count()).toBe(0);
  expect((await listAccountLoans(f.user.id))[0].remaining).toBe("10000.00");
});
it("serializes concurrent repayments, supports reversal and cancellation, and keeps referenced zero-balance accounts archived", async () => {
  const f = await fixture();
  const id = await createAccountLoan(f.context, f.input);
  const results = await Promise.allSettled([
    repayAccountLoan(f.context, id, f.payment("6000")),
    repayAccountLoan(f.context, id, f.payment("6000")),
  ]);
  expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  const payment = await prisma.accountLoanPayment.findFirstOrThrow({ where: { loanId: id } });
  expect(await f.balances()).toEqual(["96000.00", "54000.00"]);
  await expect(cancelAccountLoan(f.user.id, id, 2)).rejects.toThrow("hasPayments");
  await reverseAccountLoanPayment(f.user.id, id, payment.id);
  await reverseAccountLoanPayment(f.user.id, id, payment.id);
  expect(await f.balances()).toEqual(["90000.00", "60000.00"]);
  const loan = await prisma.accountLoan.findUniqueOrThrow({ where: { id } });
  await expect(cancelAccountLoan(f.user.id, id, loan.version - 1)).rejects.toThrow("conflict");
  await cancelAccountLoan(f.user.id, id, loan.version);
  expect(await f.balances()).toEqual(["100000.00", "50000.00"]);
  expect(await listAccountLoans(f.user.id)).toEqual([]);
  await prisma.financialAccount.update({ where: { id: f.b.id }, data: { balance: "0" } });
  const account = await prisma.financialAccount.findUniqueOrThrow({ where: { id: f.b.id } });
  expect(await accountAction(f.user.id, f.b.id, account.version, "delete")).toBe("archived");
});
it("API requires login/MFA and same origin; accepts valid authenticated account loans", async () => {
  const f = await fixture();
  const req = (origin = process.env.APP_URL!) =>
    new Request(`${process.env.APP_URL}/api/account-loans`, {
      method: "POST",
      headers: { origin, "content-type": "application/json" },
      body: JSON.stringify(f.input),
    });
  expect((await route.POST(req())).status).toBe(401);
  authMock.mockResolvedValue({ user: { id: f.user.id, mfaVerified: false, sessionVersion: 0 } });
  expect((await route.POST(req())).status).toBe(403);
  authMock.mockResolvedValue({ user: { id: f.user.id, mfaVerified: true, sessionVersion: 0 } });
  expect((await route.POST(req("https://other.example"))).status).toBe(403);
  expect((await route.POST(req())).status).toBe(201);
  expect(await f.balances()).toEqual(["90000.00", "60000.00"]);
});
