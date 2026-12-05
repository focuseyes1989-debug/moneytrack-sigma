# MoneyTrack

Production deployment preparation is documented in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).
The previous dependency advisories and localhost redirect issue are resolved.
See [docs/SECURITY.md](docs/SECURITY.md) for patched versions and audit details.
The Vercel build still validates settings and audits dependencies before migrations.

Next.js 16 App Router + TypeScript + Tailwind 3 + Prisma 6 + PostgreSQL.
Authentication uses **NextAuth 5.0.0-beta.32 (Auth.js)** with JWT sessions.
The v5 npm channel is still beta and is pinned. The v4 adapter was replaced by
@auth/prisma-adapter.

## Run locally

Use Node 22 LTS and npm:

```powershell
npm ci
Copy-Item .env.example .env
# Configure PostgreSQL, APP_URL, AUTH_URL, AUTH_SECRET and Resend.
npm run db:generate
npm run db:deploy
npm run dev
```

Open http://localhost:3000/login. Generate AUTH_SECRET with:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

APP_URL and AUTH_URL must match the server origin. Production requires HTTPS.
Enable AUTH_TRUST_HOST only behind a trusted proxy sanitizing Host and forwarded
headers. The app runs at the server root, not as a static /money export.

The initial migration includes prisma/constraints.sql. Apply it only to a fresh
database. If an earlier draft schema was applied elsewhere, generate and review
a data-preserving upgrade migration or establish the correct baseline. Do not
reset populated tables. No migration was applied during implementation.

## Authentication

- Register: Zod validation, bcrypt cost 12, atomic user creation plus 14 bilingual
  default categories and Main Account (MMK cash, zero balance). No demo login.
- Email verification: Resend sends a 24-hour link. Open and explicitly confirm on
  /verify-email. GET never consumes a token. /resend-verification replaces the
  link; only the latest email is valid.
- Login: credentials require verified email. Passwords require at least 12
  characters and at most 72 UTF-8 bytes to avoid bcrypt truncation. Errors use
  generic Burmese/English messages.
- Reset: /forgot-password sends a one-hour link for verified password accounts.
  /reset-password consumes the token once and increments sessionVersion,
  invalidating previously issued JWTs on subsequent server checks.
- Google (optional): configure AUTH_GOOGLE_ID and AUTH_GOOGLE_SECRET. Local callback:
  http://localhost:3000/api/auth/callback/google; register its HTTPS equivalent for
  production. Only Google-verified email addresses are allowed. New Google users
  receive the same atomic onboarding. Matching existing credentials accounts are
  not automatically linked by email; use the original login method.
- Sign out uses Auth.js CSRF-protected signOut.

Tokens use 256 random bits, with only SHA-256 hashes stored in AuthToken. Email
links carry tokens in fragments rather than query strings. The client reads and
scrubs the fragment from history, then submits it in a same-origin JSON POST.
Reloading after scrubbing requires reopening the email. Keep these pages free of
third-party scripts and analytics.

Configure RESEND_API_KEY and EMAIL_FROM using a verified sender domain. Emails
contain both Burmese and English, ordered by user preference. Delivery errors are
logged without PII and return a generic public response to avoid exposing account
existence. Retry through resend/forgot-password; there is no durable mail queue or
automatic retry. Working PostgreSQL and email delivery are required for signup.

## Source and routes

```text
auth.ts                            Node auth, credentials, Google, JWT revocation
auth.config.ts                     Edge-safe shared configuration
proxy.ts                      Protected-route redirects
app/(auth)/                        login, register, forgot-password, reset-password,
                                   verify-email, resend-verification
app/api/auth/[...nextauth]/         Auth.js handlers
app/api/auth/register/              POST signup
app/api/auth/forgot-password/       POST request reset
app/api/auth/reset-password/        POST consume reset token
app/api/auth/verify-email/          POST consume verification token
app/api/auth/resend-verification/   POST resend verification
app/dashboard/                     Protected, streaming dashboard and entry actions
app/api/protected/profile/         Protected API with server auth check
components/auth/                   Reusable forms, bilingual UI and language toggle
lib/auth/                          Validation, mail, tokens, services, throttling
prisma/schema.prisma               Full money and authentication schema
prisma/seed.ts                     Idempotent default-category seed
prisma/migrations/                 Initial PostgreSQL migration (not applied)
tests/auth-security.test.ts        Password, token and validation checks
lib/queries/dashboard.ts           Server-only Prisma dashboard queries
components/dashboard/              Separate sections, charts, skeletons, entry dialog
tests/dashboard.test.ts            Money, time-zone, trend and entry validation checks
```

Middleware matches /dashboard and /api/protected including all nested paths and
redirects unsigned requests to /login. It imports neither Prisma nor bcrypt.
The edge checks JWT cookies but cannot check database revocation. Dashboard layout
and page, plus the protected profile handler, call server auth() again to check
sessionVersion and verified email. Every future protected API/server action must
also call auth() and scope queries to session.user.id. Middleware alone is not
sufficient authorization. Login currently returns to /dashboard after success.

Custom auth POST endpoints require matching Origin and JSON, enforce an 8 KiB
body limit, and return message codes translated by the UI. Auth.js handles CSRF for
its own endpoints. Email responses do not disclose whether an account exists.
Shared database fixed-window counters limit per-email/token and global attempts
across instances, failing closed on database errors. Add trusted ingress request/IP
limits before public deployment. Periodically delete expired AuthRateLimit and
AuthToken rows.

## Money schema

FinancialAccount implements money accounts; Account remains the Auth.js identity
model. Money uses Decimal(20,2), never Float; serialize amounts as strings.
Currencies: MMK/USD/THB. Compound foreign keys enforce ownership, account currency
and category type. TransactionTag is an explicit owner-safe join. Normal transaction
queries/reports must filter deletedAt: null.

