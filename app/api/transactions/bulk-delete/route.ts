import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { transactionRoute, readJson } from "@/lib/transactions/http";
import { deleteTransactions } from "@/lib/transactions/service";
export const runtime = "nodejs";
export async function POST(request: Request) {
  return transactionRoute(request, async (user) => {
    const count = await deleteTransactions(user, await readJson(request));
    revalidatePath("/dashboard");
    revalidatePath("/reports");
    revalidatePath("/categories");
    revalidatePath("/transactions");
    return NextResponse.json({ count, code: "deleted" });
  });
}
