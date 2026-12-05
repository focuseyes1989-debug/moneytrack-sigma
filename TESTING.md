# MoneyTrack quality checks

Use Node 22 LTS and npm. `npm ci` installs the pinned dependency tree and prepares
Husky when a Git checkout is present. The app uses Next.js 16 with the matching eslint-config-next 16 flat config
and its supported ESLint 9 plugin peer range; TypeScript rules come from
typescript-eslint. Prettier is separate from linting to keep both checks fast and clear.

## Fast checks (no database)

```powershell
npm run lint
npm run format:check
npm run typecheck
npm test
npm run test:coverage
npm run test:ui
npm run test:exports
```

`npm run quality` combines lint, format, types, unit coverage and UI checks.
`npm run format` applies repository formatting; `npm run lint:fix` applies safe ESLint fixes.
Generated assets, caches, migrations, local test databases and reports are excluded
from formatting/linting. Prisma schema formatting remains Prisma's responsibility.

Unit/service tests now use **Vitest**. Existing in-memory rollback/ownership suites
remain and are distinct from real-database integration tests. Additional utility
examples are in `tests/unit/utils.test.ts`; money/date helpers live in
`lib/dashboard/math.ts`, while `lib/utils.ts` supplies the shared class merger.
Budget boundaries/rollover/thresholds and all Zod input schemas have their own tests.
Unit processes deliberately point DATABASE_URL at an unreachable loopback port;
an accidentally unmocked query cannot reach the application database. Only the
server-only marker is aliased for the Node test environment; production boundaries
are unchanged.

`test:ui` runs the React DOM/axe suite with normal React and `tsconfig.ui.json`.
`test:exports` separately tests React-PDF generation. They do not run under a
React server-only condition.

## Disposable PostgreSQL database

Tests require an explicit **TEST_DATABASE_URL**. They never fall back to DATABASE*URL.
Only loopback PostgreSQL URLs and names `moneytrack_test` or `moneytrack_test*<suffix>`
are accepted. A nonempty unmarked database is rejected. The preparation script
applies the checked-in migrations to an empty database, then writes a test-only
MoneyTrackTestGuard marker. Reset helpers verify that marker and the actual connected
database name before truncating application tables. Never add the marker to a real
database. Use different suffixed databases for parallel test runs.

Create a new empty database using your local PostgreSQL tools, or use Docker:

```powershell
docker run --name moneytrack-quality-db -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=moneytrack_test -p 127.0.0.1:55432:5432 -d postgres:18
Copy-Item .env.test.example .env.test
```

For that Docker example set `.env.test` to:

```dotenv
TEST_DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:55432/moneytrack_test?schema=public"
E2E_PORT="3100"
```

The template's local PostgreSQL username is only an example; replace it with the
credentials of your **disposable** database. `.env.test` / `.env.test.local` are
ignored by Git. Existing exported environment variables take precedence.

```powershell
npm run test:db:prepare
npm run test:integration
npm run test:integration:coverage
```

Each integration case resets the marked test database. The tests call the actual
`/api/transactions` and `/api/budgets` route handlers plus their item routes, using
Prisma and PostgreSQL constraints/transactions. Auth.js session lookup and Next's
request cache/revalidation are mocked at their framework boundary; ownership lookup,
JSON/CSRF checks, shared database rate limits, ledger writes, balances, soft deletion,
budget aggregation and raw SQL are real. Cases include simultaneous idempotent retries
and a PostgreSQL rejection of cross-owner foreign keys. These are not HTTP browser
tests; the browser layer below exercises real Auth.js over HTTP.

## Playwright E2E

```powershell
npx playwright install chromium
npm run test:e2e
# A single project or an interactive debugging run:
npm run test:e2e -- --project=chromium
npm run test:e2e -- --project=chromium --headed
```

The three independent flows run in desktop Chromium and mobile Chromium (Pixel 7):

1. Register through the UI, follow the verification email link, sign in, create an
   income and expense, then check dashboard income/expense/net totals.
2. Create a category budget, exceed it with an expense and assert the dashboard warning.
3. Select a transaction and validate the downloaded UTF-8/BOM CSV contents.

