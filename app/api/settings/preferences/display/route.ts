import { settingsRoute, readJson } from "@/lib/settings/http";
import { prisma } from "@/lib/prisma";
import { z } from "zod";
import { TransactionError } from "@/lib/transactions/errors";
export async function PATCH(request: Request) {
  return settingsRoute(request, async (user) => {
    const v = z
      .object({
        language: z.enum(["my", "en"]).optional(),
        theme: z.enum(["SYSTEM", "LIGHT", "DARK"]).optional(),
      })
      .strict()
      .refine((v) => v.language || v.theme)
      .safeParse(await readJson(request));
    if (!v.success) throw new TransactionError("invalidInput");
    await prisma.user.update({ where: { id: user.id }, data: v.data });
    return Response.json({ ok: true });
  });
}
