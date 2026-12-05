// Shared by Auth.js, Proxy and mail. Never derive redirects from forwarded hosts
// or Next's internal request URL (which can use localhost behind a reverse proxy).
type OriginEnvironment = { APP_URL?: string; AUTH_URL?: string; NODE_ENV?: string };
export function canonicalOrigin(env: OriginEnvironment = process.env): string {
  if (!env.APP_URL) throw new Error("APP_URL is required");
  const url = new URL(env.APP_URL);
  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.pathname !== "/" ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  )
    throw new Error("APP_URL must be a server origin without a path");
  if (env.NODE_ENV === "production" && url.protocol !== "https:")
    throw new Error("APP_URL must use HTTPS in production");
  if (env.AUTH_URL && new URL(env.AUTH_URL).href !== `${url.origin}/`)
    throw new Error("AUTH_URL and APP_URL must match");
  return url.origin;
}

export function canonicalRedirect(
  destination: string,
  env: OriginEnvironment = process.env,
): string {
  const origin = canonicalOrigin(env);
  try {
    const target = new URL(destination, origin);
    if (target.origin === origin && !target.username && !target.password) return target.href;
  } catch {
    /* Invalid callback URLs fall back to a safe local page. */
  }
  return new URL("/dashboard", origin).href;
}
