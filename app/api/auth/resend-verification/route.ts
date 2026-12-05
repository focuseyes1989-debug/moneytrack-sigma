import { authEndpoint } from "@/lib/auth/http";
import { emailSchema } from "@/lib/auth/validation";
import { requestEmail } from "@/lib/auth/service";
export const runtime = "nodejs";
export const POST = authEndpoint("resend", emailSchema, async ({ email }) => {
  await requestEmail(email, "VERIFY_EMAIL");
  return { code: "verificationSent", status: 202 };
});
