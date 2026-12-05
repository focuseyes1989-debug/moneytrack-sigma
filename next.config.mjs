import bundleAnalyzer from "@next/bundle-analyzer";
import { withSentryConfig } from "@sentry/nextjs/config";

const production = process.env.NODE_ENV === "production";
let sentryOrigin = "";
if (process.env.NEXT_PUBLIC_SENTRY_DSN) {
  sentryOrigin = new URL(process.env.NEXT_PUBLIC_SENTRY_DSN).origin;
}
// Hydration and next-themes need inline scripts. See docs/SECURITY.md
// for the explicit CSP tradeoff; eval is allowed only in development.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' ${production ? "" : "'unsafe-eval'"} https://va.vercel-scripts.com`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  `connect-src 'self' https://*.blob.vercel-storage.com ${sentryOrigin} ${production ? "" : "ws: wss:"}`,
  "object-src 'none'",
  "base-uri 'self'",
  "frame-ancestors 'none'",
  "form-action 'self' https://accounts.google.com",
  ...(production ? ["upgrade-insecure-requests"] : []),
].join("; ");
/** @type {import('next').NextConfig} */
const config = {
  distDir: process.env.MONEYTRACK_E2E === "1" ? ".next-e2e" : ".next",
  typescript: {
    tsconfigPath: process.env.MONEYTRACK_E2E === "1" ? "tsconfig.e2e.json" : "tsconfig.json",
  },
  poweredByHeader: false,
  images: { formats: ["image/avif", "image/webp"], dangerouslyAllowSVG: false },
  serverExternalPackages: ["@react-pdf/renderer"],
  outputFileTracingIncludes: { "/api/reports": ["./public/fonts/**/*"] },
  // Authentication requires a Node server, not output: 'export'.
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          ...(production ? [{ key: "Strict-Transport-Security", value: "max-age=31536000" }] : []),
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
    ];
  },
};
const analyzed = bundleAnalyzer({
  enabled: process.env.ANALYZE === "true",
  openAnalyzer: false,
})(config);
// Runtime collection is production-only; avoid Webpack auto-instrumentation
// disrupting development Fast Refresh on first compilation of a route.
export default production && (process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN)
  ? withSentryConfig(analyzed, {
      org: process.env.SENTRY_ORG,
      project: process.env.SENTRY_PROJECT,
      authToken: process.env.SENTRY_AUTH_TOKEN,
      silent: !process.env.CI,
      sourcemaps: {
        disable: !process.env.SENTRY_AUTH_TOKEN,
        deleteSourcemapsAfterUpload: true,
      },
      webpack: { treeshake: { removeDebugLogging: true } },
    })
  : analyzed;
