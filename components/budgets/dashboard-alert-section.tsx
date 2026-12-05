import type { DashboardContext } from "@/lib/dashboard/types";
import { budgetAtThreshold } from "@/lib/budget";
import { getBudgetSnapshot } from "@/lib/queries/budgets";
import { DashboardBudgetAlert } from "./dashboard-alert";
import { prisma } from "@/lib/prisma";
export async function DashboardBudgetAlertSection({ ctx }: { ctx: DashboardContext }) {
  const preferences = await prisma.user.findUnique({
    where: { id: ctx.userId },
    select: { budgetInApp: true },
  });
  if (!preferences?.budgetInApp) return null;
  const snapshot = await getBudgetSnapshot(ctx.userId, ctx.timeZone, ctx.now.toISOString());
  const budgets = snapshot.rows.filter(
    (row) =>
      !row.isArchived &&
      row.startDate <= ctx.today &&
      row.endDate > ctx.today &&
      budgetAtThreshold(row.spent, row.limit, 80),
  );
  return <DashboardBudgetAlert budgets={budgets} />;
}
