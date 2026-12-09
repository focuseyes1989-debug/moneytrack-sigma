import { beforeEach, afterAll, it, expect } from "vitest";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { saveDebt, payDebt, voidDebtPayment, deleteDebt, listDebts } from "@/lib/debts/service";
import { resetTestDatabase } from "../../scripts/test-db";
import type { TransactionUser } from "@/lib/transactions/access";
import { dashboardPeriod } from "@/lib/dashboard/math";
import { getDebtTotals } from "@/lib/queries/debt-totals";
beforeEach(resetTestDatabase);
afterAll(() => prisma.$disconnect());
it("keeps MMK THB and USD balances separate with exact cent amounts", async () => {
  const { user } = await fixture();
  for (const currency of ["MMK", "THB", "USD"] as const) {
    const account = await prisma.financialAccount.create({
      data: { userId: user.id, name: currency, currency, balance: "100" },
    });
    const id = await saveDebt(user, { ...debt("RECEIVABLE"), currency, amount: "10.25" });
    await payDebt(user, id, payment(account.id, "0.15"));
    expect(
      (
        await prisma.financialAccount.findUniqueOrThrow({ where: { id: account.id } })
      ).balance.toFixed(2),
    ).toBe("100.15");
    expect((await listDebts(user.id)).find((row) => row.id === id)?.remaining).toBe("10.10");
  }
});
async function fixture() {
  const row = await prisma.user.create({ data: { email: `${randomUUID()}@example.test` } });
  const user: TransactionUser = {
    ...row,
    ...dashboardPeriod(new Date("2026-12-07T12:00:00Z"), row.timeZone),
  };
  const account = await prisma.financialAccount.create({
    data: { userId: row.id, name: "Cash", currency: "MMK", balance: "1000" },
  });
  return { user, account };
}
const debt = (type: "PAYABLE" | "RECEIVABLE" = "PAYABLE") => ({
  person: "Test person",
  type,
  currency: "MMK",
  amount: "100",
  date: "2026-12-01",
  dueDate: "2026-12-31",
  requestKey: randomUUID(),
});
const payment = (accountId: string, amount = "40") => ({
  accountId,
  amount,
  date: "2026-12-07",
  requestKey: randomUUID(),
});
it("pays and collects principal without income/expense entries; retries and reversal are idempotent", async () => {
  const { user, account } = await fixture();
  const input = debt();
  const id = await saveDebt(user, input);
  expect(await saveDebt(user, input)).toBe(id);
  const p = payment(account.id);
  const ids = await Promise.all([payDebt(user, id, p), payDebt(user, id, p)]);
  expect(ids[0]).toBe(ids[1]);
  expect(
    (
      await prisma.financialAccount.findUniqueOrThrow({ where: { id: account.id } })
    ).balance.toFixed(2),
  ).toBe("960.00");
  expect((await listDebts(user.id))[0].remaining).toBe("60.00");
  expect(await getDebtTotals(user.id)).toEqual([
    { type: "PAYABLE", currency: "MMK", remaining: "60.00", count: 1 },
  ]);
  await expect(payDebt(user, id, payment(account.id, "61"))).rejects.toMatchObject({
    code: "overpayment",
  });
  await Promise.all([voidDebtPayment(user.id, id, ids[0]), voidDebtPayment(user.id, id, ids[0])]);
  expect(
    (
      await prisma.financialAccount.findUniqueOrThrow({ where: { id: account.id } })
    ).balance.toFixed(2),
  ).toBe("1000.00");
  const receive = await saveDebt(user, debt("RECEIVABLE"));
  await payDebt(user, receive, payment(account.id, "100"));
  // Settled receivables are excluded; reversed payments restore payable totals.
  expect(await getDebtTotals(user.id)).toEqual([
    { type: "PAYABLE", currency: "MMK", remaining: "100.00", count: 1 },
  ]);
  expect(
    (
      await prisma.financialAccount.findUniqueOrThrow({ where: { id: account.id } })
    ).balance.toFixed(2),
  ).toBe("1100.00");
  expect(await prisma.transaction.count()).toBe(0);
  const current = (await listDebts(user.id)).find((d) => d.id === id)!;
  await deleteDebt(user.id, id, current.version);
  expect(await getDebtTotals(user.id)).toEqual([]);
  expect((await listDebts(user.id)).find((d) => d.id === id)).toBeUndefined();
});
it("isolates owners and currencies, rejects invalid dates, protects paid balances and concurrent overpayments", async () => {
  const { user, account } = await fixture();
  const other = await fixture();
  const input = debt();
  const id = await saveDebt(user, input);
  await expect(payDebt(other.user, id, payment(other.account.id))).rejects.toMatchObject({
    code: "notFound",
  });
  await expect(payDebt(user, id, payment(other.account.id))).rejects.toMatchObject({
    code: "invalidAccount",
  });
  const thb = await prisma.financialAccount.create({
    data: { userId: user.id, name: "THB", currency: "THB" },
  });
  await expect(payDebt(user, id, payment(thb.id))).rejects.toMatchObject({
    code: "invalidAccount",
  });
  await expect(
    payDebt(user, id, { ...payment(account.id), date: "2026-11-30" }),
  ).rejects.toMatchObject({ code: "invalidDate" });
  const outcomes = await Promise.allSettled([
    payDebt(user, id, payment(account.id, "60")),
    payDebt(user, id, payment(account.id, "60")),
  ]);
  expect(outcomes.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  const row = (await listDebts(user.id))[0];
  expect(row.remaining).toBe("40.00");
  await expect(
    saveDebt(user, { ...input, amount: "50", version: row.version }, id),
  ).rejects.toMatchObject({ code: "belowPaid" });
  await expect(deleteDebt(user.id, id, row.version)).rejects.toMatchObject({ code: "hasPayments" });
  await expect(saveDebt(user, { ...input, version: 1 }, id)).rejects.toMatchObject({
    code: "conflict",
  });
  expect(
    (
      await prisma.financialAccount.findUniqueOrThrow({ where: { id: account.id } })
    ).balance.toFixed(2),
  ).toBe("940.00");
});
