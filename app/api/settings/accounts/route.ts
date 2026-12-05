import { settingsRoute, readJson } from "@/lib/settings/http";
import { listAccounts, saveAccount } from "@/lib/settings/accounts";
import { revalidatePath } from "next/cache";
export async function GET(request: Request) {
  return settingsRoute(request, async (user) => Response.json(await listAccounts(user.id)));
}
export async function POST(request: Request) {
  return settingsRoute(request, async (user) => {
    const id = await saveAccount(user.id, await readJson(request));
    revalidatePath("/", "layout");
    return Response.json({ id }, { status: 201 });
  });
}
