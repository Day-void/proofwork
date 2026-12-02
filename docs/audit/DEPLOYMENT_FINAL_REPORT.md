# ProofWork Deployment Final Report

**Audit period:** 2026-11-24–2026-12-02
**Repository:** `Day-void/proofwork`, branch `main`
**Baseline commit:** `c79582fa2c3b2407963daedcf0d930809778f0a8`
**Production URL:** `https://proofwork-steel.vercel.app`
**Release state:** No audit changes have been pushed or deployed.

## A. Executive summary

ProofWork is an implemented Next.js/Neon skills portfolio and human assessment platform, not a blank scaffold. The live site responds, and the source contains learner, employer, assessor and admin flows, versioned projects and assessments, consent-gated advisory AI, private evidence-storage code, shareable reports, and audit logging. Safe local fixes improved transaction consistency, AI output controls, storage error handling and browser headers. Local typecheck/lint/unit/build checks pass; seven live read-only smoke checks passed on a sequential rerun.

The audit cannot declare the current production service fully ready: the reviewed changes remain local, production source provenance/effective environment correctness/database recovery are unverified, migrations `0013`–`0020` are pending, four moderate dependency advisories remain, optional AI/storage/email integrations were not live-tested, and several authenticated multi-role journeys are not covered. A fresh read-only live-site run found 6 failures (including outdated deployed route/accessibility behavior) while the equivalent local run passed. No push, deploy, migration, production mutation, real email, AI call or paid service was performed.

## B. Original project state

Before remediation, the repo already contained a modular Next.js App Router application using React/TypeScript/Tailwind, Better Auth, Drizzle and Neon PostgreSQL, Zod, and optional Resend, Cloudflare R2 and OpenAI integrations. It had 13 migrations through `0012`, user access approval, learner portfolio/submission versioning, employer tasks, role challenges and rubrics, assessor calibration/review, moderation, reports/shares, admin settings and audit logs. AI was a real queued OpenAI Responses API workflow, constrained to advisory structured output and gated by learner consent/admin setting; it was not merely a mock.

Production existed at the Vercel URL and responded to HTTP checks. The exact deployed commit and Vercel project configuration could not be independently confirmed. The repo had 10 unit tests, one guarded Neon integration test, seven read-only smoke checks and two opt-in mutation E2E journeys. Existing feature/deployment docs contained stale or unsupported provider claims; those were reconciled and gaps are now explicit.

## C. Work completed

- Added `CODEBASE_AUDIT.md` recording repository, source architecture, feature baseline, live checks and safety constraints.
- Reworked feature status, implementation roadmap, architecture and security model to match inspected source and label verification gaps.
- Added this report plus security audit, database design, current API contract, testing strategy/results, deployment status and deployment runbook under `docs/audit/`.
- Added standard HTTP security response headers in `next.config.ts` and constrained Next output file tracing to the repo root. These are source changes only; production headers remain pending deployment.
- Changed evidence presign failures to return a generic 503 while logging only provider and error class, rather than returning provider exception content.
- Added an AI output-token ceiling (2,500), strict runtime output bounds, known/non-duplicate rubric criterion validation and generic persisted worker failure text. Added three AI output boundary unit tests.
- Added transactions/locking/conditional state checks around project submission version creation, one-time evidence attachment, selected user/admin changes, role/rubric/challenge publishing and activation, assessor assignment/calibration and review submission paths. This addresses partial writes and duplicate/race windows while retaining existing UI/action interfaces.
- Serialized concurrent rubric-criterion editing with rubric publication and recorded criterion draft edits in the audit log.
- Set Playwright public smoke tests to sequential one-worker execution and a 60-second test timeout to reduce avoidable load/race failures against the live target.
- Did not edit user-owned test content; `tests/e2e/workspace-access-mutation.spec.ts` remains an EOL-only Git status entry with content identical to HEAD.

## D. Security findings

