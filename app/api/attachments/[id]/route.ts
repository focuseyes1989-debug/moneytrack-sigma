import { get } from "@vercel/blob";
import { prisma } from "@/lib/prisma";
import { transactionRoute } from "@/lib/transactions/http";
import { TransactionError } from "@/lib/transactions/errors";
import { z } from "zod";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(
  request: Request,
  { params: pendingParams }: { params: Promise<{ id: string }> },
) {
  const params = await pendingParams;
  return transactionRoute(request, async (user) => {
    if (!z.string().uuid().safeParse(params.id).success)
      throw new TransactionError("notFound", 404);
    const row = await prisma.attachment.findFirst({
      where: { id: params.id, userId: user.id, ready: true },
    });
    if (!row) throw new TransactionError("notFound", 404);
    const result = await get(row.pathname, { access: "private", useCache: false });
    if (!result || result.statusCode !== 200) throw new TransactionError("notFound", 404);
    return new Response(result.stream, {
      headers: {
        "Content-Type": row.contentType,
        "Content-Disposition": "inline",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; sandbox",
        "Cache-Control": "private, no-store",
      },
    });
  });
}
