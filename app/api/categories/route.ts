import { transactionRoute, readJson } from "@/lib/transactions/http";
import { getCategories } from "@/lib/queries/categories";
import { saveCategory } from "@/lib/categories/service";
import { revalidateCategories } from "@/lib/categories/revalidate";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  return transactionRoute(request, async (user) => Response.json(await getCategories(user)));
}
export async function POST(request: Request) {
  return transactionRoute(request, async (user) => {
    const result = await saveCategory(user.id, await readJson(request));
    revalidateCategories();
    return Response.json(result, { status: 201 });
  });
}
