import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { transactionRoute, readJson } from "@/lib/transactions/http";
import { getTransaction } from "@/lib/queries/transactions";
import { writeTransaction, deleteTransactions } from "@/lib/transactions/service";
import { TransactionError } from "@/lib/transactions/errors";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Params = { params: Promise<{ id: string }> };
export async function GET(request: Request, { params: pendingParams }: Params) {
  const params = await pendingParams;
  return transactionRoute(request, async (user) =>
    NextResponse.json(await getTransaction(user, params.id)),
  );
}
export async function PATCH(request: Request, { params: pendingParams }: Params) {
  const params = await pendingParams;
  return transactionRoute(request, async (user) => {
    const input = await readJson(request);
    if (!input || typeof input !== "object" || Array.isArray(input))
      throw new TransactionError("invalidInput");
    const detail = await getTransaction(user, params.id);
    // PATCH accepts partial fields but always requires the caller's version.
    const id = await writeTransaction(
      user,
      {
        ...detail,
        date: detail.localDate,
        ...input,
        version: (input as Record<string, unknown>).version,
      },
      params.id,
    );
    revalidatePath("/dashboard");
    revalidatePath("/reports");
    revalidatePath("/categories");
    revalidatePath("/transactions");
    revalidatePath(`/transactions/${params.id}`);
    return NextResponse.json({ id, code: "saved" });
  });
}
export async function DELETE(request: Request, { params: pendingParams }: Params) {
  const params = await pendingParams;
  return transactionRoute(request, async (user) => {
    const count = await deleteTransactions(user, { ids: [params.id] });
    revalidatePath("/dashboard");
    revalidatePath("/reports");
    revalidatePath("/categories");
    revalidatePath("/transactions");
    return NextResponse.json({ count, code: "deleted" });
  });
}
