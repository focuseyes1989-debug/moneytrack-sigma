import { settingsRoute, readJson } from "@/lib/settings/http";
import { importData } from "@/lib/settings/data";
import { revalidatePath } from "next/cache";
export const maxDuration = 60;
export async function POST(request: Request) {
  return settingsRoute(request, async (user) => {
    const count = await importData(user, await readJson(request, 1500000));
    revalidatePath("/", "layout");
    return Response.json({ count });
  });
}
