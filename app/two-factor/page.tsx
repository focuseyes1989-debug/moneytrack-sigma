import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { TwoFactorChallenge } from "@/components/settings/two-factor-challenge";
import { LanguageProvider } from "@/components/auth/language";
export const dynamic = "force-dynamic";
export default async function TwoFactorPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (session.user.mfaVerified) redirect("/dashboard");
  return (
    <LanguageProvider>
      <TwoFactorChallenge />
    </LanguageProvider>
  );
}