Financial history uses RESTRICT, while OAuth identities, sessions and auth tokens
cascade on user deletion. Tag links cascade on physical transaction/tag deletion.
Archive accounts/categories that have history.

FinancialAccount.balance is a cached current balance. Transaction services adjust
it atomically on create/edit/soft-delete, including account moves. Any future
restore feature must reverse deletion and adjust balances in the same transaction.
Do not sum different currencies without explicit conversion. Recurring money,
account and category fields are normalized columns; transactionTemplate JSON is
for optional metadata. A future worker must atomically insert an occurrence and
advance nextRunAt; (recurringRuleId, scheduledFor) prevents retries from duplicating
occurrences, even after soft-delete. Budgets use [startDate, endDate); services must
validate period alignment and reject overlapping periods.

Prompt (4) adds the main dashboard. Prompt (5) adds full transaction creation,
editing, soft-deletion and selection export. Account management and the recurring worker remain future features; Prompt (7) adds budget management.
Manual seed: set SEED_USER_EMAIL for an existing user and run npm run db:seed.
Signup already calls the same helper inside its user-creation transaction.

## Checks

```powershell
npm run db:validate
npm run typecheck
npm test
npm run build
```

Schema validation, Prisma Client generation, strict TypeScript, 53 authentication,
dashboard and transaction tests passed. The production build uses placeholder database URLs,
without connecting to PostgreSQL. Live registration, token consumption/replay,
password-reset revocation, mail delivery and Google callbacks still require a real
database and provider configuration.

## Dashboard (Prompt 4)

`app/dashboard/page.tsx` is a server component. It obtains the authenticated user's
currency, language and time zone, then streams separate Prisma-backed sections
through Suspense with section-specific skeletons. Chart rendering is isolated in
Recharts client components. React request caching deduplicates summary/context
reads without sharing one user's financial data with another request.

- Top bar: greeting, active-account balance in the preferred currency, quick add;
  a floating quick-add button is available on mobile.
- Four cards: month-to-date income, expense, net balance and savings rate. Net
  balance is income minus expense, distinct from total account balance. Savings
  rate is `(income - expense) / income`; no income displays a dash, not Infinity.
- Six calendar months of income/expense, including zero months. Current month
  data stops at now. Dashed expense lines and an exact-value table supplement the
  chart for accessibility. Numbers are converted only for plot coordinates;
  labels, tooltips, totals and tables retain decimal strings.
- Current-month expense donut and category amounts, recent 10 entries, and the
  top three distinct budget categories ranked by highest used fraction. Overruns
  appear first; bars cap visually at 100% but preserve the true percentage.
- Budgets use their own weekly/monthly/yearly date ranges, not just this month's
  spending. All calendar cutoffs use the user's IANA time zone. End dates are
  exclusive. Future-dated and soft-deleted transactions do not enter totals.
- All sections have empty states. Grids use one column on mobile, two on tablet
  and four desktop summary cards. Currency is taken from the user record, with
  MMK/USD/THB kept separate; there is no implicit FX conversion. Current balance
  sums active accounts only; archived-account transaction history remains in
  period reports. Dashboard language and appearance toggles work locally.

Add Income/Add Expense/Transfer open a native modal dialog. Server actions perform
fresh authorization, validate amount/date/ownership/category type, and update
entries and account balances atomically. Today uses the actual instant; historical
dates use noon in the user's time zone. Transactions may leave a negative balance.
Transfers require distinct active accounts with the same currency and create two
entries linked by transferGroupId. These entries remain visible in recent activity
but are excluded from income/expense charts, summaries, savings and budget spend.
The requestKey UUID makes create retries idempotent. Future edit/delete services
must treat paired transfers as one unit and update both balances atomically.

The new migration `20261129010000_dashboard_transfers` adds transferGroupId and
requestKey to Transaction. It has not been applied. After setting database URLs:

```powershell
npm run db:deploy
npm run db:generate
npm run dev
```

Raw PostgreSQL aggregate queries, live dashboard data and create/transfer actions
still require integration testing against a configured database. No sample money
records or fabricated chart values are inserted into the production dashboard.

The former Next.js 14 baseline emitted a JOSE Edge warning; the upgraded proxy uses Node.
Auth.js uses uncompressed JWTs; do not enable compressed JWTs in this runtime.
Starting a local production preview was blocked by the execution environment's
policy, so HTTP/browser smoke tests were not performed.

## Hosting

https://focuseyes1989-debug.github.io/money/ serves static files and cannot execute
this authentication backend. Deploy the full app on a Node-capable server with
PostgreSQL, or design a separate authenticated API before exporting a static
frontend. No deployment has been performed.

References:

- https://authjs.dev/guides/edge-compatibility
- https://authjs.dev/getting-started/adapters/prisma
- https://resend.com/docs/send-with-nodejs
- https://vercel.com/docs/vercel-blob/client-upload
- https://vercel.com/docs/vercel-blob/using-blob-sdk

## Transactions (Prompt 5)

Pages: /transactions, /transactions/new and /transactions/[id]. The shared header
links Dashboard, Transactions and Categories. Both page areas require authenticated sessions;
APIs independently authenticate and return 401 JSON without relying on middleware.

The list has desktop tables/mobile cards, inclusive local date filters, type,
category, account, currency, amount and note filters, date/amount sorting, stable
20-row pagination, per-page selection, confirmed bulk deletion and selected CSV
export. Filters also include archived accounts/categories so history stays findable.
Amount sorting across all currencies compares nominal values; choose a currency
filter for meaningful amount comparisons. Nothing performs implicit FX conversion.
CSV uses UTF-8 BOM, CRLF and escaped cells; formula-like cell content is neutralized.
The API limits bulk/export requests to 200 IDs. UI selection is for the current page.

