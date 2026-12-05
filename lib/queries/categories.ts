import "server-only";
import { prisma } from "@/lib/prisma";
import { Money } from "@/lib/dashboard/math";
import { TransactionError } from "@/lib/transactions/errors";
import type { TransactionUser } from "@/lib/transactions/access";
import type { CategoryData } from "@/lib/categories/types";
import { suggestCategories } from "@/lib/categories/suggestions";
export async function getCategories(user: TransactionUser): Promise<CategoryData> {
  return prisma.$transaction(
    async (tx) => {
      const now = new Date();
      const [owner, categories, totals, notes] = await Promise.all([
        tx.user.findUnique({ where: { id: user.id }, select: { categoryOrderVersion: true } }),
        tx.category.findMany({
          where: { userId: user.id, isSystem: false },
          orderBy: [{ position: "asc" }, { createdAt: "asc" }, { id: "asc" }],
          include: {
            _count: {
              select: { transactions: true, budgets: true, recurringRules: true, children: true },
            },
          },
        }),
        tx.transaction.groupBy({
          by: ["categoryId", "currency"],
          where: {
            userId: user.id,
            date: { gte: user.monthStart, lte: now },
            deletedAt: null,
            transferGroupId: null,
          },
          _sum: { amount: true },
        }),
        tx.transaction.findMany({
          where: {
            userId: user.id,
            deletedAt: null,
            transferGroupId: null,
            note: { not: null },
            date: { gte: new Date(now.getTime() - 90 * 86400000), lte: now },
          },
          orderBy: [{ date: "desc" }, { id: "desc" }],
          take: 300,
          select: { note: true, type: true },
        }),
      ]);
      if (!owner) throw new TransactionError("unauthorized", 401);
      return {
        currency: user.currency,
        orderVersion: owner.categoryOrderVersion,
        categories: categories.map((row) => ({
          id: row.id,
          parentId: row.parentId,
          parentName: categories.find((parent) => parent.id === row.parentId)?.name,
          parentNameMy: categories.find((parent) => parent.id === row.parentId)?.nameMy,
          childCount: row._count.children,
          name: row.name,
          nameMy: row.nameMy,
          type: row.type,
          icon: row.icon,
          color: row.color,
          position: row.position,
          version: row.version,
          isDefault: row.isDefault,
          isArchived: row.isArchived,
          transactionCount:
            row._count.transactions +
            categories
              .filter((child) => child.parentId === row.id)
              .reduce((sum, child) => sum + child._count.transactions, 0),
          referenceCount:
            row._count.transactions +
            row._count.budgets +
            row._count.recurringRules +
            row._count.children,
          monthlyTotals: (["MMK", "THB", "USD"] as const)
            .filter(
              (currency) =>
                currency !== "USD" ||
                user.currency === "USD" ||
                totals.some((total) => total.currency === "USD"),
            )
            .map((currency) => ({
              currency,
              amount: totals
                .filter(
                  (total) =>
                    total.currency === currency &&
                    (total.categoryId === row.id ||
                      categories.some(
                        (child) => child.id === total.categoryId && child.parentId === row.id,
                      )),
                )
                .reduce((sum, total) => sum.plus(total._sum.amount ?? 0), new Money(0))
                .toFixed(2),
            })),
          monthlyTotal: totals
            .filter(
              (total) =>
                total.currency === user.currency &&
                (total.categoryId === row.id ||
                  categories.some(
                    (child) => child.id === total.categoryId && child.parentId === row.id,
                  )),
            )
            .reduce((sum, total) => sum.plus(total._sum.amount ?? 0), new Money(0))
            .toFixed(2),
        })),
        suggestions: suggestCategories(notes, categories),
      };
    },
    { isolationLevel: "RepeatableRead" },
  );
}
