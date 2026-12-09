import "server-only";
import { Prisma, type Currency, type DebtType } from "@prisma/client";
import { prisma } from "@/lib/prisma";

/** Principal cash flows in the report's inclusive calendar dates, separate from income/expense. */
export async function getDebtPaymentTotals(
  userId: string,
  from: string,
  to: string,
  currencies: Currency[],
) {
  if (!currencies.length) return [];
  const rows = await prisma.$queryRaw<
    { type: DebtType; currency: Currency; amount: Prisma.Decimal; count: number }[]
  >`
    SELECT d.type,p.currency,SUM(p.amount) AS amount,COUNT(*)::int AS count
    FROM "DebtPayment" p JOIN "Debt" d ON d.id=p."debtId" AND d."userId"=p."userId"
    WHERE p."userId"=${userId} AND d."userId"=${userId}
      AND p."voidedAt" IS NULL AND d."deletedAt" IS NULL
      AND p.date>=${from}::date AND p.date<=${to}::date
      AND p.currency::text IN (${Prisma.join(currencies)})
    GROUP BY d.type,p.currency
  `;
  return rows.map((row) => ({ ...row, amount: row.amount.toFixed(2) }));
}
export type DebtPaymentTotals = Awaited<ReturnType<typeof getDebtPaymentTotals>>;
