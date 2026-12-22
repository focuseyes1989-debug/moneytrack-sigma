import "server-only";
import { prisma } from "@/lib/prisma";
import { TransactionError } from "@/lib/transactions/errors";
import { accountSchema } from "./validation";
import { ownerLock } from "./security";
import type { Currency } from "@prisma/client";

export async function ensureCurrencyAccount(userId: string, currency: Currency, shop = "") {
  return prisma.$transaction(async (tx) => {
    await ownerLock(tx, userId);
    const select = { id: true, name: true, currency: true, shop: true } as const;
    const existing = await tx.financialAccount.findFirst({
      where: { userId, currency, shop, isArchived: false },
      orderBy: [{ isDefault: "desc" }, { name: "asc" }],
      select,
    });
    if (existing) return existing;
    const all = await tx.financialAccount.findMany({
      where: { userId },
      select: { name: true, isArchived: true, isDefault: true },
    });
    if (all.filter((a) => !a.isArchived).length >= 100) throw new TransactionError("accountLimit");
    const names = new Set(all.map((a) => a.name));
    const base = `${shop ? `${shop} ` : ""}${currency} Cash`;
    let name = base;
    for (let suffix = 2; names.has(name); suffix++) name = `${base} (${suffix})`;
    const account = await tx.financialAccount.create({
      data: {
        userId,
        currency,
        shop,
        name,
        type: "CASH",
        balance: "0",
        isDefault: !all.some((a) => !a.isArchived && a.isDefault),
      },
      select,
    });
    await tx.user.update({ where: { id: userId }, data: { reportVersion: { increment: 1 } } });
    return account;
  });
}
export async function listAccounts(userId: string) {
  const rows = await prisma.financialAccount.findMany({
    where: { userId, isArchived: false },
    orderBy: [{ isDefault: "desc" }, { name: "asc" }],
  });
  return rows.map((r) => ({ ...r, balance: r.balance.toFixed(2) }));
}
export async function saveAccount(userId: string, raw: unknown, id?: string) {
  const parsed = accountSchema.safeParse(raw);
  if (!parsed.success) throw new TransactionError("invalidInput");
  const v = parsed.data;
  return prisma.$transaction(async (tx) => {
    await ownerLock(tx, userId);
    const old = id
      ? await tx.financialAccount.findFirst({
          where: { id, userId, isArchived: false },
        })
      : null;
    if (id && !old) throw new TransactionError("notFound", 404);
    if (old && old.version !== v.version) throw new TransactionError("conflict", 409);
    if (old && old.currency !== v.currency) throw new TransactionError("immutableCurrency");
    if (
      await tx.financialAccount.findFirst({
        where: { userId, name: v.name, ...(id ? { id: { not: id } } : {}) },
      })
    )
      throw new TransactionError("duplicateName", 409);
    if (
      !old &&
      (await tx.financialAccount.count({
        where: { userId, isArchived: false },
      })) >= 100
    )
      throw new TransactionError("accountLimit");
    const account = old
      ? await tx.financialAccount.update({
          where: { id: old.id },
          data: {
            name: v.name,
            type: v.type,
            ...(v.shop !== undefined ? { shop: v.shop } : {}),
            version: { increment: 1 },
          },
        })
      : await tx.financialAccount.create({
          data: {
            userId,
            name: v.name,
            shop: v.shop ?? "",
            type: v.type,
            currency: v.currency,
            balance: v.openingBalance,
            isDefault: !(await tx.financialAccount.findFirst({
              where: { userId, isArchived: false, isDefault: true },
            })),
          },
        });
    await tx.user.update({
      where: { id: userId },
      data: { reportVersion: { increment: 1 } },
    });
    return account.id;
  });
}
export async function accountAction(
  userId: string,
  id: string,
  version: number,
  action: "delete" | "default",
) {
  return prisma.$transaction(async (tx) => {
    await ownerLock(tx, userId);
    const old = await tx.financialAccount.findFirst({
      where: { id, userId, isArchived: false },
    });
    if (!old) throw new TransactionError("notFound", 404);
    if (old.version !== version) throw new TransactionError("conflict", 409);
    if (action === "default") {
      await tx.financialAccount.updateMany({
        where: { userId, isDefault: true },
        data: { isDefault: false, version: { increment: 1 } },
      });
      await tx.financialAccount.update({
        where: { id },
        data: { isDefault: true, version: { increment: 1 } },
      });
      return "default";
    }
    if (!old.balance.isZero()) throw new TransactionError("accountHasBalance", 409);
    const openLoans = await tx.$queryRaw<{ id: string }[]>`
      SELECT l.id FROM "AccountLoan" l
      WHERE l."userId"=${userId} AND l."cancelledAt" IS NULL
        AND (l."lenderAccountId"=${id} OR l."borrowerAccountId"=${id})
        AND l.amount > COALESCE((SELECT SUM(p.amount) FROM "AccountLoanPayment" p
          WHERE p."userId"=${userId} AND p."loanId"=l.id AND p."voidedAt" IS NULL),0)
      LIMIT 1`;
    if (openLoans.length) throw new TransactionError("accountHasLoan", 409);
    const referenced =
      (await tx.accountLoan.count({
        where: { userId, OR: [{ lenderAccountId: id }, { borrowerAccountId: id }] },
      })) +
      (await tx.debtPayment.count({ where: { userId, accountId: id } })) +
      (await tx.transaction.count({ where: { userId, accountId: id } })) +
      (await tx.recurringRule.count({ where: { userId, accountId: id } }));
    // JSON transfer destinations are also references, including historical templates.
    const targets = await tx.recurringRule.count({
      where: {
        userId,
        transactionTemplate: { path: ["toAccountId"], equals: id },
      },
    });
    if (referenced || targets) {
      await tx.financialAccount.update({
        where: { id },
        data: { isArchived: true, isDefault: false, version: { increment: 1 } },
      });
      await tx.recurringRule.updateMany({
        where: {
          userId,
          OR: [{ accountId: id }, { transactionTemplate: { path: ["toAccountId"], equals: id } }],
        },
        data: { isActive: false, version: { increment: 1 } },
      });
    } else await tx.financialAccount.delete({ where: { id } });
    if (old.isDefault) {
      const replacement = await tx.financialAccount.findFirst({
        where: { userId, isArchived: false },
        orderBy: { createdAt: "asc" },
      });
      if (replacement)
        await tx.financialAccount.update({
          where: { id: replacement.id },
          data: { isDefault: true, version: { increment: 1 } },
        });
    }
    await tx.user.update({
      where: { id: userId },
      data: { reportVersion: { increment: 1 } },
    });
    return referenced || targets ? "archived" : "deleted";
  });
}
