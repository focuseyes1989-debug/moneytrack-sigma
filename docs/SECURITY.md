# MoneyTrack security checklist

## Dependency remediation — 2026-11-30

The previous high/critical dependency findings have been resolved. Both the full
dependency audit and production audit report zero known vulnerabilities for the
checked-in lockfile at verification time. This is not a guarantee against future
advisories. The deployment audit gate remains enabled and runs before migrations.

| Area              | Resolution                                                                                                                |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Framework         | Next.js 16.4.6, React/React DOM 19.3.1 and matching Next build/lint tooling                                               |
| Validation        | Zod 4.6.7 and React Hook Form resolvers 7.0.10; form input/output types preserve defaults and transforms                  |
| CSV               | csv-parse 7.0.3, retaining bounded import handling and formula-safe exports                                               |
| Unused dependency | Removed next-intl; the app uses its existing bilingual dictionaries                                                       |
| Test tooling      | Vitest/coverage 5.1.2 and patched transitive tooling                                                                      |
| Prisma config     | Retain Prisma 6.19.3 and its schema/migrations; pin transitive effect 3.22.5 and deepmerge-ts 8.0.2 through npm overrides |
| Blob/config chain | Override all Zod copies to the root patched 4.6.7 version, including Vercel CLI config; keep the private Blob SDK API     |

Overrides are explicit compatibility constraints, not audit suppressions. Prisma
generation/validation, real database migrations/tests and application flows must
continue to pass before changing them. No production schema migration is required
by this package upgrade. The framework uses async request parameters/headers and
the Node-based proxy.ts convention. The build uses Webpack explicitly for the
existing Sentry and bundle-analysis configuration.

Canonical redirects now use the validated APP_URL, shared by Auth.js, Proxy and
email/CSRF helpers. AUTH_URL must match. Relative callbacks resolve against that
origin; external, credential-bearing and noncanonical localhost callbacks fall
back to the canonical dashboard. Never derive redirects from forwarded hosts or
the internal server request URL. Unit and browser regression tests cover the
127.0.0.1 logout and protected-route case.

