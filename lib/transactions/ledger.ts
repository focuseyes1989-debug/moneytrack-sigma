import "server-only";
import { Prisma } from "@prisma/client";
import { fromZonedTime } from "date-fns-tz";
import type { TransactionUser } from "./access";
import type { TransactionFilters } from "./validation";
import type { TransactionListRow } from "./types";
import { accountLoanLedgerSql, type AccountLoanLedgerSource } from "./account-loan-ledger";

export const isDebtType = (type: string) => type === "DEBT_PAYMENT" || type === "DEBT_COLLECTION";
export function debtPaymentWhere(
  user: TransactionUser,
  filters: TransactionFilters,
): Prisma.DebtPaymentWhereInput {
  if (filters.category || (filters.type && !isDebtType(filters.type)))
    return { userId: user.id, id: { in: [] } };
  return {
    userId: user.id,
    voidedAt: null,
    debt: {
      userId: user.id,
      deletedAt: null,
      ...(filters.type ? { type: filters.type === "DEBT_PAYMENT" ? "PAYABLE" : "RECEIVABLE" } : {}),
    },
    ...(filters.account ? { accountId: filters.account } : {}),
    ...(filters.shop ? { account: { shop: filters.shop } } : {}),
    ...(filters.currency ? { currency: filters.currency } : {}),
    ...(filters.from || filters.to
      ? {
          date: {
            ...(filters.from ? { gte: new Date(`${filters.from}T00:00:00Z`) } : {}),
            ...(filters.to ? { lte: new Date(`${filters.to}T00:00:00Z`) } : {}),
          },
        }
      : {}),
    ...(filters.min || filters.max
      ? {
          amount: {
            ...(filters.min ? { gte: filters.min } : {}),
            ...(filters.max ? { lte: filters.max } : {}),
          },
        }
      : {}),
    ...(filters.search ? { note: { contains: filters.search, mode: "insensitive" } } : {}),
  };
}