- **Moderate, unresolved:** vulnerable legacy esbuild used by Drizzle Kit's `@esbuild-kit` config loader. npm's forced fix downgrades Drizzle Kit to 0.18.1, so it was not applied.
- **Moderate, unresolved pending compatible update:** minimatch / TypeScript ESLint transitive advisories. npm dry-run showed safe lockfile updates, but the actual update attempt did not complete and changed no lockfile.
- **Moderate, source fixed but deployment pending:** baseline production response lacked `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy` and `Permissions-Policy`. Source now adds them; HSTS was already present. CSP was deliberately not added without a tested nonce policy.
- **Moderate, known limitation:** upload MIME type/size are bound to the signed request, but actual bytes are not magic-byte checked or malware scanned; storage configuration was not verified.
- **Fixed in source:** AI output can no longer cite invented/duplicate criterion IDs; output token spend is bounded; worker failure text no longer stores arbitrary provider/parser messages.
- **Fixed in source:** selected multi-write workflows are transactionally consistent; upload-provider errors no longer expose raw exception text.
- No high/critical dependency advisory was reported. No secrets were exposed. Details and positive controls are in `SECURITY_AUDIT.md`.

## E. Testing results

- `npm run typecheck` — PASS, standalone (exit 0).
- `npm run lint` — PASS, no reported warnings/errors after edits.
- `npm run test:unit` — PASS, 13 passed, 0 failed, 0 skipped. Node emits non-fatal module-type performance warnings for existing direct TypeScript imports.
- `npm run test:integration` — SKIPPED, one test; no disposable Neon test URL was configured. No database was mutated.
- `npm run test:e2e` initial parallel run — 4 passed, 3 failed due live load/render/navigation timeouts, 2 mutation tests skipped.
- `npm run test:e2e` — PASS on final config, 7 read-only tests passed and 2 guarded mutation tests skipped, against the live site. Initial parallel run had 3 timeouts/render failures; sequential config rerun passed.
- `npm run build` — PASS with reserved test URL overrides `https://proofwork-build.invalid` for `NEXT_PUBLIC_APP_URL` and `BETTER_AUTH_URL`; no local env file values were displayed or changed. Earlier local build without overrides failed closed because the production build sees localhost application URLs.
- Local built-app HTTP smoke — `/` returned 200, unauthenticated upload download returned 401, and all five configured security headers were present.
- `git diff --check` — PASS.
- Dependency audit history: the initial full audit reported 11 moderate findings; the latest full audit reports 4 moderate, 0 high, and 0 critical after compatible lockfile updates. The remaining findings are in Drizzle Kit's legacy esbuild loader chain. See section D and the latest addendum.

An earlier typecheck was run concurrently with `next build` and failed because Next was regenerating `.next/types`; a standalone run passed. Do not treat that transient as a source type error.

## F. Database status

The source schema defines PostgreSQL/Neon entities for Better Auth, profiles, projects/submissions/evidence, role/rubric/challenge versions, verification requests, assessor reviews/calibration/ratings, shares, audit/config, access requests, employer tasks and AI jobs. Foreign keys, indexes and unique constraints protect key relationships and identifiers. Ordinary operations use Neon HTTP; atomic multi-write flows use a transaction-capable `DATABASE_URL_UNPOOLED` connection. Thirteen local migration files exist through `0012`.

Production reachability, branch migration ledger, DB grants/least privilege, backup/PITR and restore drill were not inspected. No migration or DB production query was run during remediation. The single integration contract test skipped without explicit isolated Neon URL. See `DATABASE_DESIGN.md`.

## G. AI status

AI is implemented as optional reviewer assistance through OpenAI Responses API, not as an autonomous assessment score. It uses a strict structured response schema, advisory-only instructions, explicit per-request learner consent, platform admin enablement, bounded worker batch/retries, and only sends text fields (no file contents or external URLs). Source now caps output at 2,500 tokens and rejects unknown or duplicate rubric IDs. The worker writes output to its job record and humans remain responsible for ratings/moderation.

OpenAI credential, billing/cost controls, live response quality, malicious-prompt resilience and production cron logs were not verified; no AI request was made. AI should remain disabled until the owner configures and tests it with synthetic consented data.

## H. Deployment status

The existing site `https://proofwork-steel.vercel.app` returned 200 for `/` and `/login`, 200 JSON for `/api/auth/get-session`, and 401 for unauthenticated `/api/uploads/download` (expected protection). The source contains a daily 03:00 UTC analysis cron. The production response included HSTS and lacked the new source headers at audit time.

At the initial audit, Vercel CLI was not authenticated. The owner completed device authentication on 2026-12-02, allowing read-only inspection of the existing project and current deployment. The latest Production deployment was Ready and about 11 days old; its source commit, production environment variable names/presence and runtime logs remain unverified. No deployment was initiated. See `DEPLOYMENT_STATUS.md` and `DEPLOYMENT_RUNBOOK.md`.

