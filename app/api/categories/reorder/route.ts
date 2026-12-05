import { transactionRoute, readJson } from "@/lib/transactions/http";
import { reorderCategories } from "@/lib/categories/service";
import { revalidateCategories } from "@/lib/categories/revalidate";
export const runtime = "nodejs";
export async function PATCH(request: Request) {
  return transactionRoute(request, async (user) => {
    const result = await reorderCategories(user.id, await readJson(request, 131072));
    revalidateCategories();
    return Response.json(result);
  });
}
