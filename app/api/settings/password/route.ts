import { settingsRoute, readJson } from "@/lib/settings/http";
import { changePassword } from "@/lib/settings/profile";
export async function POST(request: Request) {
  return settingsRoute(request, async (user, device) => {
    await changePassword(user.id, device, await readJson(request));
    return Response.json({ ok: true });
  });
}