## I. Outstanding work

### Technical

- Complete compatible npm advisory remediation and retest; do not force-downgrade Drizzle Kit.
- Add authenticated, isolated E2E for learner submission, assessor review/calibration, report sharing/revocation and admin ownership boundaries.
- Consider upload byte sniffing and malware scanning before treating uploaded files as trusted content.
- Add a nonce-based CSP only after validating Next runtime/inline-style requirements.
- Run formal screen-reader, keyboard, color-contrast, responsive and Core Web Vitals reviews.

### Requires owner authorization/provider access

- Authenticate to the existing Vercel project and verify deployment commit, environment variable names/presence, build/runtime settings, cron and logs. Never send values in chat.
- Authorize a push/deployment after reviewing the diff. No audit changes are currently live.
- Confirm Neon backup/restore and production migration state; authorize any production schema work separately.

### External services / credential requirements

- Resend sender requires a domain the owner controls and verified DNS. Owner reported they do not have such a domain; email delivery remains unverified. Do not use public/free domains.
- OpenAI requires an owner-managed key and acceptance of usage costs.
- R2 requires configuration and the owner previously declined usage-based billing; do not create/enable it. Evidence links remain the practical no-storage option.

### Optional product decisions

Email verification/MFA, account management/delete, general notification center, job listings/application tracking, and broader employer hiring workflow are not implemented and should be product-scoped before building.

## J. Production readiness assessment

| Area | Status | Reason |
|---|---|---|
| Functionality | READY WITH LIMITATIONS | Core portfolio/assessment paths exist; complete authenticated role flows were not verified |
| Security | NOT READY | Moderate dependency findings remain; source header remediation is not deployed; file content safety and provider configuration unknown |
| Authentication | READY WITH LIMITATIONS | Better Auth and role/session controls implemented; email verification/MFA absent; provider reset delivery unverified |
| Authorization | READY WITH LIMITATIONS | Fresh server-side role and ownership checks exist; exhaustive cross-tenant tests missing |
| Database | NOT READY | Production migration ledger was read-only verified through `0012`; migrations `0013`–`0020` remain pending. Backup/restore posture and least-privilege grants remain unverified. |
| AI integration | BLOCKED | Credential/cost/provider behavior unverified; must remain disabled until owner setup and synthetic test |
| Testing | PARTIALLY READY | Unit, integration, local smoke, and three guarded mutation journeys passed on the isolated branch; Passport, assessment/report, and broader role/negative authorization journeys remain untested. |
| Performance | READY WITH LIMITATIONS | Build completes and daily cron bounded; no Core Web Vitals or production query metrics inspected |
| Accessibility | READY WITH LIMITATIONS | Semantics/labels/focus foundations exist; no formal WCAG audit conducted |
| Infrastructure | BLOCKED | Vercel and Neon control planes not authenticated/inspected; R2/Resend unavailable |
| Deployment | NOT READY | Audit changes unpushed/undeployed; exact live commit and release configuration unknown |
| Documentation | READY | Audit baseline and operational/security/testing docs now match the inspected source and limitations |

**Overall: NOT READY to claim a fully audited production release.** The existing deployed application is reachable; this status reflects unverified production controls and audit changes not deployed, not a claim that the site is offline.

## K. Exact handover instructions

1. Review the local diff and the audit report. No account setup is needed for code review.
2. Sign into the existing Vercel project and confirm the current `main` deployment, project root/build command, required environment variable names and daily cron. Do not share secret values.
3. Confirm Neon has a recoverable backup/PITR point, review the additive SQL and pending migration preconditions, then apply `0013`–`0020` to Production only after the preflight is satisfied. Production currently remains at migration `0012`.
4. Vercel CLI login is complete and read-only project inspection is recorded in `DEPLOYMENT_STATUS.md`. A release is still not safe: Production backup/recovery and migration state need verification, the broad unstaged diff needs review, and remaining verification/security gaps need disposition. After those gates pass, use the existing release authorization and verify per the runbook.
5. For password recovery, obtain a domain you control before setting up Resend. For uploads, do not use R2 unless you later accept its usage billing. For AI, decide whether to accept OpenAI usage costs before entering credentials.

