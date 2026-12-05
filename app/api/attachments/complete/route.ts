import { z } from "zod";
import { transactionRoute, readJson } from "@/lib/transactions/http";
import { ensureAttachment } from "@/lib/transactions/attachments";
import { TransactionError } from "@/lib/transactions/errors";
export const runtime = "nodejs";
export async function POST(request: Request) {
  return transactionRoute(request, async (user) => {
    const parsed = z.object({ id: z.string().uuid() }).safeParse(await readJson(request));
    if (!parsed.success) throw new TransactionError("invalidInput");
    const { id } = parsed.data;
    await ensureAttachment(user.id, id);
    return Response.json({ id });
  });
}