The create/edit form uses React Hook Form and shared Zod schemas. It supports
Income/Expense/Transfer, currency-matched accounts, grouped category options with
icons, local dates, 500-character notes, up to 10 normalized tags, private image
attachments, recurring rules, Save and Save & Add Another. Images are JPEG/PNG/WebP,
up to 5 MiB. Future dates are rejected. Archived accounts/categories cannot receive
new or edited entries; select active replacements. Main Account is created at
signup; creating additional accounts is a future account-management feature.

API contract:

- GET /api/transactions accepts from, to, type, category, account, currency, min,
  max, search, sort and page. Sort: date_desc/date_asc/amount_desc/amount_asc.
  Returns rows, total, pages, page and normalized filters.
- POST /api/transactions creates an entry. Required fields: kind (INCOME, EXPENSE
  or TRANSFER), requestKey (UUID), amount (decimal string), currency, accountId,
  date (YYYY-MM-DD), and categoryId for income/expense or toAccountId for transfer.
  Optional: note, tags (names), attachmentId, recurring, frequency. Returns id/code.
- GET /api/transactions/[id] returns edit data including version and localDate.
  Either transfer leg resolves to the outgoing canonical entry plus toAccountId.
- PATCH /api/transactions/[id] accepts partial fields plus the caller's version.
  Stale/missing versions return 409; missing or foreign entries return 404.
- DELETE /api/transactions/[id] soft-deletes the entry and returns count/code.
- POST /api/transactions/bulk-delete and /api/transactions/export accept { ids: [] }.
  Export returns a downloadable CSV. Custom mutation APIs require matching Origin
  (APP_URL), JSON content and a body no larger than 16 KiB.

app/transactions/actions.ts exposes saveTransactionAction/deleteTransactionsAction
for the forms. APIs, actions and dashboard quick add all use the same money service
in lib/transactions/service.ts. Financial operations serialize on the owner's User
row inside a PostgreSQL transaction. Edits reverse old effects before applying new
ones; failures roll back all effects. Positive decimal amounts carry direction via
type. Ownership/category type/currency checks run on the server, and requestKey
makes creates idempotent. Bulk operations deduplicate IDs and group balance deltas
by account. A stale form cannot overwrite a newer edit.

Transfers retain two visible ledger entries, linked by transferGroupId. Editing or
deleting either leg affects the pair. Cross-currency transfers are rejected.
Dashboard income/expense and budget totals exclude transfers. Deleting an entry
also disables its linked recurring rule; the confirmation dialog states this.
Recurring toggles create/update/deactivate RecurringRule with a future nextRunAt
and month-end/leap-day handling. Editing a recurring entry changes its future rule.
An external scheduler/worker is still required to generate future occurrences;
this prompt does not run automatic recurring transactions in the background.

### Private attachment setup

Create/connect a PRIVATE Vercel Blob store and set BLOB_READ_WRITE_TOKEN in .env
and the server host. Do not put it in NEXT_PUBLIC variables. Uploads go directly
from the browser to Blob, so a 5 MiB image does not exceed Vercel's function body
limit. /api/attachments/upload authenticates token issuance, scopes immutable paths
to receipts/<userId>/<UUID>, restricts MIME/size and expires tokens in ten minutes.
The Blob SDK verifies provider callbacks. /api/attachments/complete checks owner,
actual object size/MIME and image magic bytes before marking it ready. Saving also
runs the same checks, so readiness does not depend on callback delivery.

/api/attachments/[id] streams private images only after a fresh owner/session
check, with no-store/nosniff headers. Transaction records store an owned attachment
ID, not an arbitrary client URL. Removing an attachment from a form unlinks it;
physical deletion is deliberately separate so edits and soft-delete retain history.
Schedule retention cleanup for abandoned uploads: delete old unreferenced Blob
objects and Attachment rows after an appropriate grace period; account for recurring
rule template references as well. No storage lifecycle job is enabled by this code.

Migration 20261129020000_transaction_management adds Attachment, attachmentId,
version and indexes/checks. It has not been applied. After configuring PostgreSQL:

```powershell
npm run db:deploy
npm run db:generate
npm run dev
```

The tests include in-memory money-service scenarios for create retry, edit/account
moves, transfer replacement/deletion, bulk deduplication, owner isolation, stale
version rejection and injected-failure rollback. They do not prove PostgreSQL
locking behavior. Live database/Blob uploads, browser forms and concurrent database
writes still need integration testing with real configuration. No live migration,
provider connection or deployment was performed.

## Categories (Prompt 6)

/settings/categories provides income/expense tabs, active/archived views, a responsive
colored icon grid, add/edit CategoryForm modal, searchable Lucide/emoji picker and
palette/custom hex color picker. Burmese/English and light/dark appearance share the
existing app shell. Defaults show a lock badge and disabled deletion; they can be
archived and restored. Internal transfer categories are hidden and immutable.

Category.position persists separate ordering by owner and type. Drag handles support
pointer/touch and keyboard (Space, arrows, Space; Escape to cancel). Earlier/later
buttons offer an additional alternative. Reorders are optimistic in the UI with
rollback/reload on failure. The server verifies the exact active category ID set,
owner, type and categoryOrderVersion, then updates all positions in one parameterized
SQL statement. New/edit/archive/restore/delete operations advance the order version
to reject stale snapshots. Category.version protects edits and archive state changes.

GET /api/categories returns owned categories, preferred-currency monthly amounts,
reference counts, suggestions and orderVersion. GET /api/categories/[id] returns
one owned non-system category. POST /api/categories accepts name, optional nameMy,
type (INCOME/EXPENSE), curated icon ID/emoji and six-digit hex color. Names are
trimmed; same-type duplicate names are checked with NFKC/case normalization,
including archived categories. Blank nameMy falls back to name. New categories are
appended; default/system flags and positions are never accepted from the client.

PATCH /api/categories/[id] supports partial editable fields plus version, or
{ isArchived: boolean, version }. DELETE /api/categories/[id] rejects defaults,
physically deletes only unused custom categories, and archives referenced ones.
References include ALL transactions (even soft-deleted), budgets and recurring rules.
Type changes are prohibited while any reference exists. Archiving pauses associated
active recurring rules; restoring does not resume them automatically. Deleting
unused categories is confirmed in a modal; archive/restore have explicit explanations.

