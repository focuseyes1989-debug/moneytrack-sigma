import { settingsRoute, readJson } from "@/lib/settings/http";
import { deleteUser } from "@/lib/settings/data";
export const maxDuration = 60;
export async function DELETE(request: Request) {
  return settingsRoute(request, async (user, device) => {
    await deleteUser(user.id, device, await readJson(request));
    return Response.json({ ok: true });
  });
}
