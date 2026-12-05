import { transactionRoute, readJson } from "@/lib/transactions/http";
import { prisma } from "@/lib/prisma";
import { TransactionError } from "@/lib/transactions/errors";
import { deleteCategory, saveCategory, setCategoryArchived } from "@/lib/categories/service";
import { revalidateCategories } from "@/lib/categories/revalidate";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Params = { params: Promise<{ id: string }> };
export async function GET(request: Request, { params: pendingParams }: Params) {
  const params = await pendingParams;
  return transactionRoute(request, async (user) => {
    const row = await prisma.category.findFirst({
      where: { id: params.id, userId: user.id, isSystem: false },
    });
    if (!row) throw new TransactionError("notFound", 404);
    return Response.json(row);
  });
}
export async function PATCH(request: Request, { params: pendingParams }: Params) {
  const params = await pendingParams;
  return transactionRoute(request, async (user) => {
    const input = await readJson(request);
    if (!input || typeof input !== "object" || Array.isArray(input))
      throw new TransactionError("invalidInput");
    const row = await prisma.category.findFirst({
      where: { id: params.id, userId: user.id, isSystem: false },
    });
    if (!row) throw new TransactionError("notFound", 404);
    const result =
      "isArchived" in input
        ? await setCategoryArchived(user.id, params.id, input)
        : await saveCategory(
            user.id,
            { ...row, ...input, version: (input as Record<string, unknown>).version },
            params.id,
          );
    revalidateCategories();
    return Response.json(result);
  });
}
export async function DELETE(request: Request, { params: pendingParams }: Params) {
  const params = await pendingParams;
  return transactionRoute(request, async (user) => {
    const result = await deleteCategory(user.id, params.id);
    revalidateCategories();
    return Response.json(result);
  });
}
