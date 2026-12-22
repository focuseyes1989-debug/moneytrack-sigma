import { z } from "zod";
import { transactionRoute, readJson } from "@/lib/transactions/http";
import { cancelAccountLoan } from "@/lib/account-loans/service";
import { TransactionError } from "@/lib/transactions/errors";
import { revalidateDebts } from "@/lib/debts/revalidate";
export const runtime = "nodejs";
export async function DELETE(request: Request, ctx: { params: Promise<{ id: string }> }) {
  return transactionRoute(request, async (user) => {
    const parsed = z
      .object({ version: z.number().int().positive() })
      .safeParse(await readJson(request));
    if (!parsed.success) throw new TransactionError("invalidInput");
    await cancelAccountLoan(user.id, (await ctx.params).id, parsed.data.version);
    revalidateDebts();
    return Response.json({ ok: true });
  });
}
