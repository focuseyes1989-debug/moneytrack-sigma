import "server-only";
import { captureException } from "@sentry/nextjs";
import { NextResponse } from "next/server";
import { appOrigin } from "@/lib/auth/mail";
import { allowAttempt } from "@/lib/auth/rate-limit";
import { transactionUser, type TransactionUser } from "./access";
import { TransactionError } from "./errors";

export function sameOrigin(request: Request) {
  if (request.headers.get("origin") !== appOrigin()) throw new TransactionError("forbidden", 403);
}
export async function readJson(request: Request, max = 16384): Promise<unknown> {
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    throw new TransactionError("invalidInput", 415);
  if (Number(request.headers.get("content-length")) > max)
    throw new TransactionError("invalidInput", 413);
  const reader = request.body?.getReader();
  if (!reader) throw new TransactionError("invalidInput");
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > max) {
      await reader.cancel();
      throw new TransactionError("invalidInput", 413);
    }
    chunks.push(value);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new TransactionError("invalidInput");
  }
}
export async function transactionRoute(
  request: Request,
  run: (user: TransactionUser) => Promise<Response>,
) {
  try {
    const user = await transactionUser();
    if (request.method === "GET" && !(await allowAttempt("api-read", user.id, 1200)))
      throw new TransactionError("tooManyRequests", 429);
    if (request.method !== "GET") {
      sameOrigin(request);
      if (!(await allowAttempt("transaction-write", user.id, 120)))
        throw new TransactionError("tooManyRequests", 429);
    }
    const response = await run(user);
    response.headers.set("Cache-Control", "no-store");
    return response;
  } catch (error) {
    if (!(error instanceof TransactionError)) captureException(error);
    const value =
      error instanceof TransactionError ? error : new TransactionError("serverError", 503);
    return NextResponse.json(
      { code: value.code, fields: value.fields },
      { status: value.status, headers: { "Cache-Control": "no-store" } },
    );
  }
}