After those provider checks and an explicitly authorized deployment, run the post-deploy smoke checks and isolated role workflows; update `DEPLOYMENT_STATUS.md` and this report with actual evidence. Until then, the code and docs are review-ready but Production has not received these changes.

## Continuation verification — 2026-12-01

This update supersedes the earlier Passport E2E failure recorded above. Neon connectivity returned and the guarded integration contract passed again (1 test, 0 failures) on the disposable `proofwork-feature-test` branch. The Passport authenticated mutation journey then passed serially: two synthetic learner accounts were used to verify skill claim persistence and ownership privacy, the first learner removed the claim, and test cleanup deleted the accounts. An overlapping Playwright invocation had caused a trace-copy `ENOENT`; the test now closes contexts with `Promise.allSettled` before performing database cleanup, and the non-overlapping rerun passed. No production database was contacted. The detailed command/result record is in [Test Results](TEST_RESULTS.md).

The earlier DNS failure and failed trace-copy attempt remain documented as historical failures, not current functional failures. This update does not resolve the broader release gates: Passport issuer-backed credentials and learner-controlled sharing, other authenticated workflows, current Production migration/backup verification, deployment, and external providers remain outstanding. No push or deployment occurred.

## Career guidance and verification continuation — 2026-12-02

The learner career-guidance foundation is now implemented locally at `/dashboard/guidance` and has passed an authenticated isolated-branch E2E for two learners with different private Passport records. Current checks also pass for TypeScript, lint, 33 unit tests, the guarded Neon contract, a 36-route-unit production build, and 15 read-only local browser tests; 8 opt-in mutation tests were skipped in that read-only run. Three automated axe scans passed for landing, login and registration, which does not constitute a complete manual accessibility audit. Exact evidence and limitations are in [Test Results](TEST_RESULTS.md).

Production remains **NOT READY**: this worktree contains a broad uncommitted change set; production migration ledger and recovery posture must be reverified before any migration; Vercel source commit and production configuration must be reconciled; email needs an owned domain; the user declined R2 usage billing; no approved AI key/cost budget is available; and four moderate `esbuild` dependency advisories remain. A built-server browser attempt failed closed because the runtime used localhost URLs rather than production URL overrides; the equivalent local development route-guard checks passed. No production database, push or deployment was used in this continuation.

## Final local verification — 2026-12-01

The current tree passes `npx tsc --noEmit --incremental false`, `npm run lint`, 27 unit tests, the guarded Neon integration contract, the serial Passport mutation E2E, and the Webpack production build (33 static-page generation units). The local read-only browser checks covered 13 landing/auth/route-guard/accessibility cases successfully; the cold-start landing axe run timed out at 60 seconds, then the same warm scan passed in 5.6 seconds. No accessibility violations were reported. `npm audit --omit=dev --audit-level=moderate` still returns four moderate esbuild advisories through Drizzle Kit; npm's proposed forced downgrade was not applied.

This is local and isolated-branch evidence only. It does not verify production schema state, recoverable backup, provider settings, the deployed commit, or production workflows. The full master brief remains incomplete: private messaging, career guidance, a normalized taxonomy, issuer-backed/portable credentials, wider authenticated workflow and negative-authorization coverage, comprehensive accessibility/performance work, and provider-backed email/storage/AI verification remain. Production release is still **NOT READY** and no push, production migration or deployment occurred.

## Additional workflow completion — employer task notifications

The employer-authored task lifecycle now creates deduplicated notifications for the learner's invitation and feedback, and for the employer's learner response and submitted work. Each notification is written transactionally with its task state, respects the recipient's opportunity-notification preference, links to the correct private role workspace, and contains no task response or feedback text. The guarded authenticated task E2E passed after asserting all four event keys/recipients and cleanup. Typecheck, lint, all 27 unit tests, and the Webpack production build passed after these changes. These event producers remain local and undisployed; notifications for assessor review and report workflows are still open.

## Continuation update — Passport and opportunity foundations

The follow-on implementation added a learner-only Passport view and editable self-declared skill claims, then an initial opportunity workflow for employer drafts/submission to content review, learner discovery/applications/withdrawals, employer application progression, and admin publication decisions. These are foundations rather than the complete universal product described in the master brief: opportunity content review is not employer identity verification; there is no opportunity ranking/matching, general notification center, private messaging, qualifications/issuer verification, or full industry taxonomy.

