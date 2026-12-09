import { transactionRoute } from "@/lib/transactions/http";
import { voidDebtPayment } from "@/lib/debts/service";
import { revalidateDebts } from "@/lib/debts/revalidate";
export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string; paymentId: string }> },
) {
  return transactionRoute(request, async (user) => {
    const { id, paymentId } = await context.params;
    await voidDebtPayment(user.id, id, paymentId);
    revalidateDebts();
    return Response.json({ ok: true });
  });
}
