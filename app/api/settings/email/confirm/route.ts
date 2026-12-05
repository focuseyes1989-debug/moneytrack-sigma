import { readJson, sameOrigin } from "@/lib/transactions/http";
import { confirmEmailChange } from "@/lib/settings/profile";
import { TransactionError } from "@/lib/transactions/errors";
import { allowAttempt } from "@/lib/auth/rate-limit";
import { z } from "zod";
export async function POST(request: Request) {
  try {
    sameOrigin(request);
    if (!(await allowAttempt("email-change-confirm", "all", 100)))
      throw new TransactionError("tooManyRequests", 429);
    const v = z
      .object({ token: z.string().regex(/^[a-f0-9]{64}$/) })
      .parse(await readJson(request));
    await confirmEmailChange(v.token);
    return Response.json({ ok: true });
  } catch (e) {
    return Response.json(
      { code: e instanceof TransactionError ? e.code : "invalidToken" },
      { status: e instanceof TransactionError ? e.status : 400 },
    );
  }
}
