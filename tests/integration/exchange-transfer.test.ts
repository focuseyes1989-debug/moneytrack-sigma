import { beforeEach, afterAll, it, expect, vi } from "vitest";
vi.mock("@/auth", () => ({ auth: vi.fn() }));
import { prisma } from "@/lib/prisma";
import { resetTestDatabase } from "../../scripts/test-db";
import { dashboardPeriod } from "@/lib/dashboard/math";
import { writeTransaction, deleteTransactions } from "@/lib/transactions/service";
import { getTransaction, listTransactions } from "@/lib/queries/transactions";
import { generateOccurrence } from "@/lib/recurring/service";

beforeEach(resetTestDatabase);
afterAll(() => prisma.$disconnect());
async function fixture() {
  const user = await prisma.user.create({ data: { email: "exchange@example.test" } });
  const source = await prisma.financialAccount.create({
    data: { userId: user.id, name: "MMK", currency: "MMK", balance: "1000000" },
  });
  const target = await prisma.financialAccount.create({
    data: { userId: user.id, name: "THB", currency: "THB" },
  });
  const context = {
    id: user.id,
    currency: user.currency,
    language: user.language,
    ...dashboardPeriod(new Date(), user.timeZone),
  };
  const input = {
    kind: "TRANSFER",
    accountId: source.id,
    toAccountId: target.id,
    currency: "MMK",
    amount: "100000",
    exchangeRate: "0.008",
    date: context.today,
    requestKey: crypto.randomUUID(),
  };
  const balances = async () => [
    (await prisma.financialAccount.findUniqueOrThrow({ where: { id: source.id } })).balance.toFixed(
      2,
    ),
    (await prisma.financialAccount.findUniqueOrThrow({ where: { id: target.id } })).balance.toFixed(
      2,
    ),
  ];
  return { context, source, target, input, balances };
}
it("creates, edits from either side, excludes totals, and deletes both currency legs atomically", async () => {
  const { context, input, balances } = await fixture();
  const id = await writeTransaction(context, input);
  expect(await balances()).toEqual(["900000.00", "800.00"]);
  expect(await writeTransaction(context, input)).toBe(id);
  expect(await balances()).toEqual(["900000.00", "800.00"]);
  const first = await getTransaction(context, id);
  expect(first.exchangeRate).toBe("0.008");
  const incoming = await prisma.transaction.findFirstOrThrow({
    where: { transferGroupId: first.transferGroupId, type: "INCOME", deletedAt: null },
  });
  expect(incoming.currency).toBe("THB");
  expect(incoming.amount.toFixed(2)).toBe("800.00");
  expect((await listTransactions(context, {})).totals).toEqual([
    { currency: "MMK", income: "0.00", expense: "0.00", net: "0.00" },
  ]);
  await writeTransaction(
    context,
    { ...input, version: first.version, amount: "200000", exchangeRate: "0.01" },
    incoming.id,
  );
  expect(await balances()).toEqual(["800000.00", "2000.00"]);
  const edited = await getTransaction(context, id);
  expect(edited.exchangeRate).toBe("0.01");
  await deleteTransactions(context, { ids: [id] });
  expect(await balances()).toEqual(["1000000.00", "0.00"]);
  expect(await prisma.transaction.count({ where: { deletedAt: null } })).toBe(0);
});
it("rejects invalid conversions and foreign targets without changing balances", async () => {
  const { context, input, balances } = await fixture();
  for (const exchangeRate of ["", "0", "-1", "0.00000000001", "100000000000000000"])
    await expect(writeTransaction(context, { ...input, exchangeRate })).rejects.toThrow();
  const other = await prisma.user.create({ data: { email: "other@example.test" } });
  const foreign = await prisma.financialAccount.create({
    data: { userId: other.id, name: "USD", currency: "USD" },
  });
  await expect(writeTransaction(context, { ...input, toAccountId: foreign.id })).rejects.toThrow();
  expect(await balances()).toEqual(["1000000.00", "0.00"]);
  expect(await prisma.transaction.count()).toBe(0);
});
it.each([false, true])(
  "recurring transfers retain their fixed rate and generate matching currency legs once (inverse=%s)",
  async (inverse) => {
    const { context, input, balances } = await fixture();
    const id = await writeTransaction(context, {
      ...input,
      exchangeRate: inverse ? "125" : "0.008",
      exchangeRateInverse: inverse,
      recurring: true,
      frequency: "DAILY",
    });
    const row = await prisma.transaction.findUniqueOrThrow({ where: { id } });
    const rule = await prisma.recurringRule.findUniqueOrThrow({
      where: { id: row.recurringRuleId! },
    });
    await generateOccurrence(rule.id, context.id, new Date(rule.nextRunAt.getTime() + 1000));
    expect(await balances()).toEqual(["800000.00", "1600.00"]);
    await generateOccurrence(rule.id, context.id, new Date(rule.nextRunAt.getTime() + 1000));
    expect(await balances()).toEqual(["800000.00", "1600.00"]);
  },
);
it("persists inverse quotes, edits both balances and restores them on delete", async () => {
  const { context, input, balances } = await fixture();
  const id = await writeTransaction(context, {
    ...input,
    exchangeRate: "125",
    exchangeRateInverse: true,
  });
  expect(await balances()).toEqual(["900000.00", "800.00"]);
  const detail = await getTransaction(context, id);
  expect(detail.exchangeRate).toBe("125");
  expect(detail.exchangeRateInverse).toBe(true);
  await writeTransaction(
    context,
    { ...input, exchangeRate: "100", exchangeRateInverse: true, version: detail.version },
    id,
  );
  expect(await balances()).toEqual(["900000.00", "1000.00"]);
  await deleteTransactions(context, { ids: [id] });
  expect(await balances()).toEqual(["1000000.00", "0.00"]);
});
