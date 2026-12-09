import "server-only";
import { Prisma, type Currency, type DebtType } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export async function getDebtTotals(userId: string) {
  const rows = await prisma.$queryRaw<
    { type: DebtType; currency: Currency; remaining: Prisma.Decimal; count: number }[]
  >`
    SELECT d.type, d.currency, SUM(d.amount - COALESCE(p.paid, 0)) AS remaining,
           COUNT(*)::int AS count
    FROM "Debt" d
    LEFT JOIN (
      SELECT "debtId", SUM(amount) AS paid FROM "DebtPayment"
      WHERE "userId" = ${userId} AND "voidedAt" IS NULL
      GROUP BY "debtId"
    ) p ON p."debtId" = d.id
    WHERE d."userId" = ${userId} AND d."deletedAt" IS NULL
      AND d.amount > COALESCE(p.paid, 0)
    GROUP BY d.type, d.currency
  `;
  return rows.map((row) => ({ ...row, remaining: row.remaining.toFixed(2) }));
}
export type DebtTotals = Awaited<ReturnType<typeof getDebtTotals>>;
