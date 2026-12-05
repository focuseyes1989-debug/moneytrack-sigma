import { EmailChangeConfirmation } from "@/components/settings/email-confirmation";
import { LanguageProvider } from "@/components/auth/language";
export default function VerifyEmailChangePage() {
  return (
    <LanguageProvider>
      <EmailChangeConfirmation />
    </LanguageProvider>
  );
}
