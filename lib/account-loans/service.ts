import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ownerLock } from "@/lib/settings/security";
import { TransactionError } from "@/lib/transactions/errors";
import type { TransactionUser } from "@/lib/transactions/access";
import { accountLoanSchema, accountLoanPaymentSchema } from "./validation";
const day = (date: string) => new Date(`${date}T00:00:00Z`);
const iso = (date: Date) => date.toISOString().slice(0, 10);

// All writers share the User row lock with transactions, transfers and debt payments.
async function move(
  tx: Prisma.TransactionClient,
  userId: string,
  from: string,
  to: string,
  currency: string,
  amount: Prisma.Decimal,
  allowArchived = false,
) {
  const accounts = await tx.financialAccount.findMany({
    where: { userId, id: { in: [from, to] }, ...(allowArchived ? {} : { isArchived: false }) },
  });
  const source = accounts.find((a) => a.id === from),
    target = accounts.find((a) => a.id === to);
  if (
    from === to ||
    !source ||
    !target ||
    source.currency !== currency ||
    target.currency !== currency
  )
    throw new TransactionError("invalidAccount");
  if (source.balance.lt(amount)) throw new TransactionError("insufficientFunds");
  if (target.balance.add(amount).abs().gte("1000000000000000000"))
    throw new TransactionError("invalidAmount");
  await tx.financialAccount.update({
    where: { id: from },
    data: { balance: { decrement: amount }, version: { increment: 1 } },
  });
  await tx.financialAccount.update({
    where: { id: to },
    data: { balance: { increment: amount }, version: { increment: 1 } },
  });
  await tx.user.update({ where: { id: userId }, data: { reportVersion: { increment: 1 } } });
}

export async function listAccountLoans(userId: string) {
  const rows = await prisma.accountLoan.findMany({
    where: { userId, cancelledAt: null },
    orderBy: [{ date: "desc" }, { id: "desc" }],
    include: {
      lender: { select: { name: true, isArchived: true, balance: true } },
      borrower: { select: { name: true, isArchived: true, balance: true } },
      payments: { orderBy: [{ date: "desc" }, { createdAt: "desc" }] },
    },
  });
  return rows.map((row) => {
    const paid = row.payments.reduce(
      (sum, p) => (p.voidedAt ? sum : sum.add(p.amount)),
      new Prisma.Decimal(0),
    );
    return {
      ...row,
      amount: row.amount.toFixed(2),
      paid: paid.toFixed(2),
      remaining: row.amount.sub(paid).toFixed(2),
      date: iso(row.date),
      dueDate: row.dueDate ? iso(row.dueDate) : "",
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
      cancelledAt: null,
      lender: { ...row.lender, balance: row.lender.balance.toFixed(2) },
      borrower: { ...row.borrower, balance: row.borrower.balance.toFixed(2) },
      payments: row.payments.map((p) => ({
        ...p,
        amount: p.amount.toFixed(2),
        date: iso(p.date),
        voidedAt: p.voidedAt?.toISOString() ?? null,
        createdAt: p.createdAt.toISOString(),
      })),
    };
  });
}
export type AccountLoanRow = Awaited<ReturnType<typeof listAccountLoans>>[number];

export async function createAccountLoan(user: TransactionUser, raw: unknown) {
  const parsed = accountLoanSchema.safeParse(raw);
  if (!parsed.success)
    throw new TransactionError("invalidInput", 400, parsed.error.flatten().fieldErrors);
  const v = parsed.data;
  if (v.date > user.today) throw new TransactionError("invalidDate");
  return prisma.$transaction(async (tx) => {
    await ownerLock(tx, user.id);
    const prior = await tx.accountLoan.findUnique({ where: { requestKey: v.requestKey } });
    if (prior) {
      if (
        prior.userId !== user.id ||
        prior.cancelledAt ||
        prior.lenderAccountId !== v.lenderAccountId ||
        prior.borrowerAccountId !== v.borrowerAccountId ||
        !prior.amount.eq(v.amount) ||
        iso(prior.date) !== v.date ||
        (prior.dueDate ? iso(prior.dueDate) : "") !== v.dueDate ||
        prior.note !== v.note
      )
        throw new TransactionError("conflict", 409);
      return prior.id;
    }
    const lender = await tx.financialAccount.findFirst({
      where: { id: v.lenderAccountId, userId: user.id, isArchived: false },
    });
    if (!lender) throw new TransactionError("invalidAccount");
    await move(
      tx,
      user.id,
      v.lenderAccountId,
      v.borrowerAccountId,
      lender.currency,
      new Prisma.Decimal(v.amount),
    );
    const loan = await tx.accountLoan.create({
      data: {
        ...v,
        userId: user.id,
        currency: lender.currency,
        date: day(v.date),
        dueDate: v.dueDate ? day(v.dueDate) : null,
      },
    });
    return loan.id;
  });
}

