import { RegisterForm } from "@/components/auth/register-form";
export default function RegisterPage() {
  return (
    <RegisterForm
      googleEnabled={!!(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET)}
    />
  );
}