At the time of this earlier continuation update, migrations `0013`–`0015` had not yet been applied and the guarded workflows were unverified. That statement is superseded by the following isolated Neon verification update and the 2026-11-26 opportunity E2E results below.

These results supersede the earlier counts in sections A, B, and E for current source state. Detailed current scope is in `docs/development/FEATURE_STATUS.md`, `docs/audit/TEST_RESULTS.md`, `docs/audit/DATABASE_DESIGN.md`, and `docs/audit/API_CONTRACT.md`.

## Verification update — isolated Neon and guarded browser journeys

The Neon CLI confirmed `proofwork-feature-test` is a non-default schema-only branch and Neon reported no schema differences from Production. Production's read-only Drizzle ledger matched local migration hashes `0000`–`0012`. The schema-only branch had an empty migration ledger, so the 13 verified history markers were copied to that branch only; Drizzle then applied `0013`–`0015`. All 16 local migration hashes were subsequently confirmed in the test-branch ledger. Production received no migration. The branch contains one separately provisioned administrator account/session; E2E fixtures do not use it.

The integration test passed against the migrated branch and rolled back its synthetic data. The 11 public/signed-out E2E checks passed locally. Both guarded mutation E2Es passed on a local server using the isolated branch, creating and cleaning their synthetic records. The first full E2E attempt exposed an origin mismatch in test setup (`127.0.0.1` versus the configured `localhost` origin); no account was created on that failed attempt. The successful rerun matched origins. A final production build passed and rendered 28 routes. Authenticated Passport journey was not yet covered at the time of this earlier update.

## Verification update — opportunity marketplace and release gate (2026-11-26)

The authenticated opportunity journey now passes on local `http://localhost:3017` with Neon `proofwork-feature-test`: synthetic employer submitted a listing, synthetic admin approved it, synthetic learner applied, employer moved it through review to interview, and the learner saw the resulting status. Database integration passed (1/1 and fixtures rolled back); unit tests passed (18/18); typecheck, lint, and production build passed (28 routes); and the local E2E suite passed 14 public, guest-guard, and axe accessibility checks with 3 mutation tests intentionally skipped in that read-only run. All three guarded mutation journeys passed separately. The E2E cleanup ran in `finally`, and a separate branch query confirmed zero synthetic opportunity accounts and listings.

The latest `npm audit --omit=dev --audit-level=moderate` still reports four moderate esbuild advisories through Drizzle Kit's legacy loader. A nested version override experiment produced an invalid dependency tree and was reverted; no esbuild override remains. The current package changes add only the axe test dependency. A breaking forced downgrade was not applied.

Automated axe-core WCAG 2.2 A/AA scans now cover the landing, login, and registration pages. The scan surfaced three low-contrast numbered labels on the landing page; the foreground token was darkened and all three scanned pages now pass. No screen reader or complete authenticated dashboard accessibility audit was performed.

At the time of this 2026-12-01 update, Vercel CLI was unauthenticated (`vercel whoami` reported logged out); this was superseded by the read-only inspection dated 2026-12-02 below. No push, production migration, or deployment occurred. Production migration hashes `0000`–`0012` were previously read-only verified; backup/restore posture, production grants, and post-deploy environment/log state still need owner/provider inspection. The current production site does not include the local code or migrations `0013`–`0015`.

The master prompt's broader feature scope is not complete: portable/share-controlled verified credentials, explainable opportunity matching, messaging, general notifications/preferences, career guidance, normalized taxonomy, full assessment workflows, WCAG 2.2 AA audit, and performance measurement remain absent or partly implemented. Organization and assessor verification have since been added locally as described in the update below. This change set is still not ready to deploy as a complete production release.

## Supplemental execution update — 2026-12-01

Implemented employer organization and assessor qualification verification, admin review in the existing hamburger menu, migration `0016`, and server-side publication/assessment gates. Organization suspension or revocation also closes and audits existing published listings. Migration `0016` and the integration contract passed on the disposable `proofwork-feature-test` Neon branch. The authenticated browser journey confirmed synthetic employer submission, admin approval, and successful listing publication. The longer existing marketplace E2E timed out during a later employer-page navigation; it did not complete the downstream learner application lifecycle in this run. Synthetic fixtures were cleaned and branch readback found zero matching users, listings, or verification cases.

