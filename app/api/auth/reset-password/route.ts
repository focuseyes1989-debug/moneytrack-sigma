import { authEndpoint } from "@/lib/auth/http";
import { resetSchema } from "@/lib/auth/validation";
import { resetPassword } from "@/lib/auth/service";
export const runtime = "nodejs";
export const POST = authEndpoint("reset", resetSchema, async ({ token, password }) => {
  await resetPassword(token, password);
  return { code: "passwordReset" };
});
