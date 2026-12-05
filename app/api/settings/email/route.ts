import { settingsRoute, readJson } from "@/lib/settings/http";
import { requestEmailChange } from "@/lib/settings/profile";
export async function POST(request: Request) {
  return settingsRoute(request, async (user, device) => {
    await requestEmailChange(user.id, device, await readJson(request));
    return Response.json({ ok: true });
  });
}
