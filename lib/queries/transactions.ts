import {
  isAccountLoanType,
  accountLoanLedgerCount,
  loanLedgerInclude,
  loanPaymentLedgerInclude,
  mapAccountLoanEvent,
} from "@/lib/transactions/account-loan-ledger";
import "server-only";
import { Money } from "@/lib/dashboard/math";
import { Prisma } from "@prisma/client";
import { fromZonedTime, formatInTimeZone } from "date-fns-tz";
import { prisma } from "@/lib/prisma";
import {
  filtersSchema,
  selectedSchema,
  type TransactionFilters,
} from "@/lib/transactions/validation";
import type { TransactionUser } from "@/lib/transactions/access";
import type { TransactionRow, TransactionDetail } from "@/lib/transactions/types";
import { TransactionError } from "@/lib/transactions/errors";
import { buildCsv } from "@/lib/transactions/pure";
import { categoryPath, categoryParentSelect } from "@/lib/categories/hierarchy";
import {
  debtPaymentWhere,
  isDebtType,
  ledgerRefs,
  mapDebtPayment,
  paymentInclude,
} from "@/lib/transactions/ledger";
import type { TransactionListRow } from "@/lib/transactions/types";

const include = {
  account: { select: { name: true } },
  category: {
    select: {
      name: true,
      nameMy: true,
      icon: true,
      color: true,
      parent: { select: categoryParentSelect },
    },
  },
  tags: { include: { tag: { select: { name: true } } } },
  recurringRule: { select: { isActive: true, frequency: true } },
} satisfies Prisma.TransactionInclude;
type RecordRow = Prisma.TransactionGetPayload<{ include: typeof include }>;
function mapRow(row: RecordRow, timeZone: string): TransactionRow {
  return {
    id: row.id,
    version: row.version,
    kind: row.transferGroupId ? "TRANSFER" : row.type,
    type: row.type,
    amount: row.amount.toFixed(2),
    currency: row.currency,
    date: row.date.toISOString(),
    localDate: formatInTimeZone(row.date, timeZone, "yyyy-MM-dd"),
    note: row.note ?? "",
    accountId: row.accountId,
    accountName: row.account.name,
    categoryId: row.categoryId,
    category: categoryPath(row.category),
    tags: row.tags.map((link) => link.tag.name).sort(),
    attachmentId: row.attachmentId,
    transferGroupId: row.transferGroupId,
  };
}
export function transactionWhere(
  user: TransactionUser,
  filters: TransactionFilters,
): Prisma.TransactionWhereInput {
  if (isDebtType(filters.type) || isAccountLoanType(filters.type))
    return { userId: user.id, id: { in: [] } };
  let end: Date | undefined;
  if (filters.to) {
    const next = new Date(`${filters.to}T12:00:00Z`);
    next.setUTCDate(next.getUTCDate() + 1);
    end = fromZonedTime(`${next.toISOString().slice(0, 10)}T00:00:00`, user.timeZone);
  }
  return {
    userId: user.id,
    deletedAt: null,
    ...(filters.type === "TRANSFER"
      ? { transferGroupId: { not: null } }
      : filters.type === "INCOME" || filters.type === "EXPENSE"
        ? {
            ...(filters.account && filters.type === "INCOME" ? {} : { transferGroupId: null }),
            type: filters.type,
          }
        : {}),
    ...(filters.account ? { accountId: filters.account } : {}),
    ...(filters.shop ? { account: { shop: filters.shop } } : {}),
    ...(filters.category
      ? { OR: [{ categoryId: filters.category }, { category: { parentId: filters.category } }] }
      : {}),
    ...(filters.currency ? { currency: filters.currency } : {}),
    ...(filters.from || end
      ? {
          date: {
            ...(filters.from
              ? { gte: fromZonedTime(`${filters.from}T00:00:00`, user.timeZone) }
              : {}),
            ...(end ? { lt: end } : {}),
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
export async function listTransactions(user: TransactionUser, input: unknown) {
  const parsed = filtersSchema.safeParse(input);
  if (!parsed.success) throw new TransactionError("invalidFilters");
  const filters = parsed.data,
    where = transactionWhere(user, filters);
  return prisma.$transaction(
    async (tx) => {
      const paymentWhere = debtPaymentWhere(user, filters);
      const [regularCount, paymentCount, loanCount] = await Promise.all([
        tx.transaction.count({ where }),
        tx.debtPayment.count({ where: paymentWhere }),
        accountLoanLedgerCount(tx, user, filters),
      ]);
      const total = regularCount + paymentCount + loanCount;
      const pages = Math.max(1, Math.ceil(total / 20)),
        page = Math.min(pages, filters.page);
      const refs = await ledgerRefs(tx, user, filters, page);
      const [regular, payments, loans, loanPayments] = await Promise.all([
        tx.transaction.findMany({
          where: {
            userId: user.id,
            id: { in: refs.filter((r) => r.source === "transaction").map((r) => r.id) },
          },
          include,
        }),
        tx.debtPayment.findMany({
          where: {
            userId: user.id,
            id: { in: refs.filter((r) => r.source === "debt").map((r) => r.id) },
          },
          include: paymentInclude,
        }),
        tx.accountLoan.findMany({
          where: {
            userId: user.id,
            cancelledAt: null,
            id: { in: refs.filter((r) => r.source.startsWith("loan-")).map((r) => r.id) },
          },
          include: loanLedgerInclude,
        }),
        tx.accountLoanPayment.findMany({
          where: {
            userId: user.id,
            voidedAt: null,
            loan: { userId: user.id, cancelledAt: null },
            id: { in: refs.filter((r) => r.source.startsWith("repayment-")).map((r) => r.id) },
          },
          include: loanPaymentLedgerInclude,
        }),
      ]);
      const mapped = new Map<string, TransactionListRow>([
        ...regular.map((row) => [`transaction:${row.id}`, mapRow(row, user.timeZone)] as const),
        ...payments.map((row) => [`debt:${row.id}`, mapDebtPayment(row, user.timeZone)] as const),
      ]);
      for (const loan of loans)
        for (const direction of ["in", "out"] as const)
          mapped.set(
            `loan-${direction}:${loan.id}`,
            mapAccountLoanEvent(loan, loan, false, direction, user.timeZone),
          );
      for (const payment of loanPayments)
        for (const direction of ["in", "out"] as const)
          mapped.set(
            `repayment-${direction}:${payment.id}`,
            mapAccountLoanEvent(payment, payment.loan, true, direction, user.timeZone),
          );
      const rows = refs.map((ref) => mapped.get(`${ref.source}:${ref.id}`)!);
      const grouped = await tx.transaction.groupBy({
        by: ["currency", "type"],
        where: {
          AND: [
            where,
            filters.account
              ? { OR: [{ transferGroupId: null }, { type: "INCOME" }] }
              : { transferGroupId: null },
          ],
        },
        _sum: { amount: true },
      });
      const currencies = grouped.length
        ? [...new Set(grouped.map((row) => row.currency))].sort()
        : [filters.currency || user.currency];
      const totals = currencies.map((currency) => {
        const sum = (type: "INCOME" | "EXPENSE") =>
          grouped
            .filter((row) => row.currency === currency && row.type === type)
            .reduce((total, row) => total.plus(row._sum.amount?.toString() ?? "0"), new Money(0));
        const income = sum("INCOME"),
          expense = sum("EXPENSE");
        return {
          currency,
          income: income.toFixed(2),
          expense: expense.toFixed(2),
          net: income.minus(expense).toFixed(2),
        };
      });
      return {
        totals,
        rows,
        total,
        pages,
        page,
        filters: { ...filters, page },
      };
    },
    { isolationLevel: "RepeatableRead" },
  );
}
export async function getTransaction(
  user: TransactionUser,
  id: string,
): Promise<TransactionDetail> {
  let row = await prisma.transaction.findFirst({
    where: { id, userId: user.id, deletedAt: null },
    include,
  });
  if (!row) throw new TransactionError("notFound", 404);
  let toAccountId = "";
  if (row.transferGroupId) {
    const pair = await prisma.transaction.findMany({
      where: { userId: user.id, transferGroupId: row.transferGroupId, deletedAt: null },
      include,
    });
    const outgoing = pair.find((entry) => entry.type === "EXPENSE"),
      incoming = pair.find((entry) => entry.type === "INCOME");
    if (pair.length !== 2 || !outgoing || !incoming)
      throw new TransactionError("invalidTransfer", 409);
    row = outgoing;
    toAccountId = incoming.accountId;
  }
  return {
    ...mapRow(row, user.timeZone),
    toAccountId,
    exchangeRate: row.exchangeRate?.toString() ?? "",
    exchangeRateInverse: row.exchangeRateInverse,
    requestKey: row.requestKey ?? crypto.randomUUID(),
    recurring: row.recurringRule?.isActive ?? false,
    frequency: row.recurringRule?.frequency ?? "MONTHLY",
  };
}
export async function transactionOptions(user: TransactionUser, includeArchived = false) {
  const [accounts, categories, tags] = await Promise.all([
    prisma.financialAccount.findMany({
      where: { userId: user.id, isArchived: false },
      select: { id: true, name: true, currency: true, shop: true, type: true },
      orderBy: [{ isDefault: "desc" }, { name: "asc" }],
    }),
    prisma.category.findMany({
      where: { userId: user.id, ...(includeArchived ? {} : { isArchived: false }) },
      select: {
        id: true,
        parentId: true,
        name: true,
        nameMy: true,
        type: true,
        icon: true,
        color: true,
        parent: { select: categoryParentSelect },
      },
      orderBy: [{ position: "asc" }, { name: "asc" }],
    }),
    prisma.tag.findMany({
      where: { userId: user.id },
      select: { name: true },
      orderBy: { name: "asc" },
      take: 500,
    }),
  ]);
  return {
    accounts,
    categories: categories.map((category) => ({
      ...categoryPath(category),
      shortName: category.name,
      shortNameMy: category.nameMy,
    })),
    tags: tags.map((tag) => tag.name),
  };
}
export type TransactionOptions = Awaited<ReturnType<typeof transactionOptions>>;
export async function exportTransactions(user: TransactionUser, input: unknown) {
  const parsed = selectedSchema.safeParse(input);
  if (!parsed.success) throw new TransactionError("invalidInput");
  const ids = [...new Set(parsed.data.ids)];
  const rows = await prisma.transaction.findMany({
    where: { userId: user.id, id: { in: ids }, deletedAt: null },
    include,
    orderBy: [{ date: "desc" }, { id: "desc" }],
  });
  if (rows.length !== ids.length) throw new TransactionError("notFound", 404);
  return buildCsv([
    [
      "ID",
      "Date",
      "Type",
      "Account",
      "Category",
      "Amount",
      "Currency",
      "Note",
      "Tags",
      "Transfer group",
    ],
    ...rows.map((row) => [
      row.id,
      formatInTimeZone(row.date, user.timeZone, "yyyy-MM-dd HH:mm:ss"),
      row.transferGroupId ? `TRANSFER_${row.type}` : row.type,
      row.account.name,
      user.language === "my" ? row.category.nameMy : row.category.name,
      row.amount.toFixed(2),
      row.currency,
      row.note ?? "",
      row.tags.map((link) => link.tag.name).join("; "),
      row.transferGroupId ?? "",
    ]),
  ]);
}
