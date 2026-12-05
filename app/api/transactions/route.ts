import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { transactionRoute, readJson } from "@/lib/transactions/http";
import { listTransactions } from "@/lib/queries/transactions";
import { writeTransaction } from "@/lib/transactions/service";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  return transactionRoute(request, async (user) =>
    NextResponse.json(
      await listTransactions(user, Object.fromEntries(new URL(request.url).searchParams)),
    ),
  );
}
export async function POST(request: Request) {
  return transactionRoute(request, async (user) => {
    const id = await writeTransaction(user, await readJson(request));
    revalidatePath("/dashboard");
    revalidatePath("/reports");
    revalidatePath("/categories");
    revalidatePath("/transactions");
    return NextResponse.json({ id, code: "saved" }, { status: 201 });
  });
}
