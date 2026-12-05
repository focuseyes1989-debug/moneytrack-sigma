import "server-only";
import { Resend } from "resend";
import type { Language } from "@prisma/client";
import { canonicalOrigin } from "./origin";

export const appOrigin = canonicalOrigin;

export async function sendAuthMail(
  to: string,
  token: string,
  purpose: "VERIFY_EMAIL" | "RESET_PASSWORD",
  language: Language,
) {
  if (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM)
    throw new Error("Mail is not configured");
  const verify = purpose === "VERIFY_EMAIL";
  const url = new URL(verify ? "/verify-email" : "/reset-password", appOrigin());
  // A fragment keeps the bearer token out of HTTP URL logs and Referer headers.
  url.hash = new URLSearchParams({ token }).toString();
  const subject = verify
    ? "MoneyTrack — Verify your email / အီးမေးလ်အတည်ပြုပါ"
    : "MoneyTrack — Reset your password / စကားဝှက်အသစ်သတ်မှတ်ပါ";
  const english = `${verify ? "Verify your email" : "Reset your password"} using this link. It expires in ${verify ? "24 hours" : "1 hour"}. If you did not request this, ignore this email.`;
  const burmese = `${verify ? "အီးမေးလ်အတည်ပြုရန်" : "စကားဝှက်အသစ်သတ်မှတ်ရန်"} အောက်ပါလင့်ခ်ကို ဖွင့်ပါ။ လင့်ခ်သည် ${verify ? "၂၄ နာရီ" : "၁ နာရီ"} အတွင်း သက်တမ်းကုန်ပါမည်။ သင်မတောင်းဆိုခဲ့ပါက လျစ်လျူရှုနိုင်ပါသည်။`;
  const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
    from: process.env.EMAIL_FROM,
    to,
    subject,
    text: `${language === "my" ? `${burmese}\n\n${english}` : `${english}\n\n${burmese}`}\n\n${url.toString()}`,
  });
  if (error) throw new Error("Email delivery failed");
}
