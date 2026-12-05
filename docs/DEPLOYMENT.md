# MoneyTrack production deployment

## Category groups and migration

`20261130060000_category_groups` adds nullable `Category.parentId`, an index and
an owner/type-scoped self foreign key. It does not rewrite existing IDs, names,
transactions or balances. Existing categories start as main categories.
The migration was rehearsed on Neon branch `br-autumn-meadow-bi9ljo1d`, cloned
from the linked production branch; before/after financial-record hashes matched.

Create a main category, then choose **Add subcategory**. An existing category can
also be moved using **Edit category > Group** without changing its transaction IDs.
The app supports two levels. Parents must be active main categories of the same
owner and income/expense type; cycles, third levels and cross-owner links are
rejected. Names retain the existing per-user/type uniqueness rule.

Group monthly totals, group budgets and group transaction filters include the
group's own entries plus immediate subcategories. Subcategory budgets remain
independent limits. Reports show separate group totals and detailed category paths;
group totals must not be added to the detail rows. CSV imports accept old category
names and the new `Group → Subcategory` labels. JSON exports retain parent IDs.
Archive or move active subcategories before archiving a group. Referenced categories
are retained as archives; account deletion detaches hierarchy links before deletion.

Phone navigation wraps in a grid, including Settings navigation, to avoid horizontal
menu scrolling in portrait. The category-group browser test checks all five main
pages at 320px/390px and verifies group entry picking and budget warnings.

## Phone installation

Open `/install` for Android Chrome and iPhone Safari Home Screen instructions.
The manifest starts the app at `/dashboard` in standalone mode; authentication
still applies. App icons include 192/512 PNGs, a maskable icon and an Apple touch
icon. `beforeinstallprompt` is used only where the browser offers it, with manual
instructions for other browsers. Installation must be confirmed on the device.

`/sw.js` has no-store headers. It pre-caches only `/offline.html`, never financial
pages, API responses or OAuth callbacks. Navigation is network-first with a neutral
connection-required fallback; there are no offline writes or background sync.
Keep this privacy boundary when changing the worker, and bump its cache version
when changing the offline explanation. Automatic activation clears only old
`moneytrack-offline-*` caches. A real connection is required for account access.

Run `node scripts/verify-pwa.mjs` after deployment for public mobile/desktop,
manifest/icon, worker, offline-cache and reconnect smoke checks. It uses fresh,
unauthenticated contexts and writes screenshots under ignored `tmp/pwa-verification`.

## Release status

The app now uses Next.js 16.4.6 and React 19.3.1. The previous dependency
release blockers are resolved in the checked-in lockfile. Keep the audit gate
enabled and complete provider/staging checks before releasing. See
[SECURITY.md](SECURITY.md) for patched versions and explicit transitive overrides.
The production project is now `focuseyes1989/moneytrack`, serving
`https://moneytrack-sigma.vercel.app`. Neon PostgreSQL and private Vercel Blob
are provisioned in Singapore, with production-only environment connections.

### Current personal deployment

The Resend test sender is `MoneyTrack <onboarding@resend.dev>`. `PERSONAL_EMAIL`
restricts registration, sign-in and email changes to the Resend account owner's
email. Verification remains required. Other registrations receive the same generic
response but create no account. This sender is for testing and only delivers to
the Resend account email. To enable public signup, first verify an owned sender
domain, update `EMAIL_FROM`, then clear `PERSONAL_EMAIL` and redeploy.

### Public Google signup without an owned mail domain

Set `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET` as production secrets and
`PUBLIC_GOOGLE_SIGNUP=true`. Keep `PERSONAL_EMAIL` set: it still restricts
password registration and Resend delivery to the test-sender account owner.
Verified Google users can register and sign in independently of that mail limit.
Existing password accounts are not automatically linked to Google accounts with
the same email; they must keep their original sign-in method.

