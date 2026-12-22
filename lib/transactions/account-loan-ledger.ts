import "server-only";
import { Prisma } from "@prisma/client";
import { fromZonedTime } from "date-fns-tz";
import type { TransactionUser } from "./access";
import type { TransactionFilters } from "./validation";
import type { TransactionListRow } from "./types";

export const isAccountLoanType = (type: string) =>
  type === "ACCOUNT_LOAN" || type === "ACCOUNT_REPAYMENT";
export type AccountLoanLedgerSource = "loan-out" | "loan-in" | "repayment-out" | "repayment-in";
/** Two cash-flow legs per event; neither is an income/expense Transaction. */
export function accountLoanLedgerSql(user: TransactionUser, f: TransactionFilters) {
  const loans: Prisma.Sql[] = [
    Prisma.sql`l."userId"=${user.id}`,
    Prisma.sql`l."cancelledAt" IS NULL`,
  ];
  const payments: Prisma.Sql[] = [
    Prisma.sql`r."userId"=${user.id}`,
    Prisma.sql`l."userId"=${user.id}`,
    Prisma.sql`r."voidedAt" IS NULL`,
    Prisma.sql`l."cancelledAt" IS NULL`,
  ];
  if (f.category || (f.type && f.type !== "ACCOUNT_LOAN")) loans.push(Prisma.sql`FALSE`);
  if (f.category || (f.type && f.type !== "ACCOUNT_REPAYMENT")) payments.push(Prisma.sql`FALSE`);
  if (f.account) {
    loans.push(
      Prisma.sql`(CASE WHEN leg.direction='out' THEN l."lenderAccountId" ELSE l."borrowerAccountId" END)=${f.account}`,
    );
    payments.push(
      Prisma.sql`(CASE WHEN leg.direction='out' THEN l."borrowerAccountId" ELSE l."lenderAccountId" END)=${f.account}`,
    );
  }
  if (f.shop) {
    loans.push(
      Prisma.sql`EXISTS (SELECT 1 FROM "FinancialAccount" a WHERE a."userId"=${user.id} AND a.shop=${f.shop} AND a.id=(CASE WHEN leg.direction='out' THEN l."lenderAccountId" ELSE l."borrowerAccountId" END))`,
    );
    payments.push(
      Prisma.sql`EXISTS (SELECT 1 FROM "FinancialAccount" a WHERE a."userId"=${user.id} AND a.shop=${f.shop} AND a.id=(CASE WHEN leg.direction='out' THEN l."borrowerAccountId" ELSE l."lenderAccountId" END))`,
    );
  }
  if (f.currency) {
    loans.push(Prisma.sql`l.currency::text=${f.currency}`);
    payments.push(Prisma.sql`l.currency::text=${f.currency}`);
  }
  if (f.from) {
    loans.push(Prisma.sql`l.date>=${f.from}::date`);
    payments.push(Prisma.sql`r.date>=${f.from}::date`);
  }
  if (f.to) {
    loans.push(Prisma.sql`l.date<=${f.to}::date`);
    payments.push(Prisma.sql`r.date<=${f.to}::date`);
  }
  if (f.min) {
    loans.push(Prisma.sql`l.amount>=${f.min}::numeric`);
    payments.push(Prisma.sql`r.amount>=${f.min}::numeric`);
  }
  if (f.max) {
    loans.push(Prisma.sql`l.amount<=${f.max}::numeric`);
    payments.push(Prisma.sql`r.amount<=${f.max}::numeric`);
  }
  if (f.search) {
    const pattern = `%${f.search}%`;
    loans.push(Prisma.sql`l.note ILIKE ${pattern}`);
    payments.push(Prisma.sql`r.note ILIKE ${pattern}`);
  }
  return Prisma.sql`
    SELECT l.id,'loan-' || leg.direction AS source,((l.date+TIME '12:00:00') AT TIME ZONE ${user.timeZone}) AS date,l.amount
    FROM "AccountLoan" l CROSS JOIN (VALUES ('out'),('in')) AS leg(direction)
    WHERE ${Prisma.join(loans, " AND ")}
    UNION ALL
    SELECT r.id,'repayment-' || leg.direction AS source,((r.date+TIME '12:00:00') AT TIME ZONE ${user.timeZone}) AS date,r.amount
    FROM "AccountLoanPayment" r JOIN "AccountLoan" l ON l.id=r."loanId" AND l."userId"=r."userId"
    CROSS JOIN (VALUES ('out'),('in')) AS leg(direction)
    WHERE ${Prisma.join(payments, " AND ")}`;
}
export async function accountLoanLedgerCount(
  tx: Prisma.TransactionClient,
  user: TransactionUser,
  f: TransactionFilters,
) {
  if (f.category || (f.type && !isAccountLoanType(f.type))) return 0;
  const [result] = await tx.$queryRaw<
    { count: bigint }[]
  >`SELECT COUNT(*) AS count FROM (${accountLoanLedgerSql(user, f)}) account_loans`;
  return Number(result.count);
}
export const loanLedgerInclude = {
  lender: { select: { name: true } },
  borrower: { select: { name: true } },
} satisfies Prisma.AccountLoanInclude;
export const loanPaymentLedgerInclude = {
  loan: { include: loanLedgerInclude },
} satisfies Prisma.AccountLoanPaymentInclude;
type Loan = Prisma.AccountLoanGetPayload<{ include: typeof loanLedgerInclude }>;
export function mapAccountLoanEvent(
  event: { id: string; amount: Prisma.Decimal; date: Date; note: string },
  loan: Loan,
  repayment: boolean,
  direction: "in" | "out",
  timeZone: string,
): TransactionListRow {
  const localDate = event.date.toISOString().slice(0, 10);
  const from = repayment ? loan.borrower : loan.lender;
  const to = repayment ? loan.lender : loan.borrower;
  const outgoing = direction === "out";
  const fromId = repayment ? loan.borrowerAccountId : loan.lenderAccountId;
  const toId = repayment ? loan.lenderAccountId : loan.borrowerAccountId;
  const name = `${from.name} → ${to.name}`;
  return {
    id: `${repayment ? "account-repayment" : "account-loan"}:${event.id}:${direction}`,
    loanId: loan.id,
    version: 0,
    kind: repayment ? "ACCOUNT_REPAYMENT" : "ACCOUNT_LOAN",
    type: outgoing ? "EXPENSE" : "INCOME",
    amount: event.amount.toFixed(2),
    currency: loan.currency,
    date: fromZonedTime(`${localDate}T12:00:00`, timeZone).toISOString(),
    localDate,
    note: event.note,
    accountId: outgoing ? fromId : toId,
    accountName: outgoing ? from.name : to.name,
    categoryId: "",
    category: { name, nameMy: name, icon: "hand-coins", color: null },
    tags: [],
    attachmentId: null,
    transferGroupId: null,
  };
}
