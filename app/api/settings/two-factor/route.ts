import { settingsRoute, readJson } from "@/lib/settings/http";
import {
  setupTwoFactor,
  enableTwoFactor,
  disableTwoFactor,
  rotateRecoveryCodes,
} from "@/lib/settings/two-factor";
import { allowAttempt } from "@/lib/auth/rate-limit";
import { TransactionError } from "@/lib/transactions/errors";
import { z } from "zod";
export async function POST(request: Request) {
  return settingsRoute(request, async (user, device) => {
    if (!(await allowAttempt("two-factor-setup", user.id, 8)))
      throw new TransactionError("tooManyRequests", 429);
    const raw = await readJson(request);
    const v = z
      .object({
        action: z.enum(["setup", "enable", "disable", "regenerate"]),
        code: z.string().max(64).default(""),
      })
      .safeParse(raw);
    if (!v.success) throw new TransactionError("invalidInput");
    if (v.data.action === "setup") return Response.json(await setupTwoFactor(user.id, device, raw));
    if (v.data.action === "enable")
      return Response.json({
        recoveryCodes: await enableTwoFactor(user.id, device, v.data.code),
        reauthenticate: true,
      });
    if (v.data.action === "regenerate")
      return Response.json({
        recoveryCodes: await rotateRecoveryCodes(user.id, device, raw),
        reauthenticate: true,
      });
    await disableTwoFactor(user.id, device, raw);
    return Response.json({ ok: true, reauthenticate: true });
  });
}