Google Cloud project: `firm-tracer-516304-d7` (MoneyTrack). Configure a Web
application OAuth client with origin `https://moneytrack-sigma.vercel.app` and
redirect `https://moneytrack-sigma.vercel.app/api/auth/callback/google`.
Use only `openid email profile`. Set audience External, home page `/about`,
privacy policy `/privacy`, and authorized domain `moneytrack-sigma.vercel.app`.
Publish through Google Auth Platform > Audience for general availability.
Google authentication/consent must be completed by the account owner during
live verification; never fabricate a verified identity or bypass Google login.

The Auth.js OAuth lifecycle clears profile.emailVerified before adapter.createUser.
Only Google reaches this adapter, and the signIn callback first requires
Google's `email_verified === true`; createUser records the verification timestamp
and atomically creates the default categories and main account.

The Sentry build wrapper runs only when a Sentry DSN is configured. Keep monitoring
optional; do not enable generated Sentry routes on deployments without Sentry.

MoneyTrack needs a Node server, PostgreSQL and private object storage. GitHub Pages
at `focuseyes1989-debug.github.io/money` cannot execute Auth.js, Prisma, APIs or cron
jobs. Deploy to a Vercel HTTPS origin such as `https://moneytrack.example.com` or the
project's assigned `*.vercel.app` domain. The old Pages address may link to the app;
it is not the application backend. This project intentionally has no static export
or `/money` base path. Set the exact deployed origin in both URL variables.

## 1. Database: choose Neon or Supabase

Choose a Vercel function region close to the database. Use separate development,
preview and production databases, Blob stores and email credentials. Never connect
a preview build to production data. Enable provider backups/PITR where available
and verify restoration into an isolated database before the first real release.

This repository uses **Prisma 6**, including `directUrl` in `schema.prisma`.
Do not copy Prisma 7 datasource examples without performing that migration.

### Neon

1. Create a project and production branch in the intended region.
2. Copy the provider's **pooled** PostgreSQL connection string to `DATABASE_URL`.
   It normally contains `-pooler` in the hostname. Keep TLS parameters from Neon.
3. Copy the **unpooled/direct** string for the same branch to `DIRECT_URL`.
4. Start with a small Prisma pool, for example `connection_limit=3&pool_timeout=20`,
   and tune against actual provider limits and function concurrency.
5. Create a different branch/database for previews; configure its variables only
   in Vercel's Preview scope. Do not reuse production credentials.

