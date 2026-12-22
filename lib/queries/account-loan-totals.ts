import "server-only";
import { Prisma, type Currency } from "@prisma/client";
import { prisma } from "@/lib/prisma";

/** Count each loan/repayment once, not the two account legs shown in Transactions. */
export async function getAccountLoanTotals(
  userId: string,
  from: string,
  to: string,
  currencies: Currency[],
) {
  if (!currencies.length) return [];
  const rows = await prisma.$queryRaw<
    { type: "LOAN" | "REPAYMENT"; currency: Currency; amount: Prisma.Decimal; count: number }[]
  >`
    SELECT 'LOAN' AS type,l.currency,SUM(l.amount) AS amount,COUNT(*)::int AS count
    FROM "AccountLoan" l
    WHERE l."userId"=${userId} AND l."cancelledAt" IS NULL
      AND l.date>=${from}::date AND l.date<=${to}::date
      AND l.currency::text IN (${Prisma.join(currencies)})
    GROUP BY l.currency
    UNION ALL
    SELECT 'REPAYMENT' AS type,l.currency,SUM(p.amount) AS amount,COUNT(*)::int AS count
    FROM "AccountLoanPayment" p JOIN "AccountLoan" l ON l.id=p."loanId" AND l."userId"=p."userId"
    WHERE p."userId"=${userId} AND l."userId"=${userId}
      AND p."voidedAt" IS NULL AND l."cancelledAt" IS NULL
      AND p.date>=${from}::date AND p.date<=${to}::date
      AND l.currency::text IN (${Prisma.join(currencies)})
    GROUP BY l.currency`;
  return rows.map((row) => ({ ...row, amount: row.amount.toFixed(2) }));
}
export type AccountLoanTotals = Awaited<ReturnType<typeof getAccountLoanTotals>>;
