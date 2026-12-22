"use client";
import { createContext, useContext, useEffect, useState, useCallback } from "react";

const en = {
  login: "Sign in",
  register: "Create account",
  forgot: "Forgot password?",
  reset: "Reset password",
  verify: "Verify email",
  resend: "Resend verification",
  email: "Email",
  password: "Password",
  confirmPassword: "Confirm password",
  name: "Name",
  google: "Continue with Google",
  welcome: "Keep your money in focus.",
  intro: "A clearer picture of your everyday income and expenses.",
  loginHint: "Welcome back. Sign in to your MoneyTrack account.",
  registerHint: "Start tracking with your own accounts and categories.",
  forgotHint: "Enter your email to request a password reset link.",
  resetHint: "Choose a new password with at least 12 characters.",
  verifyHint: "Confirm your email using the link we sent you.",
  passwordHint: "At least 12 characters, up to 72 UTF-8 bytes.",
  busy: "Please wait…",
  required: "This field is required.",
  invalidEmail: "Enter a valid email address.",
  passwordLength: "Use at least 12 characters.",
  passwordBytes: "Password must be at most 72 UTF-8 bytes.",
  passwordMismatch: "Passwords do not match.",
  nameLength: "Name must be at most 100 characters.",
  invalidInput: "Please check the form and try again.",
  invalidCredentials:
    "Unable to sign in. Check your email and password, and verify your email first.",
  invalidToken: "This link is invalid or has expired. Please request a new link.",
  forbidden: "Please open this form on the MoneyTrack site and try again.",
  tooManyRequests: "Too many attempts. Please try again in 15 minutes.",
  serverError: "The service is temporarily unavailable. Please try again later.",
  networkError: "Could not connect. Check your connection and try again.",
  registrationSent:
    "If registration can proceed, a verification email will arrive shortly. Check your inbox and spam folder. Already registered? Sign in or reset your password.",
  resetSent:
    "If an eligible account exists, a reset link will arrive shortly. Check your inbox and spam folder.",
  verificationSent:
    "If verification is needed, a new link will arrive shortly. Use the latest email.",
  emailVerified: "Email verified. You can now sign in.",
  passwordReset: "Password updated. Please sign in with your new password.",
  oauthError:
    "Google sign-in could not be completed. Try again or use your email and password. If this email is already registered, use its original sign-in method.",
  backLogin: "Back to sign in",
  noAccount: "New to MoneyTrack?",
  haveAccount: "Already have an account?",
  dashboard: "Dashboard",
  dashboardHint:
    "You are signed in. Your income and expense dashboard will be built in the next step.",
  signOut: "Sign out",
  secure: "Your personal money space",
};
type Key = keyof typeof en;
const my: Record<Key, string> = {
  login: "အကောင့်ဝင်ရန်",
  register: "အကောင့်ဖွင့်ရန်",
  forgot: "စကားဝှက်မေ့နေပါသလား?",
  reset: "စကားဝှက်အသစ်သတ်မှတ်ရန်",
  verify: "အီးမေးလ်အတည်ပြုရန်",
  resend: "အတည်ပြုလင့်ခ်ပြန်ပို့ရန်",
  email: "အီးမေးလ်",
  password: "စကားဝှက်",
  confirmPassword: "စကားဝှက်ထပ်မံဖြည့်ပါ",
  name: "အမည်",
  google: "Google ဖြင့် ဆက်သွားရန်",
  welcome: "သင့်ငွေကြေးကို ရှင်းလင်းစွာ စီမံပါ။",
  intro: "နေ့စဉ်ဝင်ငွေနှင့် အသုံးစရိတ်များကို အလွယ်တကူ မှတ်တမ်းတင်ရန်။",
  loginHint: "MoneyTrack အကောင့်ထဲသို့ ပြန်လည်ဝင်ရောက်ပါ။",
  registerHint: "သင့်ကိုယ်ပိုင်ငွေစာရင်းနှင့် အမျိုးအစားများဖြင့် စတင်ပါ။",
  forgotHint: "စကားဝှက်ပြန်သတ်မှတ်လင့်ခ်ရယူရန် အီးမေးလ်ဖြည့်ပါ။",
  resetHint: "အနည်းဆုံး စာလုံး ၁၂ လုံးပါသော စကားဝှက်အသစ် သတ်မှတ်ပါ။",
  verifyHint: "ပို့ထားသောလင့်ခ်ဖြင့် သင့်အီးမေးလ်ကို အတည်ပြုပါ။",
  passwordHint: "အနည်းဆုံး စာလုံး ၁၂ လုံး၊ UTF-8 bytes ၇၂ ထက်မပိုရပါ။",
  busy: "ခဏစောင့်ပါ…",
  required: "ဤအချက်အလက်ကို ဖြည့်ပါ။",
  invalidEmail: "မှန်ကန်သောအီးမေးလ် ဖြည့်ပါ။",
  passwordLength: "အနည်းဆုံး စာလုံး ၁၂ လုံး သုံးပါ။",
  passwordBytes: "စကားဝှက်သည် UTF-8 bytes ၇၂ ထက်မပိုရပါ။",
  passwordMismatch: "စကားဝှက်နှစ်ခု မတူညီပါ။",
  nameLength: "အမည်သည် စာလုံး ၁၀၀ ထက်မပိုရပါ။",
  invalidInput: "ဖြည့်ထားသောအချက်အလက်များကို ပြန်စစ်ပါ။",
  invalidCredentials: "ဝင်ရောက်၍မရပါ။ အီးမေးလ်၊ စကားဝှက်နှင့် အီးမေးလ်အတည်ပြုပြီးကြောင်း စစ်ဆေးပါ။",
  invalidToken: "လင့်ခ်မမှန်ကန်ပါ သို့မဟုတ် သက်တမ်းကုန်နေပါသည်။ လင့်ခ်အသစ် ပြန်တောင်းပါ။",
  forbidden: "MoneyTrack ဝက်ဘ်ဆိုက်ပေါ်တွင် ဖောင်ကိုဖွင့်၍ ပြန်ကြိုးစားပါ။",
  tooManyRequests: "အကြိမ်များစွာ ကြိုးစားထားပါသည်။ ၁၅ မိနစ်ကြာမှ ပြန်ကြိုးစားပါ။",
  serverError: "ဝန်ဆောင်မှု ယာယီမရရှိနိုင်ပါ။ နောက်မှ ပြန်ကြိုးစားပါ။",
  networkError: "ချိတ်ဆက်၍မရပါ။ အင်တာနက်ကို စစ်ဆေးပြီး ပြန်ကြိုးစားပါ။",
  registrationSent:
    "အကောင့်ဖွင့်နိုင်ပါက အတည်ပြုအီးမေးလ် မကြာမီရောက်လာပါမည်။ Inbox နှင့် Spam ကို စစ်ဆေးပါ။ အကောင့်ရှိပြီးပါက ဝင်ရောက်ပါ သို့မဟုတ် စကားဝှက်ပြန်သတ်မှတ်ပါ။",
  resetSent:
    "သတ်မှတ်ချက်နှင့်ကိုက်ညီသောအကောင့်ရှိပါက လင့်ခ် မကြာမီရောက်လာပါမည်။ Inbox နှင့် Spam ကို စစ်ဆေးပါ။",
  verificationSent:
    "အတည်ပြုရန်လိုအပ်ပါက လင့်ခ်အသစ် မကြာမီရောက်လာပါမည်။ နောက်ဆုံးရအီးမေးလ်ကို သုံးပါ။",
  emailVerified: "အီးမေးလ်အတည်ပြုပြီးပါပြီ။ ယခု အကောင့်ဝင်နိုင်ပါပြီ။",
  passwordReset: "စကားဝှက်အသစ် သတ်မှတ်ပြီးပါပြီ။ စကားဝှက်အသစ်ဖြင့် ဝင်ပါ။",
  oauthError:
    "Google ဖြင့် ဝင်ရောက်ခြင်း မအောင်မြင်ပါ။ ပြန်ကြိုးစားပါ သို့မဟုတ် အီးမေးလ်နှင့် စကားဝှက်သုံးပါ။ အကောင့်ရှိပြီးပါက မူလဝင်ရောက်နည်းကို သုံးပါ။",
  backLogin: "အကောင့်ဝင်ရန် ပြန်သွားမည်",
  noAccount: "အကောင့်မရှိသေးပါသလား?",
  haveAccount: "အကောင့်ရှိပြီးပြီလား?",
  dashboard: "ငွေစာရင်းအနှစ်ချုပ်",
  dashboardHint:
    "အကောင့်ဝင်ပြီးပါပြီ။ ဝင်ငွေ၊ အသုံးစရိတ် dashboard ကို နောက်အဆင့်တွင် တည်ဆောက်ပါမည်။",
  signOut: "အကောင့်ထွက်ရန်",
  secure: "သင့်ကိုယ်ပိုင် ငွေကြေးမှတ်တမ်း",
};
const LanguageContext = createContext({
  language: "my" as "my" | "en",
  setLanguage: (_language: "my" | "en") => {},
  t: (key: string) => key,
});

