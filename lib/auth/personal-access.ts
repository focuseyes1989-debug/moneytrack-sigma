/** Server-side allowlist for deployments using Resend's account-owner test sender. */
export function isAllowedEmail(email: string | null | undefined): boolean {
  const owner = process.env.PERSONAL_EMAIL?.trim().toLowerCase();
  return !owner || email?.trim().toLowerCase() === owner;
}

export function publicGoogleEnabled(): boolean {
  return (
    process.env.PUBLIC_GOOGLE_SIGNUP === "true" &&
    !!process.env.AUTH_GOOGLE_ID &&
    !!process.env.AUTH_GOOGLE_SECRET
  );
}

export function isAllowedGoogle(email: string | null | undefined, verified: boolean): boolean {
  return !!email && verified && (isAllowedEmail(email) || publicGoogleEnabled());
}

export function isAllowedSession(email: string | null, hasGoogleAccount: boolean): boolean {
  return isAllowedEmail(email) || (publicGoogleEnabled() && hasGoogleAccount);
}
