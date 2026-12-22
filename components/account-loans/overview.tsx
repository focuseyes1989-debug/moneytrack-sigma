import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { formatCurrencyMoney } from "@/lib/currency-display";
import type { DashboardContext, Currency } from "@/lib/dashboard/types";

export async function AccountLoansOverview({ ctx }: { ctx: DashboardContext }) {
  const rows = await prisma.$queryRaw<
    {
      id: string;
      currency: Currency;
      remaining: Prisma.Decimal;
      lender: string;
      borrower: string;
      balance: Prisma.Decimal;
    }[]
  >`
    SELECT l.id,l.currency,l.amount-COALESCE(p.paid,0) AS remaining,
      a.name AS lender,b.name AS borrower,b.balance
    FROM "AccountLoan" l
    JOIN "FinancialAccount" a ON a.id=l."lenderAccountId" AND a."userId"=l."userId"
    JOIN "FinancialAccount" b ON b.id=l."borrowerAccountId" AND b."userId"=l."userId"
    LEFT JOIN (SELECT "loanId",SUM(amount) AS paid FROM "AccountLoanPayment" WHERE "userId"=${ctx.userId} AND "voidedAt" IS NULL GROUP BY "loanId") p ON p."loanId"=l.id
    WHERE l."userId"=${ctx.userId} AND l."cancelledAt" IS NULL AND l.amount>COALESCE(p.paid,0)
      ${ctx.shop ? Prisma.sql`AND (a.shop=${ctx.shop} OR b.shop=${ctx.shop})` : Prisma.empty}
      ${ctx.accountId ? Prisma.sql`AND (l."lenderAccountId"=${ctx.accountId} OR l."borrowerAccountId"=${ctx.accountId})` : Prisma.empty}
    ORDER BY l.date DESC,l.id DESC LIMIT 5`;
  if (!rows.length) return null;
  const my = ctx.language === "my";
  return (
    <section
      aria-label="Outstanding account loans"
      className="space-y-3 rounded-2xl border bg-card p-4 sm:p-5"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-semibold">
          {my ? "Account ချေးငွေ ဆပ်ရန်ကျန်" : "Account loans to repay"}
        </h2>
        <Link
          className="text-sm text-emerald-700 dark:text-emerald-300"
          href="/debts?view=accounts"
        >
          {my ? "အားလုံးကြည့်ရန်" : "View all"}
        </Link>
      </div>
      {rows.map((row) => (
        <Link
          key={row.id}
          href={`/debts?view=accounts#loan-${row.id}`}
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-muted/50 p-3 text-sm"
        >
          <span className="min-w-0 break-words">
            {row.borrower} → {row.lender}
          </span>
          <span className="font-semibold">
            {formatCurrencyMoney(row.remaining.toFixed(2), row.currency, ctx.language)}
          </span>
          {row.balance.gt(0) && (
            <span className="w-full text-xs text-muted-foreground">
              {my
                ? "လက်ကျန်ရှိပါပြီ။ ပြန်ဆပ်မည့်ပမာဏကို ကိုယ်တိုင်ရွေးနိုင်ပါတယ်။"
                : "Balance available. Choose how much to repay."}
            </span>
          )}
        </Link>
      ))}
    </section>
  );
}
