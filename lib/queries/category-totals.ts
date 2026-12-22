import "server-only";
import { prisma } from "@/lib/prisma";
import { Money } from "@/lib/dashboard/math";
import type { TransactionUser } from "@/lib/transactions/access";
import { reportFilterSchema, resolveReportRange } from "@/lib/reports/range";
import { categoryTreeOrder } from "@/lib/categories/hierarchy";

export async function getCategoryTotals(
  user: TransactionUser,
  params: Record<string, string | string[] | undefined> = {},
  accountId?: string,
  shop?: string,
) {
  const allTime = params.preset === "all-time";
  const parsed = reportFilterSchema.safeParse(
    allTime ? { ...params, preset: "this-month" } : params,
  );
  let filters = parsed.success ? parsed.data : reportFilterSchema.parse({});
  let invalidRange = !parsed.success;
  let range;
  try {
    range = resolveReportRange(filters, user.today, user.timeZone);
  } catch {
    invalidRange = true;
    filters = reportFilterSchema.parse({});
    range = resolveReportRange(filters, user.today, user.timeZone);
  }
  const currency = filters.currency ?? user.currency;
  const result = await prisma.$transaction(
    async (tx) => {
      const [categories, amounts] = await Promise.all([
        tx.category.findMany({
          where: { userId: user.id, isSystem: accountId ? undefined : false },
          select: {
            id: true,
            name: true,
            nameMy: true,
            parentId: true,
            type: true,
            position: true,
            isArchived: true,
          },
          orderBy: [{ position: "asc" }, { id: "asc" }],
        }),
        tx.transaction.groupBy({
          by: ["categoryId", "type"],
          where: {
            userId: user.id,
            accountId,
            ...(shop ? { account: { shop } } : {}),
            currency,
            deletedAt: null,
            ...(accountId
              ? { OR: [{ transferGroupId: null }, { type: "INCOME" as const }] }
              : { transferGroupId: null }),
            date: { gte: allTime ? undefined : range.start, lt: range.end },
          },
          _sum: { amount: true },
          _count: { _all: true },
        }),
      ]);
      const totals = new Map(
        amounts.map((row) => [
          row.categoryId,
          { amount: new Money(row._sum.amount?.toString() ?? "0"), count: row._count._all },
        ]),
      );
      const rows = categoryTreeOrder(categories).map((row) => {
        const own = totals.get(row.id);
        const children = categories.filter((child) => child.parentId === row.id);
        const amount = children.reduce(
          (sum, child) => sum.plus(totals.get(child.id)?.amount ?? 0),
          own?.amount ?? new Money(0),
        );
        const count = children.reduce(
          (sum, child) => sum + (totals.get(child.id)?.count ?? 0),
          own?.count ?? 0,
        );
        return {
          ...row,
          amount: amount.toFixed(2),
          ownAmount: (own?.amount ?? new Money(0)).toFixed(2),
          count,
          childCount: children.length,
        };
      });
      const sum = (type: "INCOME" | "EXPENSE") =>
        amounts
          .filter((row) => row.type === type)
          .reduce((total, row) => total.plus(row._sum.amount?.toString() ?? "0"), new Money(0));
      const income = sum("INCOME"),
        expense = sum("EXPENSE");
      return {
        rows,
        income: income.toFixed(2),
        expense: expense.toFixed(2),
        net: income.minus(expense).toFixed(2),
      };
    },
    { isolationLevel: "RepeatableRead" },
  );
  return {
    ...result,
    currency,
    preset: allTime ? ("all-time" as const) : filters.preset,
    from: allTime ? "" : range.from,
    to: range.to,
    today: user.today,
    timeZone: user.timeZone,
    invalidRange,
  };
}
export type CategoryTotalsData = Awaited<ReturnType<typeof getCategoryTotals>>;
