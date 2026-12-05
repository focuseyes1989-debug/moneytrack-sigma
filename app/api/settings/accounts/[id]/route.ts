import { settingsRoute, readJson } from "@/lib/settings/http";
import { saveAccount, accountAction } from "@/lib/settings/accounts";
import { TransactionError } from "@/lib/transactions/errors";
import { z } from "zod";
import { revalidatePath } from "next/cache";
export async function PATCH(
  request: Request,
  { params: pendingParams }: { params: Promise<{ id: string }> },
) {
  const params = await pendingParams;
  return settingsRoute(request, async (user) => {
    const id = await saveAccount(user.id, await readJson(request), params.id);
    revalidatePath("/", "layout");
    return Response.json({ id });
  });
}
export async function POST(
  request: Request,
  { params: pendingParams }: { params: Promise<{ id: string }> },
) {
  const params = await pendingParams;
  return settingsRoute(request, async (user) => {
    const v = z
      .object({
        version: z.number().int().positive(),
        action: z.enum(["delete", "default"]),
      })
      .safeParse(await readJson(request));
    if (!v.success) throw new TransactionError("invalidInput");
    const result = await accountAction(user.id, params.id, v.data.version, v.data.action);
    revalidatePath("/", "layout");
    return Response.json({ result });
  });
}