export function LanguageProvider({
  children,
  initialLanguage = "my",
}: {
  children: React.ReactNode;
  initialLanguage?: "my" | "en";
}) {
  const [language, setLanguage] = useState<"my" | "en">(initialLanguage);
  useEffect(() => {
    try {
      if (localStorage.getItem("moneytrack-language") === "en") setLanguage("en");
    } catch {}
  }, []);
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);
  const change = useCallback((value: "my" | "en") => {
    setLanguage(value);
    try {
      localStorage.setItem("moneytrack-language", value);
    } catch {}
  }, []);
  const t = (key: string) =>
    (language === "my" ? my : en)[key as Key] ??
    (language === "my" ? my.invalidInput : en.invalidInput);
  return (
    <LanguageContext.Provider value={{ language, setLanguage: change, t }}>
      {children}
    </LanguageContext.Provider>
  );
}
export const useLanguage = () => useContext(LanguageContext);

export function LanguageToggle({
  persist = false,
  compact = false,
  onSelect,
}: { persist?: boolean; compact?: boolean; onSelect?: () => void } = {}) {
  const { language, setLanguage } = useLanguage();
  return (
    <div
      className={`flex items-center rounded-full text-sm ${compact ? "gap-0.5" : "border border-slate-200 p-1 dark:border-slate-700"}`}
      aria-label="Language / ဘာသာစကား"
    >
      {(["my", "en"] as const).map((value) => (
        <button
          key={value}
          type="button"
          lang={value}
          aria-pressed={language === value}
          onClick={() => {
            setLanguage(value);
            onSelect?.();
            if (persist)
              void fetch("/api/settings/preferences/display", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ language: value }),
              }).catch(() => {});
          }}
          className={`rounded-full ${compact ? "px-2" : "px-3"} py-1.5 ${language === value ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900" : "text-slate-600 dark:text-slate-300"}`}
        >
          {value === "my" ? (compact ? "MM" : "မြန်မာ") : compact ? "EN" : "English"}
        </button>
      ))}
    </div>
  );
}
