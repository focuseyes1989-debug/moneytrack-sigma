import { authEndpoint } from "@/lib/auth/http";
import { emailSchema } from "@/lib/auth/validation";
import { requestEmail } from "@/lib/auth/service";
export const runtime = "nodejs";
export const POST = authEndpoint("forgot", emailSchema, async ({ email }) => {
  await requestEmail(email, "RESET_PASSWORD");
  return { code: "resetSent", status: 202 };
});
