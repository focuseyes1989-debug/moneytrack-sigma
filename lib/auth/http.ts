import "server-only";
import { captureException } from "@sentry/nextjs";
import { NextResponse } from "next/server";
import type { z } from "zod";
import { appOrigin } from "./mail";
import { allowAttempt } from "./rate-limit";
import { InvalidTokenError } from "./service";

type Result = { code: string; status?: number };
export function authEndpoint<T extends z.ZodTypeAny>(
  scope: string,
  schema: T,
  run: (input: z.infer<T>) => Promise<Result>,
) {
  return async (request: Request) => {
    const reply = (code: string, status: number) =>
      NextResponse.json(
        { code },
        {
          status,
          headers: { "Cache-Control": "no-store" },
        },
      );
    try {
      // Custom auth mutations are same-origin JSON POSTs; Auth.js handles its own CSRF.
      if (request.headers.get("origin") !== appOrigin()) return reply("forbidden", 403);
      if (!request.headers.get("content-type")?.startsWith("application/json"))
        return reply("invalidInput", 415);
      if (Number(request.headers.get("content-length")) > 8192) return reply("invalidInput", 413);
      const reader = request.body?.getReader();
      if (!reader) return reply("invalidInput", 400);
      let size = 0;
      const chunks: Uint8Array[] = [];
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > 8192) {
          await reader.cancel();
          return reply("invalidInput", 413);
        }
        chunks.push(value);
      }
      let raw: unknown;
      try {
        raw = JSON.parse(Buffer.concat(chunks).toString("utf8"));
      } catch {
        return reply("invalidInput", 400);
      }
      const parsed = schema.safeParse(raw);
      if (!parsed.success) return reply("invalidInput", 400);
      // Shared database counters: do not trust arbitrary forwarded IP headers.
      const input = parsed.data as { email?: string; token?: string };
      if (
        !(await allowAttempt(`${scope}:global`, "all", 200)) ||
        !(await allowAttempt(scope, input.email ?? input.token ?? "all", 5))
      ) {
        return reply("tooManyRequests", 429);
      }
      const result = await run(parsed.data);
      return reply(result.code, result.status ?? 200);
    } catch (error) {
      if (error instanceof InvalidTokenError) return reply("invalidToken", 400);
      captureException(error);
      console.error("MoneyTrack auth request failed:", scope);
      return reply("serverError", 503);
    }
  };
}
