import { transactionRoute } from "@/lib/transactions/http";
import { reverseAccountLoanPayment } from "@/lib/account-loans/service";
import { revalidateDebts } from "@/lib/debts/revalidate";
export const runtime = "nodejs";
export async function DELETE(
  request: Request,
  ctx: { params: Promise<{ id: string; paymentId: string }> },
) {
  return transactionRoute(request, async (user) => {
    const { id, paymentId } = await ctx.params;
    await reverseAccountLoanPayment(user.id, id, paymentId);
    revalidateDebts();
    return Response.json({ ok: true });
  });
}
