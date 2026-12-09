import { transactionRoute, readJson } from "@/lib/transactions/http";
import { listDebts, saveDebt } from "@/lib/debts/service";
import { revalidateDebts } from "@/lib/debts/revalidate";
export const runtime = "nodejs";
export async function GET(request: Request) {
  return transactionRoute(request, async (user) => Response.json(await listDebts(user.id)));
}
export async function POST(request: Request) {
  return transactionRoute(request, async (user) => {
    const id = await saveDebt(user, await readJson(request));
    revalidateDebts();
    return Response.json({ id }, { status: 201 });
  });
}
