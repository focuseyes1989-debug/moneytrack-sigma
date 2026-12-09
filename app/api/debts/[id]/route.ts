import { transactionRoute, readJson } from "@/lib/transactions/http";
import { saveDebt, deleteDebt } from "@/lib/debts/service";
import { revalidateDebts } from "@/lib/debts/revalidate";
import { TransactionError } from "@/lib/transactions/errors";
type Context = { params: Promise<{ id: string }> };
export async function PATCH(request: Request, context: Context) {
  return transactionRoute(request, async (user) => {
    const { id } = await context.params;
    await saveDebt(user, await readJson(request), id);
    revalidateDebts();
    return Response.json({ ok: true });
  });
}
export async function DELETE(request: Request, context: Context) {
  return transactionRoute(request, async (user) => {
    const { id } = await context.params;
    const body = await readJson(request);
    if (
      !body ||
      typeof body !== "object" ||
      !("version" in body) ||
      !Number.isInteger(body.version)
    )
      throw new TransactionError("invalidInput");
    await deleteDebt(user.id, id, Number(body.version));
    revalidateDebts();
    return Response.json({ ok: true });
  });
}
