import { transactionRoute, readJson } from "@/lib/transactions/http";
import { exportTransactions } from "@/lib/queries/transactions";
export const runtime = "nodejs";
export async function POST(request: Request) {
  return transactionRoute(
    request,
    async (user) =>
      new Response(await exportTransactions(user, await readJson(request)), {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="moneytrack-transactions.csv"',
        },
      }),
  );
}
