import "server-only";
import { auth } from "@/auth";
import { transactionRoute, readJson } from "@/lib/transactions/http";
import { TransactionError } from "@/lib/transactions/errors";
import { allowAttempt } from "@/lib/auth/rate-limit";
import type { TransactionUser } from "@/lib/transactions/access";
export { readJson };
export function settingsRoute(
  request: Request,
  run: (user: TransactionUser, deviceId: string) => Promise<Response>,
) {
  return transactionRoute(request, async (user) => {
    const session = await auth();
    if (!session?.user.deviceId || session.user.id !== user.id)
      throw new TransactionError("unauthorized", 401);
    if (request.method !== "GET" && !(await allowAttempt("settings-sensitive", user.id, 30)))
      throw new TransactionError("tooManyRequests", 429);
    return run(user, session.user.deviceId);
  });
}
