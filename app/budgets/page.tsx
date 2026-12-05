import { transactionUser } from "@/lib/transactions/access";
import { prisma } from "@/lib/prisma";
import { getBudgetSnapshot } from "@/lib/queries/budgets";
import { BudgetManager } from "@/components/budgets/budget-manager";
import { categoryPath, categoryParentSelect } from "@/lib/categories/hierarchy";
export default async function BudgetsPage() {
  const user = await transactionUser();
  const [data, categories] = await Promise.all([
    getBudgetSnapshot(user.id, user.timeZone, new Date().toISOString()),
    prisma.category.findMany({
      where: { userId: user.id, type: "EXPENSE", isArchived: false, isSystem: false },
      select: { id: true, name: true, nameMy: true, parent: { select: categoryParentSelect } },
      orderBy: [{ position: "asc" }, { name: "asc" }],
    }),
  ]);
  return (
    <BudgetManager
      data={data}
      categories={categories.map(categoryPath)}
      today={user.today}
      currency={user.currency}
    />
  );
}
