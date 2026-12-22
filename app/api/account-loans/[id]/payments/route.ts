import { transactionRoute, readJson } from "@/lib/transactions/http";
import { repayAccountLoan } from "@/lib/account-loans/service";
import { revalidateDebts } from "@/lib/debts/revalidate";
export const runtime = "nodejs";
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  return transactionRoute(request, async (user) => {
    const id = await repayAccountLoan(user, (await ctx.params).id, await readJson(request));
    revalidateDebts();
    return Response.json({ id }, { status: 201 });
  });
}