The final lock-order and assessor page-access edits have now been checked: typecheck and lint passed; unit tests passed 22/22; the production build passed and generated 34 app routes. A fresh integration retry on 2026-12-01 failed to connect to the guarded disposable feature-test host before starting a transaction, so it created no rows; the earlier integration pass remains historical evidence and current reconnection needs investigation. The complete assessor browser workflow remains unverified. Production remains at migrations `0000`–`0012` per the prior read-only check; `0013`–`0016` were not applied to Production. Vercel is still unauthenticated in this environment. Nothing was pushed or deployed. See [Migration Plan](MIGRATION_PLAN.md) for the Production release gate and [Test Results](TEST_RESULTS.md) for exact evidence.

## Continuation update — private notification inbox (2026-12-01)

Implemented an authenticated per-user inbox at `/dashboard/notifications` and linked it from the existing workspace hamburger. Opportunity publication/rejection, application receipt/stage changes, and professional-verification decisions now create deduplicated notification rows in the same database transaction as their source action. Read and mark-all-read operations scope updates to the authenticated user. Internal-only links and bounded copy are validated in application code and PostgreSQL checks. Migration `0017_abnormal_random.sql` is additive. At first, Neon connectivity prevented applying it; that blocker was subsequently resolved as recorded below.

## Superseding verification update — migration 0017 and inbox E2E (2026-12-01)

Migration `0017` was applied to the independently verified disposable `proofwork-feature-test` Neon branch only. The guarded integration contract passed, including notification deduplication, per-user isolation, and internal-link constraints. The authenticated notification browser journey passed: two synthetic learners were registered, one received and marked a notification read, the other saw an empty inbox, and a read-only branch check confirmed fixture cleanup (18 migration ledger rows; zero synthetic notification E2E users or rows). Current typecheck and lint also passed. Details are in [Test Results](TEST_RESULTS.md).

No Production data or schema was touched, and nothing was pushed or deployed. The public landing navbar wording/layout were not changed by the inbox implementation; its entry is inside the existing workspace menu. Production migration state remains the last observed `0000`–`0012` and needs a fresh owner-console check before release.

## Superseding implementation and verification update — 2026-12-02

Private messaging is implemented locally and migrations `0019`/`0020` are applied only to the disposable `proofwork-feature-test` branch. The feature supports relationship-scoped two-person conversations, peer opt-in, unread state, privacy-safe in-app message notices, participant blocks/reports, and moderator/admin review. Its final guarded E2E and expanded integration contract passed. The conversation page now queries the newest 200 messages; send transactions serialize the rolling rate-limit check with a sender-row lock. The public landing navbar was left unchanged.

Final local checks on this source revision passed: `npx tsc --noEmit --incremental false`, `npm run lint`, 31 unit tests, 1 guarded Neon integration test, the messaging mutation E2E, the production Webpack build (35 routes), and 14 read-only browser/accessibility cases against the built app (7 guarded mutation tests skipped in that read-only run). `npm audit --omit=dev --audit-level=moderate` still exits 1 with four moderate esbuild advisories through Drizzle Kit's legacy loader; the suggested forced fix is a breaking Drizzle Kit downgrade and was not applied. At the time of this verification Vercel reported Logged out; this was superseded on 2026-12-02 as documented below. Assessor/shared-case messaging, moderator-review UI journeys, a concurrency stress test, full authenticated accessibility review, and live optional provider integrations remain unverified.

This work remains local and undeployed. No Production migration or query was performed. Production's last observed migration ledger was `0000`–`0012`; this was not refreshed in this continuation. Neon backup/PITR/restore readiness and production privileges remain unknown. The repository also contains a large uncommitted working tree; no changes were staged, committed, pushed, or deployed. Do not release until the owner/provider checks and migration review in [Migration Plan](MIGRATION_PLAN.md) are complete.

## Superseding Vercel inspection — 2026-12-02

The owner completed Vercel device login. `vercel whoami`, `vercel ls proofwork`, `vercel project inspect proofwork --json`, and `vercel inspect https://proofwork-steel.vercel.app --json` were used for read-only inspection. The project is Next.js on Node.js 26.x in iad1. The latest listed Production deployment is Ready, about 11 days old, and aliases `proofwork-steel.vercel.app`; its deployment URL is `https://proofwork-403ldzv2q-maringisanwaday-1914s-projects.vercel.app`. The inspected deployment configuration includes the daily 03:00 UTC assessment-analysis cron. Vercel output did not include a source commit. No environment-variable values were accessed; Production variable names/presence, runtime logs, Neon backup/PITR, Production migration ledger and privileges remain unknown.