PATCH /api/categories/reorder accepts { type, ids, orderVersion }, where ids is the
complete ordered list of active, non-system category IDs for that type. All APIs
perform fresh server authentication, owner checks, same-origin mutation checks,
body bounds and shared throttling. Settings pages are protected by middleware and
server layout checks. Category and money mutations share the per-user row lock so
reference checks cannot race transaction creation through this application.

Monthly amounts include only non-deleted, non-transfer entries from the user's
local month start through now, in their preferred currency. Expense tabs show
spending; income tabs show earnings. Archived categories retain history and totals.
Suggestions use deterministic local keyword matches over the most recent 300
non-transfer notes from the last 90 days. At least two matching entries of the same
type are required. Existing/archived names are excluded. No note text is sent to an
AI provider or returned in suggestions. Suggested categories are never auto-created:
Review & add opens a populated form for user confirmation.

Migration 20261129030000_category_management adds positions, optimistic versions,
a system flag, the ordering index and a non-negative position constraint. Existing
rows receive deterministic ordering and internal transfer categories are identified
from their ledger links. Seeded defaults receive separate income/expense positions;
transaction and dashboard pickers honor the saved order. The migration is not applied.

Apply after configuring a database:

```powershell
npm run db:deploy
npm run db:generate
npm run dev
```

Source: app/settings/categories, components/categories, lib/categories,
lib/queries/categories.ts and app/api/categories. Tests cover validation, Unicode
name duplication, curated icons/colors, keyword suggestions, owner isolation,
default/system locks, reference-based archive behavior and stale reorder rejection.
Service tests use an in-memory transaction substitute; PostgreSQL locking/SQL and
browser drag-and-drop still need live integration testing. No deployment or live
migration was performed.

Drag-and-drop reference: https://dndkit.com/legacy/presets/sortable/overview/

## Budgets (Prompt 7)

/budgets provides current/upcoming budgets, archived chains and a month-selectable
history table. Budgets apply to active expense categories with WEEKLY/MONTHLY/YEARLY
periods; categoryId = null represents an overall MONTHLY budget. Currency is always
explicit. Overall limits and category limits are evaluated independently and never
summed into a misleading grand total. The shared header links the budget page.

Helper functions in lib/budget.ts define Monday-start weeks, calendar months/years,
local-time boundaries, Decimal progress, threshold tests and rollover chains. API
and query code is in lib/budgets and lib/queries/budgets.ts; UI lives under
components/budgets. Forms use React Hook Form/Zod with Burmese/English messages.

Expense totals match user, currency, optional category and [startDate, endDate),
using the user's IANA time zone. Soft-deleted transactions, transfers and future
entries are excluded. Overall budgets include all qualifying expense categories.
Base amounts remain Decimal(20,2); calculations and accumulated rollover use Decimal
precision without converting money through JavaScript Number. Charts/bars clamp
visually while labels retain actual usage, remaining funds and overages.

Color boundaries are green below 70%, amber from 70% through 90%, and red above 90%.
The dashboard shows an alert at 80% or greater, across currencies with explicit
currency formatting. Its budget watch uses the same effective limits and colors.
Email triggers strictly above 90% and can be disabled for each budget period.

### Periods, renewal and rollover

Each Budget row is a real period record. Renewal (enabled by default) creates the
next period with the same base limit and options. previousBudgetId links adjacent
records in the same owner/category/currency/period chain. A single next-period
record per predecessor is enforced in PostgreSQL. App reads and the cron job
idempotently catch up ended periods, under the same per-user lock as money writes.
Catch-up is bounded to 48 new period records per read; the UI exposes a reload
message if more work remains. No transactions or emails are generated by page reads.
Archived categories stop automatic renewal when encountered.

Rollover is opt-in and requires renewal. Each period receives the positive unused
balance of its linked predecessor if that predecessor enabled rollover. Debt does
not carry. Base + rollover is the available limit. The chain is calculated from live
spending, so backdated edits/deletions recalculate unused funds and subsequent
limits. Future-period rollover is labeled projected until the prior period ends.
Manual adjacent same-period budgets are linked as well. Gaps and period/currency
changes do not transfer rollover.

New budgets can start within the previous two years, rounded to a period boundary,
or in the future. Existing period scope, currency and dates are immutable; current
or future periods allow amount/option edits with optimistic version checks. Closed
period definitions remain fixed, while actual spending remains responsive to ledger
corrections. Overlap checks include archived records for the same scope/currency;
restore/edit an existing record rather than duplicate it. Overall and category
budgets may overlap each other intentionally. There is a cap of 100 root chains.

Archive/restore applies to the selected period and linked later periods. History
and rollover definitions remain intact. Archiving cancels queued alerts and stops
renewal; restore resumes renewal where enabled, but cancelled period notifications
stay cancelled. Turning email alerts off also cancels queued period notifications.
In-flight provider requests cannot be recalled. History groups completed periods by
the calendar month containing their last day, showing the full period dates,
available budget, actual and remaining amounts; it does not mix weekly/yearly
limits into a fabricated monthly total.

### Budget APIs

- GET /api/budgets: returns rows (all period snapshots) and pendingRenewals.
- POST /api/budgets: amount as a positive decimal string, currency, period,
  startDate, categoryId (null for overall), rollover, repeat and emailAlerts.
  The server derives canonical start/end dates.
- GET /api/budgets/[id]: owned budget with computed progress and rollover.
- PATCH /api/budgets/[id]: partial amount/options plus version, or
  { isArchived: boolean, version }. Scope/date changes are rejected.
- DELETE /api/budgets/[id]: archives the period and linked later periods, preserving
  history. These APIs never physically delete period records.

