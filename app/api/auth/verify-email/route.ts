import { authEndpoint } from "@/lib/auth/http";
import { tokenSchema } from "@/lib/auth/validation";
import { verifyEmail } from "@/lib/auth/service";
export const runtime = "nodejs";
export const POST = authEndpoint("verify", tokenSchema, async ({ token }) => {
  await verifyEmail(token);
  return { code: "emailVerified" };
});
