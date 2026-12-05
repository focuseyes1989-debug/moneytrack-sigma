import { EmailRequestForm } from "@/components/auth/recovery-forms";
export default function ResendPage() {
  return <EmailRequestForm kind="resend-verification" />;
}
