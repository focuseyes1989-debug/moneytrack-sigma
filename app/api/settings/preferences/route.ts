import { settingsRoute, readJson } from "@/lib/settings/http";
import { prisma } from "@/lib/prisma";
import { profileSelect, savePreferences } from "@/lib/settings/profile";
import { revalidatePath } from "next/cache";
export async function GET(request: Request) {
  return settingsRoute(request, async (user) =>
    Response.json(
      await prisma.user.findUniqueOrThrow({
        where: { id: user.id },
        select: profileSelect,
      }),
    ),
  );
}
export async function PATCH(request: Request) {
  return settingsRoute(request, async (user) => {
    const result = await savePreferences(user.id, await readJson(request));
    revalidatePath("/", "layout");
    return Response.json(result);
  });
}