Use npm run security:audit for the production gate and npm audit for the full
tree. Registry failures remain gate failures. Consult the upstream
[Next.js support policy](https://nextjs.org/support-policy) and
[upgrade guide](https://nextjs.org/docs/app/guides/upgrading/version-16) for future updates.

## Implemented controls to retain and verify

- [x] **Shared rate limits:** `lib/auth/rate-limit.ts` uses PostgreSQL atomic
      counters, hashed identifiers and 15-minute fixed windows across serverless
      instances. Credential sign-in allows 10 attempts/identity and 300 globally;
      custom auth endpoints allow 5/identity and 200 globally. Authenticated API
      reads using `transactionRoute` allow 1,200/user; writes allow 120/user. Sensitive
      settings writes add a 30/user limit. Export/upload/2FA routes have extra limits.
      Expired counters are cleaned by the daily recurring cron. Limits can burst at a
      window boundary; tune for real traffic. Public liveness/metadata and framework
      auth protocol routes are not covered by the general authenticated API limiter.
- [ ] **Edge abuse protection:** configure Vercel Firewall/bot protections and
      request-size limits for the deployment, especially malformed unauthenticated
      traffic, OAuth initiation, health probes and large upload attempts. Application
      counters are not a network-level DoS defense and global auth caps can themselves
      cause denial of service. Do not rate-limit on untrusted `x-forwarded-for` values.
- [x] **CSRF:** Auth.js provides its own protocol protections. Custom mutations
      require `Origin === APP_URL`, authenticated routes require a live session/MFA,
      and JSON routes reject unsupported content types. Missing origins fail closed.
      Server Actions retain Next's origin checks. No permissive cross-origin CORS is
      added. Keep `APP_URL`/`AUTH_URL` identical and secure; do not disable Auth.js CSRF.
- [x] **Authorization:** API/services scope records to the authenticated owner;
      database composite ownership constraints add defense in depth. Middleware
      redirects are convenience gates; server authorization must remain authoritative.
      Private Blob routes verify ownership before returning files.
- [x] **Input validation:** Zod schemas, finite/positive decimal amounts, bounded
      text/arrays, streamed JSON byte limits and bounded CSV imports. Trimming and
      allowlists normalize typed inputs. Free-form notes are stored as text, rendered
      with React escaping and not interpreted as HTML. Do not blindly strip Burmese
      text or HTML-like characters from legitimate notes. Add a proven HTML sanitizer
      if a future rich-text feature actually renders HTML.
- [x] **SQL injection:** Prisma query APIs and tagged `$queryRaw`/`$executeRaw`
      parameterization; no user-controlled SQL concatenation. Custom migration SQL
      is reviewed static code. Maintain owner predicates and transaction locks.
- [x] **XSS/export safety:** React text escaping, validated file signatures and
      MIME allowlists (no SVG uploads), CSV formula protection, no dynamic HTML from
      notes. Review new URL schemes and any `dangerouslySetInnerHTML` additions.
- [x] **Headers:** `next.config.mjs` disables `X-Powered-By`, adds `nosniff`,
      `DENY`, `no-referrer`, restrictive Permissions-Policy and a CSP. Production
      adds one-year HSTS without `includeSubDomains`/preload (those require a domain
      ownership decision). CSP permits only self assets, the Analytics script,
      private Blob upload connections and the configured public Sentry DSN origin.
- [ ] **CSP limitation:** Hydration/next-themes currently use
      `script-src 'unsafe-inline'`; inline styles are allowed for charts/UI. This is
      defense in depth, **not a strict nonce CSP**. `unsafe-eval` is dev-only. Review
      a per-request nonce implementation on the current framework, including static
      pages, theming, analytics and OAuth. Do not claim this
      policy prevents all inline-script injection. See [CSP documentation](https://nextjs.org/docs/app/guides/content-security-policy).
- [x] **Financial data caching:** private APIs return `no-store`; reports use
      authenticated user/version-aware server cache keys. Never set shared `s-maxage`
      on authenticated pages, reports, attachments or exports.
- [x] **Credentials and sessions:** bcrypt hashing, verification/reset hashed
      expiring one-time tokens, JWT session/device revocation checks, encrypted TOTP
      seeds and MFA gates. Email links carry bearer tokens in fragments to reduce URL
      log exposure. Destructive settings operations require fresh proof.
- [x] **Monitoring privacy:** browser/Node/Edge Sentry configs disable sensitive
      data collection and scrub error context; replay and performance tracing are off.
      Analytics is explicit opt-in with an overview-path allowlist and no URL query data.

## Operator checklist before release

- [x] Resolve high/critical production and relevant build-tool advisories; rerun
      the audit rather than accepting a historical version claim.
- [ ] Configure separate environments, least-privilege credentials, trusted proxy
      handling, HTTPS canonical URLs and verified email sender; review secure cookie
      flags in actual production responses. Use dashboard secret stores, not source.
- [ ] Protect Supabase schemas from direct Data API exposure if using Supabase.
      This app's Prisma checks do not provide browser RLS for an exposed schema.
- [ ] Keep Blob storage private and test both owner and cross-user access denial.
- [ ] Enable/test backups, restore, secret recovery and key rotation. Preserve the
      TOTP encryption key; application rollback does not reverse schema migrations.
- [ ] Verify CI, staging flows, source-map privacy, failure alerts and cron backlog.
- [ ] Configure independent uptime monitoring and a readiness synthetic check.
- [ ] Review logs/retention and restrict operator access to financial information.
      Do not log passwords, tokens, cookies, SQL parameters, notes or exported data.
- [ ] Recheck resource limits, dependency updates and provider security notices
      regularly; security preparation is not a one-time certification.

## Incident handling

For suspected credential exposure, revoke/rotate the affected provider credential,
invalidate affected sessions and review access logs without copying financial data
into tickets. For a data incident, restrict access, preserve necessary evidence,
follow applicable notification obligations and restore only through a tested plan.
Coordinate TOTP key rotation with a data migration or recovery flow; overwriting
the key alone breaks enrolled users. Report vulnerabilities privately through a
maintainer-approved channel, not a public issue containing user information.
