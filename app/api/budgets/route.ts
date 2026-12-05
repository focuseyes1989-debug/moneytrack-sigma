import { transactionRoute, readJson } from "@/lib/transactions/http";
import { saveBudget } from "@/lib/budgets/service";
import { getBudgetSnapshot } from "@/lib/queries/budgets";
import { revalidateBudgets } from "@/lib/budgets/revalidate";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  return transactionRoute(request, async (user) =>
    Response.json(await getBudgetSnapshot(user.id, user.timeZone, new Date().toISOString())),
  );
}
export async function POST(request: Request) {
  return transactionRoute(request, async (user) => {
    const result = await saveBudget(user, await readJson(request));
    revalidateBudgets();
    return Response.json(result, { status: 201 });
  });
}
