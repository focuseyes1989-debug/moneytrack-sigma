import * as Sentry from "@sentry/nextjs";
import { scrubError, privateDataCollection } from "@/lib/monitoring";

Sentry.init({
  dsn: process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN,
  enabled:
    process.env.NODE_ENV === "production" &&
    Boolean(process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN),
  dataCollection: privateDataCollection,
  tracesSampleRate: 0,
  maxBreadcrumbs: 0,
  beforeSend: scrubError,
});