export async function repayAccountLoan(user: TransactionUser, loanId: string, raw: unknown) {
  const parsed = accountLoanPaymentSchema.safeParse(raw);
  if (!parsed.success)
    throw new TransactionError("invalidInput", 400, parsed.error.flatten().fieldErrors);
  const v = parsed.data;
  if (v.date > user.today) throw new TransactionError("invalidDate");
  return prisma.$transaction(async (tx) => {
    await ownerLock(tx, user.id);
    const prior = await tx.accountLoanPayment.findUnique({ where: { requestKey: v.requestKey } });
    if (prior) {
      if (
        prior.userId !== user.id ||
        prior.loanId !== loanId ||
        prior.voidedAt ||
        !prior.amount.eq(v.amount) ||
        iso(prior.date) !== v.date ||
        prior.note !== v.note
      )
        throw new TransactionError("conflict", 409);
      return prior.id;
    }
    const loan = await tx.accountLoan.findFirst({
      where: { id: loanId, userId: user.id, cancelledAt: null },
    });
    if (!loan) throw new TransactionError("notFound", 404);
    const latest = await tx.accountLoanPayment.findFirst({
      where: { userId: user.id, loanId, voidedAt: null },
      orderBy: { date: "desc" },
    });
    if (v.date < iso(loan.date) || (latest && v.date < iso(latest.date)))
      throw new TransactionError("invalidDate");
    const total = await tx.accountLoanPayment.aggregate({
      where: { userId: user.id, loanId, voidedAt: null },
      _sum: { amount: true },
    });
    if (new Prisma.Decimal(v.amount).gt(loan.amount.sub(total._sum.amount ?? 0)))
      throw new TransactionError("overpayment");
    await move(
      tx,
      user.id,
      loan.borrowerAccountId,
      loan.lenderAccountId,
      loan.currency,
      new Prisma.Decimal(v.amount),
    );
    const payment = await tx.accountLoanPayment.create({
      data: { ...v, userId: user.id, loanId, date: day(v.date) },
    });
    await tx.accountLoan.update({ where: { id: loanId }, data: { version: { increment: 1 } } });
    return payment.id;
  });
}

export async function reverseAccountLoanPayment(userId: string, loanId: string, paymentId: string) {
  return prisma.$transaction(async (tx) => {
    await ownerLock(tx, userId);
    const p = await tx.accountLoanPayment.findFirst({
      where: { id: paymentId, loanId, userId },
      include: { loan: true },
    });
    if (!p || p.loan.cancelledAt) throw new TransactionError("notFound", 404);
    if (p.voidedAt) return;
    await move(
      tx,
      userId,
      p.loan.lenderAccountId,
      p.loan.borrowerAccountId,
      p.loan.currency,
      p.amount,
      true,
    );
    await tx.accountLoanPayment.update({
      where: { id: paymentId },
      data: { voidedAt: new Date() },
    });
    await tx.accountLoan.update({ where: { id: loanId }, data: { version: { increment: 1 } } });
  });
}

export async function cancelAccountLoan(userId: string, loanId: string, version: number) {
  return prisma.$transaction(async (tx) => {
    await ownerLock(tx, userId);
    const loan = await tx.accountLoan.findFirst({
      where: { id: loanId, userId, cancelledAt: null },
    });
    if (!loan) throw new TransactionError("notFound", 404);
    if (loan.version !== version) throw new TransactionError("conflict", 409);
    if (await tx.accountLoanPayment.count({ where: { userId, loanId, voidedAt: null } }))
      throw new TransactionError("hasPayments");
    await move(
      tx,
      userId,
      loan.borrowerAccountId,
      loan.lenderAccountId,
      loan.currency,
      loan.amount,
      true,
    );
    await tx.accountLoan.update({
      where: { id: loanId },
      data: { cancelledAt: new Date(), version: { increment: 1 } },
    });
  });
}