All mutation routes authenticate, enforce same origin/JSON/body limits and shared
throttling, scope queries to the owner and revalidate budget/dashboard data. Overall
monthly uniqueness uses a partial PostgreSQL index because ordinary nullable
compound uniqueness does not protect null categoryId. Use migrations, not db push.

### Email cron setup

Set CRON_SECRET (32+ random characters), RESEND_API_KEY, EMAIL_FROM and the canonical
HTTPS APP_URL on the Node host. Recipients must have verified email addresses.
vercel.json calls GET /api/cron/budgets daily at 02:00 UTC (08:30 Asia/Rangoon), only
once deployed to a suitable Vercel production project. The route requires the
Authorization: Bearer <CRON_SECRET> header and rejects missing/incorrect secrets.
For another host, configure an external scheduler with the same authenticated GET.
This is application cron code, not a Codex automation or an already-running job.

Each run scans up to 20 verified users, persists a cursor for the next run and
checks active or recently completed (last two days) periods. It queues one durable
BudgetNotification per budget ID, with a fixed bilingual email payload and timestamp.
It sends up to 25 due notifications within a 45-second work budget. At larger user
counts, increase scheduler frequency on a supporting plan or invoke the route
repeatedly so each user's periods are checked promptly. The daily check is not an
instant notification at the moment a transaction crosses a threshold.

Database leases prevent competing cron workers from claiming the same attempt.
Stable Resend idempotency keys reduce duplicates across network/provider retries.
The provider's deduplication window is 24 hours; uncertain attempts stop after
23 hours or eight attempts and move to needsReview rather than risk resending after
that window. Failed attempts have exponential backoff. With daily cron, a failed
first attempt may require operator review the next day; use a more frequent
external scheduler if automatic short-interval retries are required. Inspect
BudgetNotification.needsReview and cron result counts through server operations;
do not blindly clear review status or change a previously attempted payload.

Migration 20261129040000_budgets extends Budget with overall scope, renewal,
rollover, archive/version and period links, and adds notification/cursor tables.
It has not been applied; no email was sent and no job was deployed. Configure the
database and mail settings, then run:

```powershell
npm run db:deploy
npm run db:generate
npm run dev
```

Tests cover boundary colors, 80%/90% alerts, local/DST dates, year/week boundaries,
rollover/overspend/backdated recomputation, large decimal values, owner/scope/version
protection, period renewal idempotency, chain archive/restore, retry review timing
and cron authentication. Service tests use an in-memory substitute. Live PostgreSQL
aggregate/locking tests, real Resend delivery, hosted cron and browser flows remain
integration checks for a configured environment.

References:

- https://vercel.com/docs/schedules/cron-jobs/manage-cron-jobs
- https://vercel.com/docs/schedules/cron-jobs/usage-and-pricing
- https://resend.com/docs/dashboard/emails/idempotency-keys

## Reports (Prompt 8)

/reports is an authenticated server page with range/currency controls, six summary
statistics, previous-period comparisons, four Recharts views, category/account
breakdowns, the top 10 transactions and CSV/PDF/Excel exports. Layout and messages
support Burmese/English, light/dark and responsive screens. Print hides app navigation
and controls and applies A4-friendly chart/table styles.

Presets: this-month, last-month, last-3-months (current plus previous two months,
through today), this-year and custom. Both displayed endpoints are inclusive local
dates; SQL uses an exclusive next-day boundary. Custom ranges end today or earlier
and span at most 1,096 calendar days. Calendar arithmetic respects the user's time
zone and DST. The comparison is the immediately preceding equal number of calendar
days, not necessarily the previous calendar month. Today is partial. Average daily
expense divides by all selected calendar days, including days without spending.
Zero previous totals produce no-baseline labels instead of Infinity; net-savings
changes divide by the absolute previous value so an improvement from negative
savings is correctly positive. The top-category comparison uses that same category
in the previous period, while biggest expense compares period maxima.

Reports are strictly single-currency. Owner, currency, date, deletedAt and
transferGroupId filters apply to every transaction aggregate. Transfers and deleted
entries are excluded. Archived account/category history stays visible. Account net
amounts are range cash flow, not live balances. Category breakdowns are expenses
only: amount, share of total expense, count and average. Top transactions include
both income and expense, sorted by amount/date/id with a ten-row limit.

lib/queries/reports.ts uses Prisma groupBy for type/category/account statistics
and parameterized PostgreSQL calendar buckets for monthly/daily/category trends
(Prisma groupBy cannot natively group timestamp instants by local calendar month).
All reads share a RepeatableRead snapshot. Missing days/months are filled with zero;
plots use numbers for coordinates only, while totals, tables and tooltips retain
exact decimal strings. Donut/stacked views show the top five expense categories
plus Other; full category tables retain every category.

The private server cache has a 60-second TTL and keys on user ID, currency, time
zone, date range, minute bucket, ledger reportVersion and categoryOrderVersion.
Authentication happens before caching; no sessions/headers are read inside the
cached closure. Every money create/edit/delete bumps reportVersion in its database
transaction, and category edits bump metadata version. Thus committed edits invalidate
financial aggregates immediately without sharing another user's cache. HTTP report
responses are no-store. Future account renames/importers should bump reportVersion
or the metadata revision when bypassing existing services. A dedicated transaction
index matches owner/currency/live/non-transfer/date filters.

### API and export utilities

GET /api/reports accepts preset, from, to, currency, language (my/en) and format
(json/csv/pdf/xlsx). It derives user ID and revisions from the session, rejects
invalid ranges/currencies/formats and limits exports to 20 attempts per 15 minutes.
JSON returns summary/comparison, categories, accounts, top transactions, monthly,
daily and categoryTrends data, range metadata and generatedAt. Exports recheck
authorization and use the current data for the same selected filters.

- lib/reports/export-tables.ts produces Unicode CSV with escaped cells, CRLF/BOM
  and spreadsheet-formula neutralization, covering all summary/table/chart data.