Provider instructions: [Neon + Prisma](https://neon.com/docs/guides/prisma).

### Supabase

1. Create a project and a dedicated database role following the provider's Prisma
   guide. Use a non-exposed application schema if the Data API is enabled, or
   disable public Data API access to MoneyTrack tables. Prisma authorization is
   server-side; this app does not implement Supabase client RLS policies.
2. Use the provider's transaction pooler for `DATABASE_URL` (commonly port 6543).
   For Prisma 6 keep the provider-prescribed `pgbouncer=true` parameter, TLS and
   small connection limits.
3. Use a direct connection for `DIRECT_URL`. If the build network cannot reach the
   direct IPv6 address, use Supabase's session pooler (commonly port 5432) for
   migrations, following its current guide. Do not migrate via transaction mode.
4. URL-encode database password characters and use TLS. Never use the browser
   anon/service-role keys as a PostgreSQL password.

Provider instructions: [Supabase + Prisma](https://supabase.com/docs/guides/database/prisma).

## 2. Environment variables

Copy `.env.example` for local development. In Vercel, configure values in Project
Settings → Environment Variables with the appropriate scope, then redeploy.
Production URLs must be HTTPS origins without paths, credentials, queries or
fragments. Never commit actual `.env` files or paste secrets into issue reports.

| Key                                    | Required / scope            | Purpose                                                                                           |
| -------------------------------------- | --------------------------- | ------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`                         | Server, required            | Pooled application PostgreSQL URL                                                                 |
| `DIRECT_URL`                           | Server/build, required      | Same database's direct/session migration URL                                                      |
| `APP_URL`                              | Server/build, required      | Canonical origin for CSRF, emails, metadata and sitemap                                           |
| `AUTH_URL`                             | Server, required            | Same canonical origin as APP_URL                                                                  |
| `AUTH_SECRET`                          | Server, required            | Independent random secret, at least 32 characters                                                 |
| `AUTH_TRUST_HOST`                      | Server, trusted proxy only  | `true` on the trusted Vercel deployment; do not trust arbitrary forwarded headers on self hosting |
| `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` | Optional server pair        | Both values enable Google OAuth                                                                   |
| `RESEND_API_KEY`, `EMAIL_FROM`         | Server, required            | Verification/reset and opted-in notification email, verified sender                               |
| `BLOB_READ_WRITE_TOKEN`                | Server, required            | Token for the environment's **private** Vercel Blob store                                         |
| `CRON_SECRET`                          | Server, required            | Independent random bearer secret, at least 32 characters                                          |
| `TOTP_ENCRYPTION_KEY`                  | Server, required            | Exactly 32 random bytes encoded as base64; preserve backups                                       |
| `SENTRY_DSN`                           | Optional server             | Sentry error ingestion address                                                                    |
| `NEXT_PUBLIC_SENTRY_DSN`               | Optional browser/build      | Same project DSN; public ingestion address, not a secret                                          |
| `SENTRY_ORG`, `SENTRY_PROJECT`         | Optional build pair         | Sentry source-map destination slugs                                                               |
| `SENTRY_AUTH_TOKEN`                    | Optional secret build       | Source-map upload token; requires org/project                                                     |
| `NEXT_PUBLIC_VERCEL_ANALYTICS`         | Optional browser/build      | Set exactly `true` after enabling Vercel Web Analytics                                            |
| `ALLOW_PREVIEW_MIGRATIONS`             | Preview only, default false | Set `true` only after isolating preview infrastructure                                            |
| `ANALYZE`                              | Local build only            | `npm run analyze` sets it automatically                                                           |
| `SEED_USER_EMAIL`                      | Manual local/admin only     | Optional existing-user category seed; not run on deploy                                           |
| `VERCEL_BLOB_CALLBACK_URL`             | Local dev only              | Optional public upload callback tunnel; omit in production                                        |

Vercel supplies `VERCEL_ENV`, `VERCEL_URL` and `VERCEL_GIT_COMMIT_SHA`. The code does
not trust `VERCEL_URL` as its canonical origin. Do not set `MONEYTRACK_E2E`,
`RESEND_BASE_URL`, `TEST_DATABASE_URL` or test Auth secrets in hosted environments.
Changing a `NEXT_PUBLIC_*` value requires rebuilding.

Generate each secret separately:

```sh
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Changing `AUTH_SECRET` invalidates sessions. Losing/changing `TOTP_ENCRYPTION_KEY`
without a key rotation migration makes existing encrypted TOTP seeds unreadable.
Store recovery procedures and keys in a secret manager with restricted access.

## 3. Private Blob and email

Create a **private** Vercel Blob store and connect it to the correct environment.
The integration provides `BLOB_READ_WRITE_TOKEN`; confirm its scope. A public
bucket is not a substitute. Receipts and avatars are served through authenticated
routes; client upload tokens are authorized by the app. Existing validators allow
JPEG/PNG/WebP, enforce size limits and inspect file signatures. Test an actual
upload, owner access and cross-user denial after deployment.

The current implementation uses Vercel Blob, including with a Supabase database.
Supabase Storage is not a selectable backend in this repository.

Configure Resend with a verified sender domain and required DNS records. Use a
test domain/account for previews. Test registration verification, password reset
and opted-in notification delivery. Google OAuth, if enabled, needs the exact
redirect URI `https://YOUR_ORIGIN/api/auth/callback/google`; do not use wildcard
callbacks for arbitrary preview URLs.

References: [private Blob SDK](https://vercel.com/docs/vercel-blob/using-blob-sdk),
[Resend domains](https://resend.com/docs/dashboard/domains/introduction).

## 4. Vercel project and migrations

1. Push the reviewed repository to your Git host, import it into Vercel and select
   Next.js with the repository root as Root Directory.
2. Select Node.js **22.x** (SDK requires 22.12+; the repository also supports Node 24).
   Keep development/build dependencies installed because Prisma CLI is needed.
3. Set production variables and a stable canonical domain. Preview deployments
   require a stable preview origin and isolated infrastructure; disable automatic
   preview builds until configured, or expect them to fail closed.
4. Keep the checked-in `vercel.json` build command: `npm run build:vercel`.
5. Run the security audit and CI, take a DB backup, then deploy.

`scripts/vercel-build.mjs` validates required settings and refuses test mail
endpoints. It then runs, in order:

```sh
npm run security:audit   # High/critical production dependency findings fail here.
npx prisma generate
npx prisma migrate deploy
npx next build --webpack
```

The implementation invokes these CLIs with Node so it also works on Windows.
Each failure stops the sequence. The audit gate runs **before migrations**; it
requires npm registry access and fails closed if the audit service fails.
Never use `prisma migrate dev`, `db push`, `migrate reset` or the test DB reset
scripts against production. All committed migrations, including custom SQL
constraints, must deploy; `db push` is not equivalent. Signup creates initial
categories/account automatically; deployment does not seed users.

Migrations happen before the new build is activated. A failed build can therefore
leave an expanded schema with the previous app running. Use backward-compatible
expand/contract changes, avoid parallel deployments for schema changes, and retain
backups. Application rollback does **not** undo database migrations; use a reviewed
forward fix or tested provider restore. Never blindly edit `_prisma_migrations`.

Reference: [Prisma deployment](https://www.prisma.io/docs/orm/prisma-client/deployment/serverless/deploy-to-vercel)
(select the Prisma 6 documentation when consulting version-specific syntax).

## 5. Scheduled jobs

`vercel.json` defines UTC daily schedules:

| Route                 | UTC   | Asia/Yangon | Work                                                                                  |
| --------------------- | ----- | ----------- | ------------------------------------------------------------------------------------- |
| `/api/cron/budgets`   | 02:00 | 08:30       | Budget renewals / email alerts                                                        |
| `/api/cron/recurring` | 06:00 | 12:30       | Recurring entries, summaries, notification email, Blob cleanup, expired rate counters |

Both require `Authorization: Bearer <CRON_SECRET>` using a constant-time comparison.
Vercel injects the configured secret for cron invocations. Jobs execute only for
production deployments; do not expose secrets in query parameters or monitoring
URLs. A browser request without authorization must receive 401 (503 if unconfigured).
Do not probe authorized cron URLs casually: they perform real writes and send mail.

Daily schedules suit Hobby's once-per-day restriction; timing can vary within the
scheduled hour. Rules are timezone-aware but a daily worker cannot deliver at an
exact intraday time. Monitor backlog/lag and function timeouts. Workers use bounded
batches, persisted cursors and deduplication, but large backlogs require more
frequent scheduling on a suitable plan or a queue worker. Scheduled jobs have a
60-second execution budget. Check current [cron limits](https://vercel.com/docs/cron-jobs/usage-and-pricing)
before selecting a plan; the platform is migrating legacy cron towards Schedules.

## 6. Monitoring and privacy

### Sentry

Create a Next.js project, set DSNs, and optionally configure a build token scoped
to source-map upload. Configs cover browser, Node and Edge. Next.js 16 uses
instrumentation.ts with onRequestError plus the production Webpack wrapper.
Development/test runs do not send telemetry. Global React errors, framework
request errors and unexpected errors caught by API/cron wrappers are captured.
Expected validation/auth failures are not reported as bugs. Validate event capture
in isolated staging before relying on alerts.

HTTP bodies/headers/cookies, query parameters, user information, DB query data and
stack variables are disabled in SDK 11's `dataCollection`. `beforeSend` removes
request/user/context/breadcrumb payloads and replaces exception messages. Tracing,
session replay and financial analytics events are disabled. Stack locations remain
for diagnosis; this privacy choice sacrifices detailed error messages. Review a
synthetic staging event in Sentry and configure server-side scrubbing/retention.
Source-map upload is disabled without a token; when configured, upload failures
fail the build and uploaded maps are removed from output. Never expose its token
as a `NEXT_PUBLIC_*` variable.

Reference: [Sentry Webpack setup](https://docs.sentry.io/platforms/javascript/guides/nextjs/manual-setup/webpack-setup/).

### Vercel Analytics

Enable Web Analytics in Vercel, set `NEXT_PUBLIC_VERCEL_ANALYTICS=true`, then rebuild.
The component strips query/fragment data, allows only known overview/auth paths,
and drops record-detail, reset-token and verification paths. No custom financial
events are emitted. The React 19-compatible SDK remains pinned at 1.3.2 to preserve
the tested page-view interface and privacy filter. Review newer SDKs against that
filter before upgrading. Review privacy and
consent requirements for your actual users before enabling collection.
Reference: [Vercel Analytics](https://vercel.com/docs/analytics/quickstart).

### Uptime and job alerts

Configure an external HTTPS monitor (for example your organization's existing
provider) for `GET https://YOUR_ORIGIN/api/health` every five minutes, require 200
and JSON `status: ok`, and alert after two consecutive failures. This endpoint is
**liveness only**; it intentionally does not query the database or email provider.
Add a scheduled synthetic staging sign-in/read check and provider DB availability
alerts for end-to-end readiness. Never store real financial data in synthetic tests.

Use Vercel function/cron logs for non-2xx responses, timeouts and unusually large
backlogs; configure Sentry error alerts and provider backup/storage/quota alerts.
Daily successful HTTP responses do not guarantee an empty job backlog. External
monitors and alert destinations have to be configured in their dashboards; this
repository does not create subscriptions or claim monitoring is already active.

## 7. Performance and SEO

- `next/image` supports local AVIF/WebP optimization. Remote image origins are not
  allowlisted. Private avatar/receipt images intentionally bypass the shared image
  optimizer and remain behind authorization. Do not cache these publicly.
- Fonts are local; PDF/XLSX exports are lazy server imports. Run `npm run analyze`
  with build-time placeholder DB settings to inspect `.next/analyze/*.html` without
  contacting the database. Compare client bundles and duplicated chart/SDK modules;
  avoid moving Prisma, XLSX or PDF generation into client components.
- Authenticated routes remain dynamic and API replies use `no-store`. Reports
  retain the existing short, user/currency/date/timezone/version-scoped server
  cache; authorization executes outside it. Do not add blanket CDN caching to
  financial routes. Public `/about`, sitemap and OG metadata may be prerendered.
- `/about` is the only sitemap entry and the only indexable HTML page. Auth and
  financial pages keep `noindex`; previews disallow crawling. `robots.txt` is not
  authorization. Root `/` still redirects through dashboard/login.
- Root metadata includes canonical base, title template, Open Graph and Twitter
  image metadata; `/opengraph-image` generates a 1200×630 PNG. Verify the deployed
  origin and social preview after configuring `APP_URL`.

## 8. Release verification

```sh
npm ci
npm run db:generate
npm run db:validate
npm run quality
npm run test:exports
npm run test:integration:coverage  # Isolated TEST_DATABASE_URL only
npm run test:e2e                  # Isolated DB + local fake mail only
npm run security:audit           # Must pass before deployment
npm run build
```

The regular `build` does not migrate; only `build:vercel` does. In staging verify
email signup/reset, Google callback if enabled, secure cookies, sign-out/revocation,
TOTP, uploads, transfer balances, budget warning, exports, unauthorized API denial,
headers, OG/sitemap and liveness. Test cron execution using synthetic data only.
Confirm DB backups, alert delivery and an application rollback before admitting
real users. No successful local test run substitutes for resolving dependency
advisories or for staging checks against the chosen providers.

### Upgrade verification

See [TESTING.md](../TESTING.md) for the latest unit, integration, browser and build checks. The
full and production audit are rerun against the final lockfile; historical
findings from the Next 14 baseline are not an exception or gate bypass. No hosted
migrations, live email/Blob/Sentry delivery or remote GitHub Actions run are claimed.

On 2026-11-30, the upgraded baseline passed 107 unit/service tests, 8 real PostgreSQL
integration tests, 8 desktop/mobile browser cases, 13 UI/accessibility checks and
the English/Burmese PDF export check. Browser cases verify that sign-out and
unauthenticated redirects keep the configured 127.0.0.1 origin. Full and production
dependency audits reported zero vulnerabilities after a successful clean npm install.