The broad working tree remains unstaged and uncommitted. No code was pushed, no Production migration/query was run, and no deployment was created. The completed authentication only cleared the provider-inspection blocker; it did not satisfy the independent database and release-review gates.

## Superseding local verification and release findings — 2026-12-02

The authenticated assessment notification journey now passes end to end on the disposable `proofwork-feature-test` branch, covering the learner request, admin assignment, assessor review submission, final learner decision, private notice copy, and cleanup. The temporary setting and fixtures were restored; post-run readback found zero synthetic assessment accounts and zero setting rows owned by the test admin. TypeScript, lint, 33 unit tests, the Neon integration contract, a 36-page-unit production build, and all 15 local smoke/accessibility cases pass. The numbered step labels pass local axe scans.

The live-target read-only smoke run was 9 passed / 6 failed. It found a contrast issue in the deployed page and five protected routes that did not redirect to login. No form submission, account creation, or Production data mutation occurred. The source now has sufficient contrast and the local route guards pass; the deployment remains older than the reviewed source, but the observed live responses still require post-release checking. Playwright now requires an explicit `PLAYWRIGHT_BASE_URL`, and the README documents that tests should target local/preview environments by default. Four moderate esbuild advisories remain through Drizzle Kit's legacy loader; the forced npm fix is breaking and was not applied.

The release is still **NOT READY**. The broad worktree is intentionally left untouched and uncommitted for review. Production migration state/recovery, source commit provenance, environment-variable presence, post-deploy checks, external provider setup, and user-reviewed release selection remain open. No push, migration, or deployment occurred.

## Latest continuation — learner submissions, 2026-12-02

The authenticated learner submission/versioning journey now passes on localhost against the disposable `proofwork-feature-test` Neon branch. Synthetic accounts exercised project creation, draft creation and save, HTTPS evidence attachment, consented submission, preservation of submitted version 1 while version 2 was edited, and cross-learner project denial. Cleanup readback found no synthetic submission accounts remaining. Playwright assertions were corrected to wait for server-action redirects before database readback; the submission product workflow did not need a behavioral workaround.

Current local checks also pass: TypeScript, lint, 33 unit tests, the guarded Neon workspace/schema integration contract, the webpack production build with reserved app/auth URL overrides, and `git diff --check`. The row-locking submission paths have not been stress-tested under concurrent requests. Details are recorded in [Test Results](TEST_RESULTS.md), [Feature Status](../development/FEATURE_STATUS.md), and the [E2E guide](../../tests/e2e/README.md).

The release remains **NOT READY**. The broad working tree remains unstaged and uncommitted. No production migration, Git push, or deployment was performed. Production recovery, deployment-source provenance, effective environment correctness/connectivity, dependency review, external provider configuration, and release-scope review remain open.

## Read-only Vercel metadata follow-up — 2026-12-02

After the owner approved Vercel device authentication for read-only project inspection, `vercel whoami`, `vercel ls proofwork`, and sanitized `vercel inspect` confirmed the `proofwork` project and current Ready Production deployment. Vercel's deployment record returns `gitSource: null` and no commit SHA/ref/message, so the deployed source cannot be matched to this checkout. A production environment listing was parsed without outputting or saving variable values; it confirmed names/targets for `AUTH_EMAIL_FROM`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `CRON_SECRET`, `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `NEON_BRANCH`, `NEXT_PUBLIC_APP_URL`, and `RESEND_API_KEY`. No `OPENAI_API_KEY` or R2 variable appeared. This does not verify values or provider connectivity. See [Deployment Status](DEPLOYMENT_STATUS.md).

This metadata check did not change provider configuration. No environment values were changed, no deployment was triggered, and the release remains blocked on Production migration/recovery state, dependency and release-scope review, and the still-missing owner/provider checks.

## 2026-12-02 continuation: report sharing and credential handling