- lib/reports/export-xlsx.ts uses the official SheetJS 0.20.3 tarball and creates
  seven sheets: Summary, Categories, Accounts, Top 10, Monthly, Daily, Category trends.
  All monetary values remain exact text cells, preserving numbers beyond Excel's
  15-digit numeric precision. Counts remain numeric. Convert money text explicitly
  if you want to perform spreadsheet calculations. Formula-like notes stay strings.
- lib/reports/export-pdf.tsx uses @react-pdf/renderer with bundled regular/bold Noto
  Sans Myanmar TrueType fonts and their license under public/fonts. PDF includes
  summary/comparisons, four vector plot views and the required three breakdown
  tables. Local fonts avoid runtime font downloads; Next's trace config includes
  them in the report route. PDF renders are serialized per Node process and use
  fresh font-family instances to keep mutable font/shaping state isolated.

The sample export fixtures use synthetic test data only, never production fallback
values. English and Burmese PDFs were generated, rendered with Poppler and inspected
for glyphs, layout, tables and plots. Excel was written/read back to verify exact
large amounts and string-safe formula-like notes. Check commands:

```powershell
npm test
npm run test:exports
npm run typecheck
npm run build
```

There are 53 unit/service checks plus the separate PDF export check. PDF fixtures
are generated under ignored tmp/pdfs; they are QA intermediates, not user report data.
The main test runner now uses Vitest with a test-only server marker alias;
test:exports runs react-pdf separately with React's normal reconciler. See TESTING.md.

Migration 20261129050000_reports adds User.reportVersion and the reporting index.
It has not been applied. After configuring a database:

```powershell
npm run db:deploy
npm run db:generate
npm run dev
```

Live PostgreSQL query performance/isolation, browser charts, browser printing and
hosted authenticated downloads still require integration testing with a configured
server. No deployment or live database migration was performed.

References:

- https://docs.sheetjs.com/docs/getting-started/installation/nodejs/
- https://react-pdf.org/docs/v4/advanced/hyphenation
- https://github.com/notofonts/noto-fonts

## Prompt 9 — Recurring transactions and notifications

`/settings/recurring` supports income/expense templates, daily/weekly/monthly/yearly
frequency, an interval, start date, optional inclusive end date, local time and IANA
timezone. It shows the next run and supports edit, pause, resume, skip and soft delete.
Templates created through transaction entry also retain tags, owned attachments and
same-currency transfers. Edit transfer templates through the original transaction;
their pause/resume/skip/delete controls are available in recurring settings.

Scheduling lives in `lib/recurring/schedule.ts`. date-fns and UTCDate perform calendar
arithmetic independently of the server timezone, and date-fns-tz converts local wall
times to instants. January 31 clamps in February and returns to March 31. Leap-day
yearly anchors return to February 29 in leap years. Nonexistent DST times move to the
first valid minute that day; ambiguous times resolve to one stable instant. A skipped
calendar day may coincide with the following occurrence, which the unique scheduled
instant deduplicates.

New rules can start up to 366 days ago and catch up from their first occurrence.
Edits only affect future occurrences. Resume skips dates while paused; skip advances
one pending occurrence, including an overdue one. Deleting a rule preserves generated
transactions and their history. Deleting a generated transaction pauses its rule and
never causes the deleted occurrence to be recreated. An invalid/archived account,
category or attachment pauses the rule for review without posting any money.

`GET /api/cron/recurring` requires an exact `Authorization: Bearer <CRON_SECRET>`
header (at least 32 random characters). It generates at most 50 occurrences per job
and 10 per rule, leaving excess backlog pending. Generation, both transfer legs,
balance updates, tags, report cache revision, notification and schedule advancement
commit in one transaction under the same user row lock as manual money writes.
The existing unique `(recurringRuleId, scheduledFor)` key protects overlapping cron
calls and retries, including previously soft-deleted transactions. No distributed
in-memory scheduler is needed.

`vercel.json` schedules recurring processing daily at **06:00 UTC / 12:30 Yangon**,
after the default noon template time. A daily job can post a scheduled entry almost
24 hours late. Use a more frequent authenticated external scheduler or change the
cron cadence on a hosting plan that supports it if timely processing is required.
Large installations should increase job cadence and monitor pending runs; the
bounded worker and notification scan intentionally do not drain unlimited work in
a serverless request. Calling the endpoint is sufficient to process due entries;
this local implementation has not activated a scheduler.

The dashboard lists up to 50 upcoming occurrences in the next 30 elapsed days, using
each rule's timezone. Pending/overdue items remain visible in recurring settings.
Scheduled forecasts do not change balances.

The shared notification bell polls every minute while visible and offers individual
and all-read controls. It shows generated recurring entries, one 80% budget warning
per budget period, and the last completed Monday-based week/calendar-month summaries.
Summaries use the user's preferred currency, omit transfers and soft-deleted entries,
and do not combine currencies. A persistent cursor scans 20 users per cron call so
larger installations require a higher cadence. Notifications are deduplicated and
never expose email payloads through the public notification API.

`/settings/notifications` controls global email opt-in (off by default) and recurring,
budget and summary email preferences. Budget emails still require the per-budget
email switch and its existing >90% threshold. Resend, a verified sender, verified
recipient and APP_URL must be configured. Generic notification emails use an atomic
outbox, five-minute leases, stable provider idempotency keys, exponential retries and
an eight-attempt/23-hour review cutoff. Turning email off cancels pending messages;
delivery already in flight may finish. Turning it on does not replay old messages.
Budget emails use the existing budget cron; in-app budget warnings do not require
email configuration. The recurring financial worker also runs without Resend.

Migration `20261129060000_recurring_notifications` adds schedule cursors, rule soft
deletion/versioning, opt-in preferences and Notification storage. It backfills legacy
anchors/cursors without discarding their next run, and cancels pending budget emails
because global consent starts off. Configure PostgreSQL, then run `npm run db:deploy`
and `npm run db:generate` before starting the updated app.

