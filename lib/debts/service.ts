import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ownerLock } from "@/lib/settings/security";
import { TransactionError } from "@/lib/transactions/errors";
import type { TransactionUser } from "@/lib/transactions/access";
import { debtSchema, debtPaymentSchema } from "./validation";
const day = (value: string) => new Date(`${value}T00:00:00Z`);
const iso = (date: Date) => date.toISOString().slice(0, 10);

export async function listDebts(userId: string) {
  const rows = await prisma.debt.findMany({
    where: { userId, deletedAt: null },
    orderBy: [{ date: "desc" }, { id: "desc" }],
    include: {
      payments: {
        orderBy: [{ date: "desc" }, { id: "desc" }],
        include: { account: { select: { name: true } } },
      },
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
      payments: row.payments.map((p) => ({
        ...p,
        amount: p.amount.toFixed(2),
        date: iso(p.date),
        voidedAt: p.voidedAt?.toISOString() ?? null,
      })),
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
      deletedAt: null,
    };
  });
}
export type DebtRow = Awaited<ReturnType<typeof listDebts>>[number];

export async function saveDebt(user: TransactionUser, raw: unknown, id?: string) {
  const parsed = debtSchema.safeParse(raw);
  if (!parsed.success)
    throw new TransactionError("invalidInput", 400, parsed.error.flatten().fieldErrors);
  const v = parsed.data;
  if (v.date > user.today) throw new TransactionError("invalidDate");
  return prisma.$transaction(async (tx) => {
    await ownerLock(tx, user.id);
    const old = await tx.debt.findFirst({
      where: { userId: user.id, ...(id ? { id, deletedAt: null } : { requestKey: v.requestKey }) },
    });
    if (!id && old) {
      if (
        old.deletedAt ||
        old.person !== v.person ||
        old.type !== v.type ||
        old.currency !== v.currency ||
        !old.amount.eq(v.amount) ||
        iso(old.date) !== v.date ||
        (old.dueDate ? iso(old.dueDate) : "") !== v.dueDate ||
        old.note !== v.note
      )
        throw new TransactionError("conflict", 409);
      return old.id;
    }
    if (id && !old) throw new TransactionError("notFound", 404);
    if (old) {
      if (old.version !== v.version) throw new TransactionError("conflict", 409);
      if (old.type !== v.type || old.currency !== v.currency)
        throw new TransactionError("immutableCurrency");
      const payments = await tx.debtPayment.findMany({
        where: { userId: user.id, debtId: old.id, voidedAt: null },
        select: { amount: true, date: true },
      });
      const paid = payments.reduce((sum, p) => sum.add(p.amount), new Prisma.Decimal(0));
      if (paid.gt(v.amount)) throw new TransactionError("belowPaid");
      if (payments.some((p) => iso(p.date) < v.date)) throw new TransactionError("invalidDate");
    }
    const data = {
      person: v.person,
      amount: v.amount,
      date: day(v.date),
      dueDate: v.dueDate ? day(v.dueDate) : null,
      note: v.note,
    };
    const row = old
      ? await tx.debt.update({
          where: { id: old.id },
          data: { ...data, version: { increment: 1 } },
        })
      : await tx.debt.create({
          data: {
            ...data,
            type: v.type,
            currency: v.currency,
            userId: user.id,
            requestKey: v.requestKey,
          },
        });
    return row.id;
  });
}

export async function payDebt(user: TransactionUser, debtId: string, raw: unknown) {
  const parsed = debtPaymentSchema.safeParse(raw);
  if (!parsed.success)
    throw new TransactionError("invalidInput", 400, parsed.error.flatten().fieldErrors);
  const v = parsed.data;
  if (v.date > user.today) throw new TransactionError("invalidDate");
  return prisma.$transaction(async (tx) => {
    await ownerLock(tx, user.id);
    const prior = await tx.debtPayment.findFirst({
      where: { requestKey: v.requestKey, userId: user.id },
    });
    if (prior) {
      if (
        prior.debtId !== debtId ||
        prior.accountId !== v.accountId ||
        !prior.amount.eq(v.amount) ||
        iso(prior.date) !== v.date ||
        prior.note !== v.note ||
        prior.voidedAt
      )
        throw new TransactionError("conflict", 409);
      return prior.id;
    }
    const debt = await tx.debt.findFirst({
      where: { id: debtId, userId: user.id, deletedAt: null },
    });
    if (!debt) throw new TransactionError("notFound", 404);
    if (v.date < iso(debt.date)) throw new TransactionError("invalidDate");
    const total = await tx.debtPayment.aggregate({
      where: { userId: user.id, debtId, voidedAt: null },
      _sum: { amount: true },
    });
    const remaining = debt.amount.sub(total._sum.amount ?? 0);
    if (new Prisma.Decimal(v.amount).gt(remaining)) throw new TransactionError("overpayment");
    const account = await tx.financialAccount.findFirst({
      where: { id: v.accountId, userId: user.id, currency: debt.currency, isArchived: false },
    });
    if (!account) throw new TransactionError("invalidAccount");
    const delta = new Prisma.Decimal(v.amount).mul(debt.type === "PAYABLE" ? -1 : 1);
    const balance = account.balance.add(delta);
    if (balance.abs().gte("1000000000000000000")) throw new TransactionError("invalidAmount");
    const payment = await tx.debtPayment.create({
      data: {
        userId: user.id,
        debtId,
        accountId: account.id,
        currency: debt.currency,
        amount: v.amount,
        date: day(v.date),
        note: v.note,
        requestKey: v.requestKey,
      },
    });
    await tx.financialAccount.update({
      where: { id: account.id },
      data: { balance: { increment: delta }, version: { increment: 1 } },
    });
    await tx.debt.update({ where: { id: debtId }, data: { version: { increment: 1 } } });
    await tx.user.update({ where: { id: user.id }, data: { reportVersion: { increment: 1 } } });
    return payment.id;
  });
}

export async function voidDebtPayment(userId: string, debtId: string, paymentId: string) {
  return prisma.$transaction(async (tx) => {
    await ownerLock(tx, userId);
    const payment = await tx.debtPayment.findFirst({
      where: { id: paymentId, debtId, userId },
      include: { debt: true, account: true },
    });
    if (!payment) throw new TransactionError("notFound", 404);
    if (payment.voidedAt) return;
    const delta = payment.amount.mul(payment.debt.type === "PAYABLE" ? 1 : -1);
    if (payment.account.balance.add(delta).abs().gte("1000000000000000000"))
      throw new TransactionError("invalidAmount");
    await tx.debtPayment.update({ where: { id: payment.id }, data: { voidedAt: new Date() } });
    await tx.financialAccount.update({
      where: { id: payment.accountId },
      data: { balance: { increment: delta }, version: { increment: 1 } },
    });
    await tx.debt.update({ where: { id: debtId }, data: { version: { increment: 1 } } });
    await tx.user.update({ where: { id: userId }, data: { reportVersion: { increment: 1 } } });
  });
}
export async function deleteDebt(userId: string, id: string, version: number) {
  return prisma.$transaction(async (tx) => {
    await ownerLock(tx, userId);
    const debt = await tx.debt.findFirst({ where: { id, userId, deletedAt: null } });
    if (!debt) throw new TransactionError("notFound", 404);
    if (debt.version !== version) throw new TransactionError("conflict", 409);
    if (await tx.debtPayment.count({ where: { userId, debtId: id, voidedAt: null } }))
      throw new TransactionError("hasPayments");
    await tx.debt.update({
      where: { id },
      data: { deletedAt: new Date(), version: { increment: 1 } },
    });
  });
}
