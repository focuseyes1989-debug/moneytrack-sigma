import { transactionRoute, readJson } from "@/lib/transactions/http";
import { payDebt } from "@/lib/debts/service";
import { revalidateDebts } from "@/lib/debts/revalidate";
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  return transactionRoute(request, async (user) => {
    const { id } = await context.params;
    const paymentId = await payDebt(user, id, await readJson(request));
    revalidateDebts();
    return Response.json({ id: paymentId }, { status: 201 });
  });
}