Validation now includes 65 unit/service tests: anchor/DST/end-date handling, skip and
resume, ownership, stale actions, exact balances, retry/tombstone deduplication and
atomic rollback after a notification failure. These use an in-memory service fixture;
PostgreSQL concurrent lock behavior, hosted cron and real Resend delivery still need
integration testing. No live migration, deployment or email sending was performed.

## Prompt 10 — Settings

Open `/settings`. The shared settings navigation is vertical on desktop and scrolls
horizontally on mobile. Each section has its own component under `components/settings`;
the existing category and recurring managers remain linked in the same navigation.
Forms validate with Zod on the client and server, saves show accessible toast feedback,
and destructive actions use keyboard-accessible native confirmation dialogs.

| Section       | Page                      | Behavior                                                                                  |
| ------------- | ------------------------- | ----------------------------------------------------------------------------------------- |
| Profile       | `/settings`               | Name, private avatar upload/remove, verified email change, change/set password            |
| Preferences   | `/settings/preferences`   | MMK/USD/THB, Burmese/English, theme, date format, timezone, Sunday/Monday week start      |
| Accounts      | `/settings/accounts`      | Cash/bank/card/wallet creation and edits, default selection, deletion/archive, transfers  |
| Categories    | `/settings/categories`    | Existing category management                                                              |
| Notifications | `/settings/notifications` | Independent email and in-app switches for budgets, recurring and summaries                |
| Data          | `/settings/data`          | Full structured JSON/CSV export, CSV transaction import, permanent user deletion          |
| Security      | `/settings/security`      | Active JWT session registry, individual/other-session revocation, TOTP and recovery codes |

Date formats apply to transaction lists, dashboard transaction dates and session
dates. The transaction form includes a calendar honoring the saved week start;
native date inputs and CSV use ISO dates for interoperability. Existing weekly
budget periods and summary periods keep their Monday-based accounting boundaries.
Changing display currency does not perform foreign exchange or rewrite transactions.
The header language/theme controls also persist preferences.

Profile avatars accept JPEG/PNG/WebP up to 1 MB, validate signature bytes and are stored
in PostgreSQL. The authenticated avatar route returns private, no-store image responses
with nosniff and a restrictive CSP. Email changes retain the current verified address
until a one-hour hashed token sent to the new address is confirmed. The token travels
in a URL fragment and is consumed only by an explicit confirmation POST. Password
changes, email confirmation, password resets and 2FA changes revoke existing sessions.
Pending email changes are cancelled by password or 2FA security changes.

JWT sessions remain the Auth.js session strategy. A signed JWT references an AuthDevice
row; the server checks its owner, expiry and revoked state on every authentication
check. New sessions have a fixed 24-hour lifetime, last-seen updates are throttled to
one minute, and the security tab shows the latest 50 with an option to revoke all others.
User-agent labels are untrusted display text, not device attestation. Applying this
upgrade invalidates pre-upgrade JWTs without a device record; users sign in again.

TOTP uses speakeasy with a six-digit, 30-second code and a numeric +/-1 time-step
window. Seeds use AES-256-GCM encryption at rest; a per-user consumed-step cursor and
the owner row lock reject replay across login and sensitive actions. Enrollment expires
after 10 minutes and requires a valid code before activation. Ten 96-bit one-use recovery
codes are displayed once, stored as SHA-256 hashes and downloadable. Replacing recovery
codes invalidates the old set and signs out all sessions. Google OAuth sessions for
2FA-enabled users stop at `/two-factor`; protected server queries and APIs also enforce
the second factor, so this is not only an Edge redirect. Credentials sign-in accepts
a TOTP or recovery code directly.

Before enabling 2FA, configure a stable **TOTP_ENCRYPTION_KEY** in `.env` and your hosting
environment. Generate 32 random bytes in base64:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Keep this key backed up and separate from AUTH_SECRET. Changing it without re-encrypting
stored seeds prevents TOTP verification. Sensitive changes require the current password
and a fresh second factor when enabled. OAuth-only users instead need a session created
within the last 10 minutes, plus their second factor when enabled. Password reset does
not disable 2FA. Setup and challenge attempts have shared database rate limits.

Accounts start with an explicit opening balance (not income); balances cannot be edited
directly after creation. Currency stays fixed. A partial unique index enforces one active
default account per owner; default selection is used first in transaction/quick-entry
account lists. Deletion requires zero balance. Accounts referenced by any transaction
or rule, including JSON transfer destinations, are archived instead; affected rules pause.
Unused accounts are deleted. Transfers reuse the financial transaction writer, its
owner lock, idempotency key, exact Decimal balances and paired ledger entries.

Data exports include every owned financial record, including archived categories/accounts,
soft-deleted transactions, rule templates, tags, attachment metadata, notification history
and preferences. They intentionally omit passwords, authentication tokens, TOTP/recovery
secrets, OAuth credentials, sessions, email outbox payloads and image binary contents.
JSON preserves exact values; CSV includes flat transaction columns plus `recordType` and
JSON `data` columns for the other entities. Formula-like cells are neutralized for safe
spreadsheet viewing. Exports fail explicitly above 20,000 records rather than truncate.

CSV import adds 1–100 transactions per file, up to 1 MB. Required headers are `date,type,
amount,currency,account`; expense/income rows also need `category`, and transfers need
`toAccount`. Optional columns are `note,tags`; tags accept a JSON array or `|` separators.
Account/category names must already exist and match exactly. Dates are YYYY-MM-DD and
cannot be in the future. Transfers are limited to the same currency. A full export only
imports active primary transaction rows, skipping metadata, deleted rows and transfer
peers. This is a transaction importer, not a JSON backup restore. All validation and
financial writes run in one transaction; any failure rolls back the complete batch.
The batch UUID and file digest prevent a retry from posting twice. Choosing the same
file again as a new batch intentionally creates new entries. Attachments and recurring
schedules are not recreated by CSV import.

