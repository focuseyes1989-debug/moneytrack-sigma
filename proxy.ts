import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import authConfig from "@/auth.config";
import { canonicalOrigin } from "@/lib/auth/origin";

const { auth } = NextAuth(authConfig);
export default auth((request) => {
  if (!request.auth?.user) {
    const url = new URL("/login", canonicalOrigin());
    url.searchParams.set("callbackUrl", request.nextUrl.pathname);
    return NextResponse.redirect(url);
  }
  if (!request.auth.user.mfaVerified)
    return NextResponse.redirect(new URL("/two-factor", canonicalOrigin()));
  return NextResponse.next();
});

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/transactions/:path*",
    "/categories/:path*",
    "/budgets/:path*",
    "/reports/:path*",
    "/debts/:path*",
    "/settings/:path*",
    "/api/protected/:path*",
  ],
};