Playwright starts a **new** loopback Next development server on E2E_PORT (default 3100).
It never reuses a running application server and never targets an externally supplied
base URL. The database guard applies before startup. `.next-e2e` and `tsconfig.e2e.json`
keep test compilation separate from the normal production build. The development
server avoids weakening the production HTTPS requirement for localhost testing;
CI checks the production build in a separate job.

A separate local email simulator listens on E2E_PORT + 1. The existing Resend SDK's
RESEND_BASE_URL points to that simulator, with a test-only key. Only synthetic
`e2e-...@example.test` recipients are accepted; messages remain in memory and are never
forwarded. The test follows the actual generated verification link, so signup token
creation, consumption and verified-login enforcement are exercised without a test
authentication bypass or provider credentials. Google OAuth, blob uploads and scheduled
delivery are disabled in this test process. No production mailer code is replaced.

Keep both ports available. Tests use one worker because they share the disposable
database. Requests and assertions use fresh per-test accounts; retries do not depend
on records from another test. Traces, videos and screenshots are retained on failure,
with the HTML report in playwright-report and downloads/results in test-results.
Run integration and E2E commands serially against a shared test URL.

## Coverage contract

Both coverage configurations fail below **70% for statements, branches, functions
and lines**. No uncovered lines are hidden with coverage-ignore comments.

- `coverage/unit`: complete pure/domain files listed in vitest.config.ts: utilities,
  dashboard money/date calculations, budgets, recurrence scheduling, transaction
  math/CSV helpers and every Zod validation module. Unimported files in this list are
  still included. The existing service fixtures also run, but this percentage does
  not claim coverage of every provider, UI component or server adapter.
- `coverage/integration`: the two requested collection route files, both HTTP methods,
  covered while exercising their real Prisma service/query stack. The item-route tests
  add behavioral coverage but are not part of this collection-route percentage.

Reports include text, JSON summary, LCOV and HTML. These are explicit scoped gates,
not a whole-application 70% claim. UI/E2E results and provider/manual checks remain
separate quality evidence.

## Pre-commit and CI

`.husky/pre-commit` runs lint, formatting and coverage-enforced Vitest tests. It does
not require PostgreSQL or start a browser. `npm run prepare` registers the hooks after
cloning/initializing Git. CI sets HUSKY=0 and runs the checks itself.
The hook launches the installed CLIs through scripts/pre-commit.mjs with the current
Node executable, so it also works in Git shells without a separate npm shell launcher.

`.github/workflows/quality.yml` runs on pull requests and pushes to main/master:

- **quality**: npm ci, Prisma generation/validation, ESLint, Prettier, TypeScript,
  unit coverage, UI checks, PDF export smoke tests and a production build.
- **postgres-and-e2e**: an isolated PostgreSQL 18 service, migrations, integration
  coverage and all Chromium desktop/mobile E2E flows.

The workflow has read-only repository permissions, cancels superseded runs, bounds
job time and retains diagnostic artifacts for seven days. It needs no production
secrets. Workflow execution on GitHub still requires pushing the repository; creating
the YAML locally does not run a remote CI job.

## Verified locally

- 107 Vitest unit/service tests; gated core line coverage **97.70%**, statements
  **97.48%**, branches **91.41%**, functions **98.52%** (Vitest 5's AST-based counters).
- 8 integration tests against an isolated PostgreSQL 18 instance; all eight migrations
  applied successfully, collection-route coverage **100%** across all four metrics.
- 8 Playwright E2E cases (four workflows in both desktop and mobile Chromium),
  including local email verification, CSV download, canonical-origin logout and
  unauthenticated protected-route redirects.
- 13 DOM interaction/axe checks and the English/Burmese PDF export smoke check.
- ESLint with zero warnings, Prettier, TypeScript, the registered Git pre-commit hook
  and the production build passed. Real application/production databases were not changed.

These results are from the local environment; the GitHub-hosted workflow has not been run.
The 2026-11-30 upgrade also passed a clean npm install and both full/production
audits with zero known vulnerabilities. No test uses a production database.

References:

- https://vitest.dev/guide/coverage
- https://playwright.dev/docs/ci
- https://nextjs.org/docs/app/api-reference/config/eslint
- https://typicode.github.io/husky/get-started.html