Permanent account deletion requires typing `DELETE` and passing recent credential/2FA
verification. Financial records and the user are removed atomically; Auth.js identities,
sessions, notifications and authentication tokens are removed through their cascades.
Owned private blob paths are queued before deletion, then the secured recurring cron
retries their removal. Cleanup processes 20 paths per invocation and retains completed
cleanup records for seven days. Ensure that cron and BLOB_READ_WRITE_TOKEN remain
configured; monitor pending BlobDeletion records if the storage provider fails.

New API routes (all private routes recheck the session and writes enforce same origin):

| Route                                        | Methods                                    |
| -------------------------------------------- | ------------------------------------------ |
| `/api/settings/profile`                      | GET, PATCH                                 |
| `/api/settings/avatar`                       | GET, POST (raw image body), DELETE         |
| `/api/settings/email`                        | POST                                       |
| `/api/settings/email/confirm`                | POST (public, token-verified)              |
| `/api/settings/password`                     | POST                                       |
| `/api/settings/preferences`                  | GET, PATCH                                 |
| `/api/settings/preferences/display`          | PATCH (header language/theme)              |
| `/api/settings/accounts`                     | GET, POST                                  |
| `/api/settings/accounts/[id]`                | PATCH, POST (`default`/`delete` + version) |
| `/api/settings/accounts/transfer`            | POST                                       |
| `/api/notifications/preferences`             | GET, PATCH (extended in-app switches)      |
| `/api/settings/data/export?format=json\|csv` | GET                                        |
| `/api/settings/data/import`                  | POST (batchId, csv)                        |
| `/api/settings/data/delete-account`          | DELETE                                     |
| `/api/settings/security`                     | GET, DELETE (one id or others)             |
| `/api/settings/two-factor`                   | POST (setup/enable/disable/regenerate)     |
| `/api/auth/two-factor`                       | POST (pending OAuth session challenge)     |

Migration `20261129070000_settings` adds the preferences, private avatar data, encrypted
TOTP enrollment, AuthDevice registry, EmailChange tokens, ImportBatch idempotency,
BlobDeletion outbox and the default-account constraint. It selects the oldest active
account as the initial default for existing users. Apply with `npm run db:deploy`, then
run `npm run db:generate` and start the app. No live migration has been applied here.

Validation: 81 unit/service tests, TypeScript checks, Prisma validation and production
build. New tests exercise encryption tampering, TOTP replay/expiry, one-use recovery
codes, enrollment/session revocation, ownership, default-account uniqueness at the
service level, nonzero deletion guards, import retries/rollback, email confirmation,
export secret exclusions and deletion cleanup queueing. Tests use in-memory Prisma
fixtures; real PostgreSQL constraint/concurrency behavior, browser layout/focus flows,
Google redirects, Resend delivery and storage cleanup need configured integration tests.
No real account was deleted, no live email was sent and no site was deployed.

Implementation references:

- https://authjs.dev/getting-started/authentication/credentials
- https://authjs.dev/reference/core
- https://github.com/speakeasyjs/speakeasy

## Prompt 11 — Design system

The reusable shadcn/ui-based component library is in `components/ui`. See
`components/ui/README.md` for APIs, examples, accessibility expectations and source
attribution. `tailwind.config.ts` and `app/globals.css` define emerald income, rose
expense and zinc neutral semantic tokens, with mobile-first 640/768/1024 breakpoints.
Inter and Noto Sans Myanmar are self-hosted through next/font/local. The root layout
provides next-themes, reduced-motion-aware Framer Motion and accessible toast/tooltip
contexts. No database migration or environment change is required for this prompt.

Start the app and open `/design-system` to review all components without signing in
or connecting PostgreSQL. It is a component reference with local example state, not
sample financial records in the dashboard. Settings forms/toasts/confirmation dialogs
and the transaction calendar now use the new foundation; existing domain-specific
screens continue to use their established layouts.

`npm test` covers financial services plus theme contrast/range helpers.
`npm run test:ui` separately exercises React DOM keyboard/focus behavior and an axe
structural/ARIA audit, using `tsconfig.ui.json` with the React automatic JSX runtime.
Color checks use the actual light/dark CSS tokens rather than JSDOM's missing layout.
Real-browser visual, zoom/reflow and screen-reader checks remain manual follow-up;
the automated checks are not a blanket WCAG certification. No deployment was performed.

## Prompt 12 — Tests and CI

See [TESTING.md](TESTING.md) for commands, database isolation, coverage scope and debugging.

- Vitest runs 107 unit/service tests; the core utility/calculation/schema coverage gate
  is 70% across statements, branches, functions and lines (97.70% core lines measured after the upgrade).
- Real PostgreSQL integration tests cover transaction/budget routes, owner constraints,
  concurrent retries, balance reversals and budget aggregation. All 8 cases passed.
- Playwright covers signup/email verification, daily entries/dashboard totals, budget
  warnings and CSV export in desktop and mobile Chromium. All 6 cases passed. A local
  in-memory Resend API simulator captures only synthetic test emails.
- ESLint (Next 16 core-web-vitals + TypeScript), Prettier and TypeScript checks pass.
- Husky is registered in the local Git repository; its pre-commit checks were exercised.
- .github/workflows/quality.yml runs the quality and PostgreSQL/E2E jobs on GitHub.
  The workflow is configured locally; no remote workflow, commit or push was performed.

Use npm run test:coverage for the database-free gate. For integration/E2E, create a
new empty disposable test database and set TEST_DATABASE_URL using .env.test.example.
The scripts refuse production-like targets and nonempty unmarked databases.
The existing 13 UI checks and PDF export check remain available.

All application migrations were applied only to the isolated test database during
this prompt. No production database or external mail provider was used.
