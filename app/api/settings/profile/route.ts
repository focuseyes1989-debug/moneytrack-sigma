import { settingsRoute, readJson } from "@/lib/settings/http";
import { prisma } from "@/lib/prisma";
import { profileSelect, saveProfile } from "@/lib/settings/profile";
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
  return settingsRoute(request, async (user) =>
    Response.json(await saveProfile(user.id, await readJson(request))),
  );
}
