import { beforeEach, afterAll, it, expect } from "vitest";
import { prisma } from "@/lib/prisma";
import { ensureCurrencyAccount } from "@/lib/settings/accounts";
import { resetTestDatabase } from "../../scripts/test-db";

beforeEach(resetTestDatabase);
afterAll(() => prisma.$disconnect());

it("concurrent requests create one zero-balance account and reuse it", async () => {
  const user = await prisma.user.create({ data: { email: "currency@example.test" } });
  const results = await Promise.all(
    Array.from({ length: 5 }, () => ensureCurrencyAccount(user.id, "THB")),
  );
  expect(new Set(results.map((a) => a.id)).size).toBe(1);
  const rows = await prisma.financialAccount.findMany({ where: { userId: user.id } });
  expect(rows).toHaveLength(1);
  expect(rows[0].balance.toFixed(2)).toBe("0.00");
  expect(rows[0].isDefault).toBe(true);
  await prisma.financialAccount.update({ where: { id: rows[0].id }, data: { balance: "123.45" } });
  expect((await ensureCurrencyAccount(user.id, "THB")).id).toBe(rows[0].id);
  expect(
    (
      await prisma.financialAccount.findUniqueOrThrow({ where: { id: rows[0].id } })
    ).balance.toFixed(2),
  ).toBe("123.45");
});

it("preserves archived accounts and separates owners and currencies", async () => {
  const user = await prisma.user.create({ data: { email: "archived@example.test" } });
  const other = await prisma.user.create({ data: { email: "other@example.test" } });
  const archived = await prisma.financialAccount.create({
    data: {
      userId: user.id,
      name: "USD Cash",
      currency: "USD",
      balance: "42.50",
      isArchived: true,
    },
  });
  const active = await ensureCurrencyAccount(user.id, "USD");
  expect(active.name).toBe("USD Cash (2)");
  expect(active.id).not.toBe(archived.id);
  const unchanged = await prisma.financialAccount.findUniqueOrThrow({ where: { id: archived.id } });
  expect(unchanged.isArchived).toBe(true);
  expect(unchanged.balance.toFixed(2)).toBe("42.50");
  expect((await ensureCurrencyAccount(other.id, "USD")).id).not.toBe(active.id);
  expect((await ensureCurrencyAccount(user.id, "THB")).currency).toBe("THB");
});