/** Paginate both ledgers in PostgreSQL, so debt rows count toward the same 20-row page. */
export async function ledgerRefs(
  tx: Prisma.TransactionClient,
  user: TransactionUser,
  f: TransactionFilters,
  page: number,
) {
  const transactions: Prisma.Sql[] = [
    Prisma.sql`t."userId"=${user.id}`,
    Prisma.sql`t."deletedAt" IS NULL`,
  ];
  const payments: Prisma.Sql[] = [
    Prisma.sql`p."userId"=${user.id}`,
    Prisma.sql`p."voidedAt" IS NULL`,
    Prisma.sql`d."userId"=${user.id}`,
    Prisma.sql`d."deletedAt" IS NULL`,
  ];
  if (isDebtType(f.type)) {
    transactions.push(Prisma.sql`FALSE`);
    payments.push(Prisma.sql`d.type::text=${f.type === "DEBT_PAYMENT" ? "PAYABLE" : "RECEIVABLE"}`);
  } else if (f.type) {
    payments.push(Prisma.sql`FALSE`);
    transactions.push(
      f.type === "TRANSFER"
        ? Prisma.sql`t."transferGroupId" IS NOT NULL`
        : Prisma.sql`${f.account && f.type === "INCOME" ? Prisma.empty : Prisma.sql`t."transferGroupId" IS NULL AND`} t.type::text=${f.type}`,
    );
  }
  if (f.account) {
    transactions.push(Prisma.sql`t."accountId"=${f.account}`);
    payments.push(Prisma.sql`p."accountId"=${f.account}`);
  }
  if (f.shop) {
    transactions.push(
      Prisma.sql`EXISTS (SELECT 1 FROM "FinancialAccount" a WHERE a.id=t."accountId" AND a."userId"=${user.id} AND a.shop=${f.shop})`,
    );
    payments.push(
      Prisma.sql`EXISTS (SELECT 1 FROM "FinancialAccount" a WHERE a.id=p."accountId" AND a."userId"=${user.id} AND a.shop=${f.shop})`,
    );
  }
  if (f.currency) {
    transactions.push(Prisma.sql`t.currency::text=${f.currency}`);
    payments.push(Prisma.sql`p.currency::text=${f.currency}`);
  }
  if (f.category) {
    transactions.push(
      Prisma.sql`(t."categoryId"=${f.category} OR EXISTS (SELECT 1 FROM "Category" c WHERE c.id=t."categoryId" AND c."userId"=${user.id} AND c."parentId"=${f.category}))`,
    );
    payments.push(Prisma.sql`FALSE`);
  }
  if (f.from) {
    transactions.push(Prisma.sql`t.date>=${fromZonedTime(`${f.from}T00:00:00`, user.timeZone)}`);
    payments.push(Prisma.sql`p.date>=${f.from}::date`);
  }
  if (f.to) {
    const next = new Date(`${f.to}T12:00:00Z`);
    next.setUTCDate(next.getUTCDate() + 1);
    transactions.push(
      Prisma.sql`t.date<${fromZonedTime(`${next.toISOString().slice(0, 10)}T00:00:00`, user.timeZone)}`,
    );
    payments.push(Prisma.sql`p.date<=${f.to}::date`);
  }
  if (f.min) {
    transactions.push(Prisma.sql`t.amount>=${f.min}::numeric`);
    payments.push(Prisma.sql`p.amount>=${f.min}::numeric`);
  }
  if (f.max) {
    transactions.push(Prisma.sql`t.amount<=${f.max}::numeric`);
    payments.push(Prisma.sql`p.amount<=${f.max}::numeric`);
  }
  if (f.search) {
    // Prisma contains uses LIKE patterns; keep identical semantics in the merged query.
    const pattern = `%${f.search}%`;
    transactions.push(Prisma.sql`t.note ILIKE ${pattern}`);
    payments.push(Prisma.sql`p.note ILIKE ${pattern}`);
  }
  const [field, direction] = f.sort.split("_");
  const order = field === "amount" ? Prisma.sql`amount` : Prisma.sql`date`;
  const dir = direction === "asc" ? Prisma.sql`ASC` : Prisma.sql`DESC`;
  return tx.$queryRaw<{ id: string; source: "transaction" | "debt" | AccountLoanLedgerSource }[]>`
    SELECT id,source FROM (
      SELECT t.id,'transaction' AS source,t.date,t.amount FROM "Transaction" t WHERE ${Prisma.join(transactions, " AND ")}
      UNION ALL
      SELECT p.id,'debt' AS source,((p.date+TIME '12:00:00') AT TIME ZONE ${user.timeZone}) AS date,p.amount
      FROM "DebtPayment" p JOIN "Debt" d ON d.id=p."debtId" AND d."userId"=p."userId"
      WHERE ${Prisma.join(payments, " AND ")}
      UNION ALL
      ${accountLoanLedgerSql(user, f)}
    ) ledger ORDER BY ${order} ${dir},id DESC,source DESC LIMIT 20 OFFSET ${(page - 1) * 20}
  `;
}
export const paymentInclude = {
  account: { select: { name: true } },
  debt: { select: { id: true, person: true, type: true } },
} satisfies Prisma.DebtPaymentInclude;
export function mapDebtPayment(
  row: Prisma.DebtPaymentGetPayload<{ include: typeof paymentInclude }>,
  timeZone: string,
): TransactionListRow {
  const localDate = row.date.toISOString().slice(0, 10);
  const payable = row.debt.type === "PAYABLE";
  return {
    id: `debt:${row.id}`,
    debtId: row.debtId,
    version: 0,
    kind: payable ? "DEBT_PAYMENT" : "DEBT_COLLECTION",
    type: payable ? "EXPENSE" : "INCOME",
    amount: row.amount.toFixed(2),
    currency: row.currency,
    date: fromZonedTime(`${localDate}T12:00:00`, timeZone).toISOString(),
    localDate,
    note: row.note,
    accountId: row.accountId,
    accountName: row.account.name,
    categoryId: "",
    category: { name: row.debt.person, nameMy: row.debt.person, icon: "hand-coins", color: null },
    tags: [],
    attachmentId: null,
    transferGroupId: null,
  };
}
