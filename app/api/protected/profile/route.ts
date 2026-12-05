import { auth } from "@/auth";
import { NextResponse } from "next/server";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export async function GET() {
  // Recheck on the server: middleware alone cannot enforce password-reset revocation.
  const session = await auth();
  if (!session?.user) return NextResponse.json({ code: "unauthorized" }, { status: 401 });
  if (!session.user.mfaVerified)
    return NextResponse.json({ code: "twoFactorRequired" }, { status: 403 });
  return NextResponse.json({ user: session.user }, { headers: { "Cache-Control": "no-store" } });
}