The assessment notification E2E was extended to cover learner-only report access, public-share privacy, hashed share-token persistence, revocation, and post-revocation denial. The disposable `proofwork-feature-test` role credential was rotated using the authenticated Neon CLI after exact project/branch checks, then applied to ignored local `.env.local` without displaying it. A read-only database connection probe and the rollback-only integration contract passed. No Production credential or database was changed.

The first report-sharing E2E attempt against the pre-existing local server failed at assessor sign-in; it was not a verified app failure because that server predates credential rotation. This historical issue was superseded: the journey later passed using an isolated local server and test-branch credentials, without restarting or modifying the user's process. See [Test Results](TEST_RESULTS.md).

At the time of the earlier report-sharing attempt, the E2E and clean-install gates were still open. They were subsequently closed by the isolated 5.3-minute authenticated E2E and isolated clean install/build recorded below and in [Test Results](TEST_RESULTS.md). Production readiness remains **NOT READY** because review of the broad working tree, Production migration-ledger and recovery verification, dependency-advisory disposition, provider validation, source provenance and release coordination remain open. No push, Production migration, or deployment was done.

The full dependency audit reports 4 moderate, 0 high, and 0 critical findings; the remaining moderate esbuild findings are in Drizzle Kit's legacy development/migration loader chain. The registry's current `drizzle-kit@0.31.11` package still includes that deprecated loader, and `npm ls --omit=dev` confirms Drizzle Kit is excluded from runtime installs. TypeScript, lint, 33 unit tests, and the test-branch integration contract pass. A separate isolated copy passed `npm ci` and a production Webpack build with build-only placeholders (36/36 static page units); the user's active dependency tree and `.next` output were not touched. The read-only 12-case local smoke E2E passed on Chrome stable. The full authenticated assessment/report-sharing journey subsequently passed on an isolated local app and the guarded feature-test branch, with zero synthetic accounts/roles remaining after cleanup. Production backup/recovery, user review of the broad worktree, advisory disposition, provider validation, source provenance and release coordination remain open. No Production migration, push, or deployment was performed.

## 2026-12-02 continuation: Production migration metadata

Using authenticated Vercel CLI with `--environment production`, explicit project/scope, and an isolated working directory, read-only queries of `drizzle.__drizzle_migrations` returned 13 applied entries. Both pooled and direct Production URLs connected to the same normalized Neon host and returned the same ledger; configured `NEON_BRANCH` matched `production`. All 13 hashes and timestamps matched the checked-out migration journal/SQL; the newest is `0012_real_mother_askani`, and migrations `0013`–`0020` remain pending. A catalog-only check found all 11 tables introduced by `0013`–`0019` absent, so their new check constraints will be applied to empty tables if the schema remains unchanged. Read-only Neon metadata reports six hours of Instant Restore history (limited by 1 GB of changes), an unprotected Production branch, and no manual snapshots or automatic snapshot schedule. This is not a restore test; the owner must confirm the recovery window's current availability and sufficiency. No participant data was queried and no Production migration was run. Production remains **NOT READY**.

## Superseding continuation — taxonomy and current release posture (2026-12-02)

Migration `0021_handy_jackpot.sql` adds the initial admin-managed taxonomy and is applied only to the disposable `proofwork-feature-test` branch. Its schema contract passed in the guarded rollback-only Neon integration test. The taxonomy admin page and admin workspace-menu entry are implemented locally; the public navigation and existing learner free-text skill paths remain unchanged. The taxonomy browser journey remains unverified: its latest run could not complete synthetic admin sign-in and stayed on `/login`, so it did not reach taxonomy actions. Earlier isolated requests are insufficient evidence to call the full journey passing.

A fresh read-only Production ledger/catalog check found exactly 13 migration entries through `0012`, matching local hashes, and the 13 feature tables absent. Migrations `0013`–`0021` are pending in Production. No participant data was queried. Neon reports the Production branch unprotected with a limited six-hour/1-GB Instant Restore window and no configured manual snapshot or automatic snapshot schedule; recovery has not been tested. Production remains **NOT READY** until recovery is verified, the broad unstaged worktree is reviewed, dependency findings are dispositioned, provider configuration is validated, and release scope/source provenance are reconciled.

The feature-test `neondb_owner` credential was already rotated on 2026-12-02 and stored only in ignored local `.env.local`; no second reset was made and no credential is reproduced here. Production credentials, migrations, Git history, and deployment remain untouched. No changes were staged, committed, pushed, or deployed.
