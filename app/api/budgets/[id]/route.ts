import { prisma } from "@/lib/prisma";
import { transactionRoute, readJson } from "@/lib/transactions/http";
import { TransactionError } from "@/lib/transactions/errors";
import { archiveBudget, saveBudget } from "@/lib/budgets/service";
import { getBudgetSnapshot } from "@/lib/queries/budgets";
import { revalidateBudgets } from "@/lib/budgets/revalidate";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Params = { params: Promise<{ id: string }> };
export async function GET(request: Request, { params: pendingParams }: Params) {
  const params = await pendingParams;
  return transactionRoute(request, async (user) => {
    const row = (
      await getBudgetSnapshot(user.id, user.timeZone, new Date().toISOString())
    ).rows.find((budget) => budget.id === params.id);
    if (!row) throw new TransactionError("notFound", 404);
    return Response.json(row);
  });
}
export async function PATCH(request: Request, { params: pendingParams }: Params) {
  const params = await pendingParams;
  return transactionRoute(request, async (user) => {
    const input = await readJson(request);
    if (!input || typeof input !== "object" || Array.isArray(input))
      throw new TransactionError("invalidInput");
    const row = await prisma.budget.findFirst({ where: { id: params.id, userId: user.id } });
    if (!row) throw new TransactionError("notFound", 404);
    const result =
      "isArchived" in input
        ? await archiveBudget(user, params.id, input)
        : await saveBudget(
            user,
            {
              ...row,
              amount: row.amount.toFixed(2),
              startDate: row.startDate.toISOString().slice(0, 10),
              ...input,
              version: (input as Record<string, unknown>).version,
            },
            params.id,
          );
    revalidateBudgets();
    return Response.json(result);
  });
}
export async function DELETE(request: Request, { params: pendingParams }: Params) {
  const params = await pendingParams;
  return transactionRoute(request, async (user) => {
    const result = await archiveBudget(user, params.id);
    revalidateBudgets();
    return Response.json(result);
  });
}
