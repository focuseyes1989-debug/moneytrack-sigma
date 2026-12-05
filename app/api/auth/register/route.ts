import { authEndpoint } from "@/lib/auth/http";
import { registerSchema } from "@/lib/auth/validation";
import { registerUser } from "@/lib/auth/service";
export const runtime = "nodejs";
export const POST = authEndpoint("register", registerSchema, async (input) => {
  await registerUser(input);
  return { code: "registrationSent", status: 202 };
});
