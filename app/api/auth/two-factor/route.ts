import { auth } from "@/auth";
import { readJson, sameOrigin } from "@/lib/transactions/http";
import { TransactionError } from "@/lib/transactions/errors";
import { allowAttempt } from "@/lib/auth/rate-limit";
import { verifySessionFactor } from "@/lib/settings/two-factor";
import { z } from "zod";
export async function POST(request: Request) {
  try {
    sameOrigin(request);
    const session = await auth();
    if (!session?.user) throw new TransactionError("unauthorized", 401);
    if (!(await allowAttempt("two-factor-challenge", session.user.id, 8)))
      throw new TransactionError("tooManyRequests", 429);
    const v = z.object({ code: z.string().min(6).max(64) }).parse(await readJson(request));
    await verifySessionFactor(
      session.user.id,
      session.user.deviceId,
      session.user.sessionVersion,
      v.code,
    );
    return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return Response.json(
      { code: e instanceof TransactionError ? e.code : "invalidProof" },
      {
        status: e instanceof TransactionError ? e.status : 400,
        headers: { "Cache-Control": "no-store" },
      },
    );
  }
}
