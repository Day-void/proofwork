# Test Results

_Verification updated 2026-12-02. Working tree includes local remediation not deployed._

## Latest continuation

- Taxonomy schema migration `0021_handy_jackpot.sql` was applied only to the disposable `proofwork-feature-test` branch. The guarded Neon integration contract passed (1 test, rollback-only synthetic fixtures), including taxonomy hierarchy rows, occupation-skill link readback, duplicate mapping rejection, and invalid-kind rejection. Production was not migrated.
- Taxonomy unit coverage passes for whitespace normalization, slug generation, and allowed parent kinds. The new authenticated admin browser journey is **not verified**: the last local attempt registered its synthetic account but remained on `/login` after sign-in, so it did not reach the taxonomy actions. Its cleanup ran in `finally`. Earlier attempts confirmed the admin page rendered and one term-create action persisted, but route refresh/navigation was unreliable on the existing local dev server.
- Latest complete unit run: 36 passed, 0 failed. Latest TypeScript and lint runs exited 0. Optimized build with process-only app URL overrides compiled and generated 37 static page units, including `/admin/taxonomy`.
- Neon MCP read-only checks confirmed the `production` branch still has 13 migration records through `0012`; the 13 feature tables targeted by migrations `0013`–`0021` are absent. No Production migration, participant-data read, push, or deployment occurred.

| Check | Result | Exact evidence / limitation |
|---|---|---|
| `npm run typecheck` | PASS | Standalone run exited 0 after Passport and opportunity routes/actions were in the working tree. |
| `npm run lint` | PASS | ESLint over `src/` exited 0 after Passport and opportunity changes. |
| `npm run test:unit` | PASS | Latest run: 36 tests passed, 0 failed, 0 skipped, including AI-output validation, notifications, messaging, opportunities, Passport, professional-verification, and taxonomy helpers. |
| `npm run test:integration` | PASS; TEMPORARY CONNECTION FAILURE RESOLVED | The guarded suite passed on `proofwork-feature-test`; synthetic fixtures were rolled back. A retry earlier on 2026-12-01 failed before `BEGIN` during a temporary connection issue; after connectivity returned and migration `0017` was applied to the same test branch, the expanded suite passed. |
| Initial `npm run test:e2e` | MIXED | 4 passed, 3 failed due live deployment load/render timing, 2 mutation tests skipped. No production mutations. |
| Local Playwright E2E suite | PASS | 14 read-only public, signed-out guard, and axe accessibility checks passed against `http://localhost:3017`; 3 guarded mutation tests were intentionally skipped in this read-only run. The three guarded journeys passed separately on the disposable branch. |
| Automated accessibility scan | PASS | Added `@axe-core/playwright`; axe WCAG 2.2 A/AA checks passed on landing, login, and registration. The first landing scan found low contrast (2.52:1) on three small step numbers; changing `text-surface-400` to `text-surface-500` fixed all three. Authenticated dashboard accessibility and manual keyboard/screen-reader review remain open. |
| Guarded mutation E2Es | PASS | Employer signup request, employer task invite/response/feedback, and employer/admin/learner opportunity lifecycle passed against the disposable Neon branch. An initial attempt used `127.0.0.1` while Better Auth trusted `localhost`, was rejected as an invalid origin, and created no account. Opportunity status assertion was scoped to its application row after duplicate visible labels caused a strict-locator failure. All fixtures were cleaned; a read-back query confirmed 0 synthetic opportunity users and 0 synthetic listings. |
| Authenticated opportunity marketplace E2E | PASS | On `http://localhost:3017` with `proofwork-feature-test`: synthetic employer created and submitted a listing; synthetic admin approved content; synthetic learner applied; employer progressed the application through review to interview; learner saw the final status. The test confirmed the persisted state on the isolated branch and cleaned its synthetic accounts/listing. A first rerun exposed only an ambiguous Playwright locator because the learner page intentionally renders the status in both the application list and listing card; the assertion is now scoped to the application row. |
| Production build | PASS | Process-only `NEXT_PUBLIC_APP_URL` and `BETTER_AUTH_URL` overrides allowed the optimized build to complete; Next compiled and generated 37 static page units, including `/admin/taxonomy`. `.env.local` was not changed by the build command. |
| Local built-app HTTP smoke | PASS | `/` returned 200; unauthenticated `/api/uploads/download` returned 401; all five configured security headers appeared on the root response. No production endpoint was mutated. |
| `npm audit` | FINDINGS | Latest full audit: 4 moderate, 0 high, 0 critical. See `SECURITY_AUDIT.md`. |
| `npm audit --omit=dev --audit-level=moderate` | FINDINGS | npm still reports 4 moderate `esbuild` advisories through Drizzle Kit's legacy loader, although `npm ls drizzle-kit --omit=dev --depth=0` confirms it is absent from the installed runtime dependency tree. The issue is scoped to development/migration tooling; no override is retained. |
| Dependency override experiment | REVERTED | A targeted nested esbuild override made `npm ls` report the installed `0.18.20` as invalid against the requested `0.25.12`; the override was removed and the standard tree restored. Current dependency-file changes are limited to the accessibility test package. |
| `git diff --check` | PASS | Run after documentation and accessibility changes; only Git line-ending notices were printed. |

The first parallel Playwright run was transiently flaky against the live host (4 passed, 3 timing/render failures, 2 guarded tests skipped). After changing the config to sequential one-worker execution and a 60-second timeout, the plain `npm run test:e2e` passed all 7 read-only journeys twice. This indicates the initial failures were load/timing sensitivity, not a reproducible application failure.

No production account or data was used. The schema-only test branch contains one separately provisioned administrator account/session; E2E suites created synthetic accounts and removed them, with the opportunity fixture cleanup independently verified, and the integration test rolled back its synthetic fixtures. No real email, AI request, R2 object, Production migration, deployment, or Production data mutation occurred. Authenticated opportunity UI flow is now tested; authenticated Passport claims, assessment review/report sharing, storage provider behavior, and broader admin role-management journeys remain untested.

## Latest notification verification — 2026-12-01

This update supersedes the earlier notification paragraph below that said migration `0017` and the inbox E2E were still pending.

| Check | Result | Evidence / limitation |
|---|---|---|
| `npm run db:migrate` | PASS | Applied additive migrations to the independently host-checked `proofwork-feature-test` branch only. Production was not contacted for migration. |
| `npm run test:integration` | PASS | 1 test passed after migration `0017`; verification, opportunity/application constraints, notification dedupe and user isolation, and rejection of external links ran in a rollback transaction. |
| `notifications-mutation.spec.ts` | PASS | Local authenticated journey created two synthetic learners, verified inbox privacy and internal notification destination, marked one item read and confirmed persistence, then confirmed the other learner had no notifications. Local origin and dedicated test branch guards were enabled. |
| Fixture cleanup readback | PASS | Read-only branch query found 18 migration ledger rows and zero notification E2E users or notification rows. |
| `npm run typecheck` / `npm run lint` | PASS | Both exited 0 after the notification E2E was added. |

Production remains on the last observed migrations `0000`–`0012`; this is not a fresh production read. No Production migration, push, or deployment occurred. The public landing navbar was not changed by this inbox work; the notification route is linked inside the existing workspace menu.

## Supplemental verification workflow run — 2026-12-01

| Check | Result | Evidence / limitation |
|---|---|---|
| `npm run db:generate` | PASS | Generated additive migration `0016_absent_lenny_balinger.sql` for the verification table, foreign keys, checks, and indexes. |
| `npm run db:migrate` | PASS | Applied to the verified disposable Neon feature-test branch only. An initial network-restricted attempt failed; after session network access was granted, migration completed. |
| `npm run test:integration` | PASS | 1 test passed, 0 failed/skipped. It covered organization/assessor case lifecycle, active-case uniqueness, rejection history/resubmission, and status checks in a rollback transaction. The test refuses hosts outside the dedicated feature-test branch. |
| `npm run typecheck` | PASS at intermediate revision | Exit 0 after the initial routes/actions. Rerun after final lock-order and assessor access edits remains required. |
| `npm run lint` | PASS at intermediate revision | ESLint completed without warnings after removing one unused import. Rerun after final edits remains required. |
| `npm run test:unit` | PASS at intermediate revision | 22 passed, 0 failed. Rerun after final edits remains required. |
| Opportunity marketplace mutation E2E | PARTIAL | Synthetic employer submitted organization evidence, admin approved it, database status was asserted `approved`, admin UI showed verified status, and listing publication succeeded. The longer flow timed out on a later employer-page navigation in the existing local dev server; do not count the full marketplace journey as passed in this run. |
| Synthetic fixture cleanup | PASS | Readback found zero matching synthetic users, listings, or verification cases. The generated browser trace folder was removed because it contained synthetic session-cookie data. |
| Production migration/deployment | NOT RUN | No Production connection was used; no deployment was attempted. |

The last supplemental-run note above is superseded for typecheck, lint, unit, and build by the current checkout verification below. The assessor qualification browser journey has not yet been verified end to end.

## Current checkout verification — 2026-12-01

| Check | Result | Evidence / limitation |
|---|---|---|
| `npm run typecheck` | PASS | Standalone command exited 0 against the current working tree. |
| `npm run lint` | PASS | ESLint over `src/` exited 0 against the current working tree. |
| `npm run test:unit` | PASS | 22 passed, 0 failed, 0 skipped. Node emitted non-fatal module-type performance warnings for direct TypeScript imports. |
| `npm run test:integration` | PASS | 1 test passed after migration `0017` was applied to the guarded feature-test branch. Assertions cover verification lifecycle, opportunity/application constraints, notification deduplication, per-user inbox isolation, and rejection of external links. All fixtures rolled back. |
| `npm run build` with temporary reserved URL overrides | PASS | Compiled with `https://proofwork-build.invalid` for the public/auth app URL overrides and generated 34 app routes, including `/admin/verifications`, `/assessor/verification`, and `/employer/verification`. The command exited 0; no environment values were printed or persisted. |
| `git diff --check` | PASS | No whitespace errors; Git printed only its usual LF-to-CRLF notices for modified files. |
| `npm audit --omit=dev --audit-level=moderate` | UNAVAILABLE | The npm advisory endpoint could not resolve `registry.npmjs.org` (`ENOTFOUND`). This run provides no current advisory result; the prior audit findings documented above remain unresolved until a registry-backed audit can run. |

## Notification implementation verification — 2026-12-01

The private inbox and notification event hooks were added after the checks above. Against that final source state:

| Check | Result | Evidence / limitation |
|---|---|---|
| `npm run typecheck` | PASS | Exit 0 after the notification page, server actions, schema, and event hooks were present. |
| `npm run lint` | PASS | Exit 0 against `src/`. |
| `npm run test:unit` | PASS | 25 passed, 0 failed, 0 skipped, including internal-link, content-bound, and notification record tests. |
| `npm run build` with temporary reserved URL overrides | PASS | Optimized build exited 0 and included `/dashboard/notifications`. |
| `npm run db:generate` | PASS | Generated additive `0017_abnormal_random.sql`, the snapshot, and journal entry. |
| `npm run db:migrate` | PASS | Applied pending migrations to the configured and independently host-checked `proofwork-feature-test` branch; Production was not contacted. |
| `npm run test:integration` | PASS | 1 passed, 0 failed/skipped after migration `0017`; the transaction rollback contained all synthetic fixtures. |
| Notification browser flow | PASS | Local authenticated journey registered two synthetic learners, verified private inbox visibility and mark-read persistence, and confirmed the second learner sees an empty inbox. The test is constrained to localhost and the dedicated Neon host. |
| Fixture cleanup readback | PASS | 18 migration ledger rows; 0 notification E2E users and 0 E2E notification rows remained. |

Current `npm run typecheck` and `npm run lint` also passed after adding the browser journey. The reserved-URL production build passed after the inbox source was implemented and includes `/dashboard/notifications`.

The 22-test row in the previous current-checkout table records the pre-notification state; 25 is the latest unit count. Migration `0017` is applied only to the disposable feature-test branch and must be reviewed before any Production release.

No current-checkout Playwright rerun was performed in this verification pass. The earlier isolated opportunity and organization approval/publication journeys remain historical evidence; the later organization journey did not finish its downstream application lifecycle. Production, email, AI, storage and deployment were not contacted or mutated.

## Latest continuation verification — 2026-12-01

This section supersedes earlier test counts and notification preference status where they differ.

| Check | Result | Evidence / limitation |
|---|---|---|
| `npm run typecheck` | PASS | Exited 0 on the current working tree. |
| `npm run lint` | PASS | ESLint over `src/` exited 0. |
| `npm run test:unit` | PASS | 25 passed, 0 failed. Node emitted non-fatal module-type performance warnings for direct TypeScript imports. |
| `npm run test:integration` | PASS | 1 test passed on `proofwork-feature-test` after network permission was enabled; it ran its synthetic database fixtures in a rollback transaction. Production was not used. |
| `npm run build` | PASS | Webpack compiled successfully, TypeScript completed, and 33 application routes were generated. Only process-local placeholder values `https://proofwork-build.invalid` were set for the app URL overrides. |
| `npm audit --omit=dev --audit-level=moderate` | FINDINGS | npm reported 4 moderate advisories for `esbuild <=0.24.2` through Drizzle Kit's legacy `@esbuild-kit` loader; npm's suggested fix requires a breaking Drizzle Kit downgrade. No dependency changes were made. |
| Notification preference action | PASS | The authenticated browser journey changed the application category to disabled, reloaded the page, and observed the saved state. |
| Notification mutation E2E | PASS | Two synthetic learners registered on the local app; one notification remained private and was marked read; the first learner's preference persisted across reload; the second learner's inbox remained empty; and the cleanup assertion passed. The server and browser used the same localhost origin. |
| Auth form no-JavaScript fallback | HARDENED | A local cross-origin attempt showed that an unhydrated client form could submit as GET and put synthetic credentials in a query string. The form now explicitly uses POST, preventing credentials from entering the URL when JavaScript is unavailable. The successful test used the supported same-origin configuration. |
| Production migration / push / deployment | NOT RUN | No Production database connection or provider deployment action was performed. |

The disposable feature-test branch remains the only database target for integration work. The current source and migration journal include `0018_polite_green_goblin.sql`; it has not been applied to Production. The previous successful notification inbox/read journey does not verify the new complete preferences browser flow.

## Continued implementation and Passport investigation — 2026-12-01 (initial outage run; superseded below)

| Check | Result | Evidence / limitation |
|---|---|---|
| `npx tsc --noEmit --incremental false` | PASS | Standalone compiler exited 0. The regular `npm run typecheck` invocation hit `EPERM` trying to update the OneDrive-managed `tsconfig.tsbuildinfo`; no tracked source error was reported. |
| `npm run lint` | PASS | ESLint over `src/` exited 0 after matching and Passport action changes. |
| `npm run test:unit` | PASS | 27 passed, 0 failed, including two new deterministic opportunity matching cases. |
| `npm run build` | PASS | Production webpack build exited 0, validated TypeScript, and generated all 33 routes with reserved URL overrides set only for the command. |
| `npm run test:integration` | BLOCKED BEFORE TEST SETUP | Neon Pool could not connect to `DATABASE_URL_UNPOOLED`. A separate Neon HTTP read failed DNS (`ENOTFOUND api.c-9.us-east-2.aws.neon.tech`). No test transaction began; the branch fixture state could not be read back during this outage. |
| Notification preference E2E | PASS | See the earlier pass above; no new notification mutation run was needed. |
| Passport mutation E2E | FAILED / UNRESOLVED at this run | This first run overlapped another Playwright process, and Neon connectivity was unavailable for readback. See the serial corrective rerun below, which passed all functional assertions and cleanup. |
| Opportunity relevance matching | IMPLEMENTED / LOCALLY VERIFIED | Deterministic exact normalized matches use learner-owned self-declared skills, industry/occupation labels, and submitted project areas. The UI explains cues and keeps unmatched listings visible. Unit tests, lint, compiler, and production build pass; no authenticated browser or DB-backed populated-listing E2E was possible during this pass. |
| Production migration / push / deployment | NOT RUN | No production database, Git remote, or hosting provider mutation was attempted. |

The initial outage run is retained as historical evidence; it is superseded by the serial corrective verification below.

## Corrective Passport verification — 2026-12-01

The earlier Passport row-readback failure was not reproduced. The actual failure in the overlapping rerun was an `ENOENT` while Playwright copied two simultaneous trace artifacts; all functional persistence, privacy, and removal assertions had completed. Re-running the journey once with no overlapping worker passed. The test cleanup was hardened so browser context close failures cannot skip the database cleanup `finally` block.

| Check | Result | Evidence / limitation |
|---|---|---|
| `npm run test:integration` | PASS | 1 guarded Neon contract test passed on the disposable `proofwork-feature-test` branch; no Production connection. |
| `npm run test:e2e -- --grep 'Passport skill claims'` | PASS | 1 authenticated mutation journey passed on local `http://localhost:3101` against the guarded feature-test branch. It verified synthetic claim persistence/readback, owner-only visibility, deletion, and cleanup. |
| Playwright context teardown resilience | IMPROVED | Cleanup uses `Promise.allSettled` before the database fixture cleanup, so an individual context-close error does not prevent deleting test accounts. |

Earlier failed browser launches included a missing Playwright Chromium binary and a refused connection while the temporary server was not running. They created no records before registration. One overlapped attempt exposed the trace race above; the successful serial rerun supersedes its test result. No Production data or schema was used, and no push/deployment occurred.

## Final verification pass — 2026-12-01

| Check | Result | Evidence / limitation |
|---|---|---|
| `npx tsc --noEmit --incremental false` | PASS | Exit 0. This avoids OneDrive `tsconfig.tsbuildinfo` write contention seen with the regular typecheck script. |
| `npm run lint` | PASS | ESLint over `src/` exited 0. |
| `npm run test:unit` | PASS | 27 passed, 0 failed, 0 skipped. Node prints non-fatal module-type performance warnings for direct TypeScript imports. |
| `npm run test:integration` | PASS | 1 guarded Neon schema/lifecycle test passed on the disposable feature-test branch. |
| Passport mutation E2E | PASS | 1 authenticated test passed serially on localhost with two synthetic learners; claim persistence, privacy, removal, and cleanup asserted. |
| Local public, route-guard, and axe run | 13 PASS / 1 TIMEOUT | The first cold dev-server run passed 13 checks; its landing axe scan hit the 60-second test timeout without reporting an accessibility violation. A separate warm run of the same landing scan passed (5.6s). Together all 14 distinct checks passed. |
| `npm run build` with reserved URL overrides | PASS | Webpack compiled, TypeScript validation completed, and 33 static-page generation units completed. |
| `npm audit --omit=dev --audit-level=moderate` | FINDINGS | 4 moderate esbuild advisories are reported through Drizzle Kit's legacy loader. The proposed `--force` resolution downgrades Drizzle Kit and was not applied. |
| Production migration / push / deploy | NOT RUN | No Production database or deployment mutation occurred. |

The local development server was stopped after the tests. Temporary server logs were removed. Playwright retained only its normal `.last-run.json` result marker; no trace artifact remains from the successful run.

## Employer task notification events — 2026-12-01

Employer task invitation, response, submission, and feedback actions now insert a deduplicated, preference-aware notification for the other participant inside the same Neon transaction as each state change. This prevents the task status and the corresponding notification from diverging. Notifications link only to the recipient's role-appropriate task page and omit private response/feedback contents.

| Check | Result | Evidence / limitation |
|---|---|---|
| `npx tsc --noEmit --incremental false` | PASS | Exit 0 after transactional event hooks and cleanup assertion changes. |
| `npm run lint` | PASS | Exit 0 after task notification hooks. |
| `npm run test:unit` | PASS | 27 passed, 0 failed after task notification hooks. |
| Guarded task workflow E2E | PASS | Synthetic employer and learner completed invite → accept → submit → feedback on the feature-test branch. Direct DB assertions found exactly four expected dedupe keys, correct recipient ownership, category and internal links. The test confirmed fixture-account cleanup. |
| `npm run build` with reserved URL overrides | PASS | Webpack build passed after the transactional task notification changes and generated 33 static-page units. |
| Production | NOT RUN | No Production schema/data or external provider was used. |

## Private messaging implementation and final verification — 2026-12-02

Private two-party conversations are now available for existing employer tasks and opportunity applications, assigned conflict-cleared assessor reviews, qualifying employer/assessor shared learner cases, and peer-to-peer messaging only when both learners opt in. The workspace menu links to Messages; the public navbar wording/layout was left as-is. Participants can see unread state, receive private in-app message notices, block/unblock, and report messages to an admin/moderator queue. A report exposes only its reported message to moderators. Messages are plain text and bounded; no email/realtime transport, attachments, or group chats were added.

The conversation page now loads the newest 200 messages and displays them chronologically. Sending serializes per account by locking the sender row before checking the rolling 60-per-minute cap. The lock is included in the send transaction.

| Check | Result | Evidence / limitation |
|---|---|---|
| `npx tsc --noEmit --incremental false` | PASS | Exit 0 on the final messaging source changes. |
| `npm run lint` | PASS | Exit 0 on `src/` after the final source changes. |
| `npm run test:unit` | PASS | 31 passed, 0 failed, including four messaging policy tests. |
| `npm run test:integration` | PASS | 1 guarded contract test passed on `proofwork-feature-test` after migrations through `0021`; it checked taxonomy terms/mappings and existing workspace, verification, opportunity, notification, and messaging contracts in a rollback transaction. |
| Guarded messaging Playwright E2E | PASS | 1 authenticated test passed on local `http://localhost:3110` with the disposable branch. It verified default opt-out, bilateral peer opt-in, send/read/unread notice, report, block, nonparticipant not-found/no-body access, and employer-task messaging to the learner. Sender and recipient views and persisted message data were asserted. Synthetic users/conversations were deleted in `finally`. |
| E2E origin setup attempt | STOPPED BEFORE FIXTURE CREATION | A rerun against `127.0.0.1` returned Better Auth `Invalid origin`; it was stopped and rerun with the matching trusted `localhost` origin. No account was created by the rejected request. |
| `npm run build` with process-local reserved URL overrides | PASS | `NEXT_PUBLIC_APP_URL` and `BETTER_AUTH_URL` were set to `https://proofwork-build.invalid` for the command only. Webpack compiled, TypeScript passed, and all 35 routes completed static generation. |
| Full read-only Playwright suite against built app | 14 PASS / 7 SKIPPED | 14 landing/auth/route-guard/axe tests passed. Seven guarded mutation tests were skipped because `PLAYWRIGHT_TEST_MUTATIONS` was not set; the messaging mutation test was run separately and passed above. The first attempt started the built app without URL overrides and dynamic pages failed closed; after restarting with the same reserved URL values as the build, all 14 read-only cases passed. |
| `npm audit --omit=dev --audit-level=moderate` | FINDINGS | Exit 1: four moderate `esbuild` advisories remain via Drizzle Kit's legacy `@esbuild-kit` loader. npm's forced resolution downgrades Drizzle Kit to `0.18.1`; no forced or breaking dependency change was applied. |
| Production migration / push / deploy | NOT RUN | No production DB, provider console or Git mutation was used. Production backup/restore, current migration ledger, Vercel settings and deployed commit remain unverified. |


The initial `vercel whoami` check returned `Logged out`; this was superseded on 2026-12-02 when the owner completed Vercel device authentication. Read-only inspection then confirmed the existing `proofwork` project and a Ready Production deployment about 11 days old. No deploy command or environment-variable value inspection was performed. See [Deployment Status](DEPLOYMENT_STATUS.md) for exact metadata and remaining gaps.

## Career guidance — 2026-12-02

Added learner route `/dashboard/guidance` and a workspace-menu entry. The page compares published opportunities to positive ratings from approved assessment records, submitted project areas and self-declared skills. It labels the source of each item, describes uncovered listing requirements as skills to explore rather than learner deficiencies, offers generic practice/project ideas, and supplies optional milestones. The rules are deterministic; no AI is called and no hiring outcome is inferred. No database migration was needed.

| Check | Result | Evidence / limitation |
|---|---|---|
| `npx tsc --noEmit --incremental false` | PASS | Standalone TypeScript check passed after adding explicit JSDoc types for the recommendation helper. |
| `npm run lint` | PASS | ESLint over `src/` exited 0. |
| `npm run test:unit` | PASS | 33 passed, 0 failed. New cases check provenance, positive assessment ratings, skill-gap language, retained listings, and empty-state milestones. One initial assertion expected the empty-state link for a populated listing case; the test was corrected to assert both states separately and then passed. |
| Production build with reserved URL overrides | PASS | Webpack compiled and Next generated 36/36 pages, including `/dashboard/guidance`. |
| Signed-out route guard E2E | PASS | `/dashboard/guidance` redirected to login on local `next dev`; 1 test passed. |
| Built-server route guard attempt | CONFIGURATION FAILURE | The first `next start` process lacked the reserved application URL overrides and rendered the expected fail-closed “Missing production configuration” error. This did not test the route guard; the local development-server E2E did. |
| Authenticated populated-record browser flow | PASS | A guarded local mutation E2E created two synthetic learners and one synthetic published opportunity on `proofwork-feature-test`, then inserted one private self-declared skill for learner A. It verified learner A sees the claim as self-declared with provenance and unmet requirements receive practice ideas; learner B sees only opportunity requirement text, no self-declared provenance from A, and a no-matching-record state. Database assertions checked owner and listing state. Cleanup removed synthetic opportunity and accounts. No production database was contacted. |

## Assessment decision notifications — 2026-12-02

`finalizeVerification` now inserts a bounded learner notification in the same transaction as the assessment status change and audit event. It respects the learner's assessment-notification preference, uses a private internal assessment link, and does not copy the assessor's note into the notification. The unique key is scoped to request and status transition. The current notification is emitted for approved, rejected, needs-more-evidence, and reopened decisions.

| Check | Result | Evidence / limitation |
|---|---|---|
| `npx tsc --noEmit --incremental false` | PASS | TypeScript exited 0 after the transactional notification change. |
| `npm run lint` | PASS | ESLint over `src/` exited 0. |
| `npm run test:unit` | PASS | 33 passed, 0 failed; existing notification policy tests remain green. No direct database event test was added. |
| `npm run test:integration` | PASS | 1 guarded schema/lifecycle contract passed on the isolated `proofwork-feature-test` branch in a rollback transaction. It does not exercise the new assessment notification producer. |
| `npm run build` with reserved URL overrides | PASS | Webpack compiled and Next generated 36/36 pages. |
| Authenticated decision-to-inbox E2E | NOT RUN | Requires synthetic learner, assessor and admin fixtures on the isolated Neon branch; the event producer is implemented but not yet E2E-verified. |

## Career guidance authenticated journey and current verification — 2026-12-02

The earlier “authenticated populated-record browser flow: NOT RUN” entry is superseded. A guarded local Playwright journey passed against `proofwork-feature-test`, using two synthetic learners and one synthetic opportunity. It verified the displayed guidance and private self-declared skill provenance for the owning learner, absence of that provenance for a second learner, unmet requirements and practice ideas, persisted owner/listing data, and fixture cleanup. The test inserts a synthetic claim directly so its scope is guidance data isolation; Passport form submission is covered separately by the Passport mutation journey.

| Check | Result | Evidence / limitation |
|---|---|---|
| Career guidance authenticated mutation E2E | PASS | `npm run test:e2e -- --grep "career guidance uses each learner"`; 1 passed on local `next dev` and the dedicated Neon test branch. |
| Complete read-only local Playwright suite | PASS | 15 passed, 8 mutation tests skipped, no failures. Includes public entry, signed-out route guards, and accessibility scans. |
| Automated WCAG 2.2 A/AA scans | PASS | Landing, login and registration pages: 3 scans passed with no axe violations. This is not a complete manual WCAG audit. |
| TypeScript | PASS | `npx tsc --noEmit --incremental false`. |
| Lint | PASS | `npm run lint`. |
| Unit tests | PASS | 33 passed, 0 failed. |
| Neon integration contract | PASS | 1 passed on the isolated feature-test branch; transaction rolled back. |
| Production build | PASS | Webpack compiled and all 36 static page units completed, including `/dashboard/guidance`. |
| Built-server route-guard E2E attempt | CONFIGURATION FAILURE | Runtime inherited localhost URLs from `.env.local`; production-mode env validation intentionally failed closed. This does not replace the passing local `next dev` guard tests. |
| `npm audit --omit=dev --audit-level=moderate` | FINDINGS | Four moderate `esbuild` advisories remain through the legacy Drizzle Kit loader. The forced npm fix proposes a breaking Drizzle Kit downgrade; it was not applied. |

No dedicated concurrency stress test, assessor/shared-case messaging E2E, moderator report review E2E, screen-reader audit, or production smoke test was performed in this continuation. These remain explicit verification gaps; the per-account transaction lock is present in source, but its load behavior has not been stress-tested.

## Assessment notification lifecycle and local regression — 2026-12-02

The assessment workflow now emits private, deduplicated notifications for new learner requests, assessor assignment, submitted assessor review, and final learner decisions. Each event is inserted in the same transaction as the state change, respects notification-category preferences, links to an internal role-appropriate page, and excludes private review/decision rationale from its body. The guarded E2E temporarily enables new assessment requests on `proofwork-feature-test`, restores the original setting, and deletes its synthetic users and workflow fixtures. A post-run count confirmed zero synthetic assessment users and zero setting rows owned by a synthetic test admin.

| Check | Result | Evidence / limitation |
|---|---|---|
| Assessment notification authenticated mutation E2E | PASS | 1 passed in 2.2 minutes against local `http://localhost:3000` and `proofwork-feature-test`; verifies request, assignment, submitted review, and final decision notices, privacy of notice bodies, and cleanup. |
| Local public and signed-out route/accessibility E2E | PASS | 15 passed against explicit local `http://localhost:3000`; landing, register controls, 10 protected-route redirects, and 3 axe scans passed after making `PLAYWRIGHT_BASE_URL` mandatory. The current source contrast for the numbered process steps passes axe. |
| Playwright target guard | PASS | `npx playwright test --list` without `PLAYWRIGHT_BASE_URL` fails closed before browser launch with an explicit-target message; tests no longer silently default to the live deployment. |
| Live-site read-only E2E attempt | FINDINGS; NO MUTATIONS | The configured default target was `https://proofwork-steel.vercel.app`. 9 passed and 6 failed: axe found low contrast on the deployed landing page's small step numbers, and five newer protected paths did not redirect to login in the deployed build. No forms were submitted, no accounts were created, and no Production data was changed. This is a deployment-gap signal; route behavior should be rechecked after source/schema release. |
| TypeScript / lint | PASS | `npx tsc --noEmit --incremental false` and `npm run lint` exited 0. |
| Unit tests | PASS | `npm run test:unit`: 33 passed, 0 failed. Node emitted non-fatal module-type performance warnings for TypeScript sources. |
| Neon integration contract | PASS | `npm run test:integration`: 1 passed on `proofwork-feature-test`; contract transaction rolled back. |
| Production build | PASS | `npm run build` with process-local reserved `proofwork-build.invalid` auth URL overrides; all 36 page units generated. |
| Production database / push / deployment | NOT RUN | No Production SQL/migration, source push, or deployment was performed. |

The first attempted local browser run selected the optional Playwright Chromium channel, which is not installed in this Windows environment; it stopped at browser launch before visiting pages. The suite was rerun with installed Chrome stable and passed. This is an environment prerequisite, not an application failure.

## Assessment notification preference regression — 2026-12-02

The guarded authenticated assessment notification journey was extended with a second synthetic admin whose assessment preference is disabled. The test verifies suppression of request and review-submission notices for that recipient while keeping positive delivery assertions for an enabled admin and assigned assessor. It passed once in 3.8 minutes on local `http://localhost:3000` with `proofwork-feature-test`. Post-run readback confirmed zero synthetic assessment users, roles, or platform-setting rows owned by the test admins. No Production state was used.

## Learner submission lifecycle and final local checks — 2026-12-02

The submission mutation E2E now verifies the complete learner path on the isolated `proofwork-feature-test` branch using synthetic accounts: create a project, start and save version 1, attach HTTPS evidence, submit with both required confirmations, verify the submitted snapshot and evidence, start and edit version 2 while confirming version 1 remains unchanged, and confirm a second learner cannot view the project. Both synthetic accounts are deleted in `finally`; a separate branch readback found zero remaining owner/outsider fixtures. No Production data or schema was used.

The first E2E attempts read the database immediately after form clicks, before server actions finished their redirect. Playwright now waits for the success URL after each mutation, using a 30-second bound appropriate for the local server's several-second action latency. No product behavior was changed to satisfy the test.

| Check | Result | Evidence / limitation |
|---|---|---|
| Learner submission authenticated mutation E2E | PASS | `npm run test:e2e -- --grep "learner submission saves drafts"`; 1 passed on local `http://localhost:3000` against `proofwork-feature-test`. |
| Synthetic-account cleanup readback | PASS | Test branch query returned `0` synthetic submission owner/outsider accounts after the E2E. |
| `npx tsc --noEmit --incremental false` | PASS | Exit 0 on the current working tree. |
| `npm run lint` | PASS | ESLint over `src/` exited 0. |
| `npm run test:unit` | PASS | 33 passed, 0 failed, 0 skipped. Node emitted non-fatal module-type performance warnings. |
| `npm run test:integration` | PASS | 1 guarded Neon workspace/schema contract passed on `proofwork-feature-test`; its synthetic fixtures run in a rollback transaction. |
| `npm run build` with reserved URL overrides | PASS | Webpack production build generated all 36/36 static page units. Overrides were process-local `https://proofwork-build.invalid` values for auth/app URLs. |
| `git diff --check` | PASS | No whitespace errors; Git emitted only standard LF-to-CRLF notices. |
| Production migration, push, deployment | NOT RUN | Production recovery/ledger and release approval remain open; no Production action was performed. |

The guarded submission test was not stress-tested with simultaneous competing edits/submissions. The source uses row locks and conditional draft-only updates to prevent a late write from changing a submitted snapshot; race/load testing remains a follow-up. The local dev server was stopped after verification.

## Read-only Vercel release metadata — 2026-12-02

The owner-approved Vercel CLI login was used only for read-only inspection. The current Production deployment is Ready and about 11 days old. `vercel inspect` returned no Git source metadata or commit SHA/ref/message, so the deployed artifact cannot be tied to the current working tree. Production environment variable names and target scopes were parsed without displaying or saving their values; names present are recorded in `docs/audit/DEPLOYMENT_STATUS.md`. No OpenAI or R2 variable appeared. This check does not verify variable correctness or provider connectivity.

No Vercel setting, environment value, deployment, Git remote, or Production database was changed. See [Deployment Status](DEPLOYMENT_STATUS.md) for the current release gates.

## Latest credential and assessment E2E follow-up — 2026-12-02

The exposed credential was for the disposable `proofwork-feature-test` branch only. The `neondb_owner` password was rotated through the authenticated Neon CLI after confirming the exact project and branch. The new value was captured in memory and written only to ignored local `.env.local` for both pooled and direct URLs; it was not displayed in chat or stored in repository files. A read-only `SELECT current_database(), current_user` probe succeeded, and the guarded Neon integration contract passed with its fixture transaction rolled back. No Production credential or database was changed.

The report-sharing journey was attempted on the pre-existing local app server. It failed at synthetic assessor sign-in: Playwright remained at `/login` with the submit state pending, and the app stopped responding to HTTP during the run. The server process was started before the credential rotation and retains its old process environment; this is the leading explanation, not a proven root cause. Test cleanup completed and a read-back query found zero `proofwork-assessment-%@example.invalid` users. The server was not stopped or restarted. The test needs a fresh local app process with the updated ignored environment, then a rerun; report sharing is not yet E2E verified.

| Check | Result | Evidence / limitation |
|---|---|---|
| Credential rotation | PASS | Feature-test branch/role verified; local pooled/direct URLs updated without displaying the secret. |
| Rotated direct URL connection | PASS | Read-only query returned database `neondb` and role `neondb_owner`. |
| `npm run test:integration` | PASS | Guarded Neon workspace/schema contract passed on `proofwork-feature-test`; synthetic transaction rolled back. |
| `npm run test:e2e -- --grep "report sharing is private"` | FAIL | Test reached assessor sign-in, remained on `/login`, and timed out after 2.5 minutes. Local app HTTP stopped responding. Zero synthetic assessment users remained afterward. |
| `npx tsc --noEmit --incremental false` | PASS | Exit 0 on the current working tree. |
| `npm run lint` | PASS | Exit 0 on the current working tree. |
| `npm run test:unit` | PASS | 33 passed, 0 failed, 0 skipped. |
| `npm audit --audit-level=high` | PASS | High-severity CI gate exited 0; the full audit still reports 4 moderate advisories. |
| GitHub Actions CI workflow | AUTHORED; NOT RUN | `.github/workflows/ci.yml` runs locked install, high-severity audit gate, lint, type check, unit tests, and guarded DB contract test without Production secrets. YAML parsing passed locally; GitHub execution awaits a push/PR. |
| Full `npm audit` | FINDINGS | 4 moderate, 0 high, 0 critical; remaining findings are in the legacy Drizzle/esbuild loader chain. |
| `git diff --check` | PASS | No whitespace errors; Git emitted line-ending notices only. |
| Production migration, push, deployment | NOT RUN | No Production operation was performed. |

The E2E failure artifact is ignored under local `test-results/` and contains synthetic sign-in fields captured by Playwright. An attempt to remove that generated folder was rejected by automatic review; it was left untouched. The failing browser run was not evidence of a passing report-sharing flow. At that point the lockfile also still needed clean-install validation; both gaps are superseded by the subsequent isolated E2E and clean-install verification sections below.

## Current verification follow-up — 2026-12-02

After rotating the feature-test credential, the existing local Next development process (started at 03:17 local time) was still older than `.env.local` (updated at 03:56 local time). It was left running because it belongs to the user. The explicit-target read-only smoke suite was nevertheless rerun against `http://localhost:3000` using the installed Chrome stable channel; these routes do not create database fixtures.

| Check | Result | Evidence / limitation |
|---|---|---|
| `npm run lint` | PASS | ESLint over `src/` exited 0. |
| `npx tsc --noEmit --incremental false` | PASS | Exit 0 on the current working tree. |
| `npm run test:unit` | PASS | 33 passed, 0 failed, 0 skipped. Node emitted non-fatal module-type performance warnings. |
| `npm run test:integration` | PASS | 1 guarded schema/workspace contract passed against `proofwork-feature-test`; fixtures ran in a rollback transaction. |
| `npm run test:e2e -- tests/e2e/smoke.spec.ts` | PASS | All 12 landing, registration-control, and signed-out access-guard journeys passed against explicit local `http://localhost:3000` using Chrome stable. The first attempt selected absent bundled Chromium and failed before browser launch; retrying with installed Chrome passed. |
| `git diff --check` | PASS | No whitespace errors; Git emitted line-ending notices only. |
| CI workflow YAML | PASS LOCALLY; NOT RUN IN GITHUB | Parsed with the installed YAML parser. A remote workflow run still requires a later push/PR. |
| `npm audit` | FINDINGS | 4 moderate, 0 high, 0 critical; advisories remain in the Drizzle Kit development/migration tool chain. |
| Report-sharing authenticated mutation E2E | STILL OPEN | The earlier run used the pre-rotation app process and did not verify the flow. A fresh app process and rerun are still required. |

The production database, credentials, Git history, and deployment remain untouched. The read-only local smoke passing does not clear the pending authenticated mutation run or authorize a release.

## Isolated clean-install build verification — 2026-12-02

To avoid replacing dependencies or the `.next` output used by the user's running dev server, a copy of the current checkout was built in a unique `%TEMP%` directory. `robocopy` excluded `.git`, `.next`, `node_modules`, Playwright artifacts, `.vercel`, `.neon`, and all `.env*` files. `npm ci` installed the exact lockfile (431 packages added; npm reported the same 4 moderate advisories). The initial build intentionally lacked production configuration and failed closed during route config collection. A second build used process-only reserved app/auth URLs and dummy localhost database/auth/cron values; no secret or real database URL was read. Webpack compiled, TypeScript passed, and Next generated all 36 static page units/routes. This validates clean dependency installation and compilation/static generation; it is not a production connectivity test.

| Check | Result | Evidence / limitation |
|---|---|---|
| Isolated `npm ci` | PASS | Clean temporary copy installed 431 packages from the lockfile. The existing project `node_modules` and running dev server were not changed. |
| Isolated `npm run build --prefix <temp>` | PASS WITH BUILD-ONLY PLACEHOLDERS | Webpack build exited 0; TypeScript passed and 36/36 static page units generated. Dummy database URL points at `127.0.0.1`; no real database/provider was contacted. |
| Authenticated report-sharing E2E | SUPERSEDED BY LATER PASS | The user-owned local server still predates the `.env.local` credential update. The complete test was later run and passed using an isolated app process; see “Report-sharing E2E completion” below. |

## Report-sharing E2E completion — 2026-12-02

The earlier report-sharing failure on the user's pre-rotation server is superseded. To avoid restarting or modifying that user-owned process, the current source and clean installed dependencies were run from an isolated temporary project copy on `http://localhost:3011`, with environment loaded for that process only and guarded to `proofwork-feature-test`. The complete assessment-and-sharing journey passed. Synthetic users, role, verification request, reviews, report share, and temporary assessment setting were removed/restored by the test; a separate read-only cleanup query returned zero `proofwork-assessment-%@example.invalid` users and zero matching synthetic roles. The user's existing port 3000 server remained untouched and continued returning `/login` 200.

During verification, the initial unauthorized-report assertion expected only HTTP 404. Next.js documents that streamed `notFound()` responses render the not-found UI with HTTP 200 after the response has started; the route already uses an owner-scoped approved-report query and calls `notFound()` when there is no matching owner record. The E2E now checks the generic not-found UI and absence of learner/report headings, while accepting the documented streamed 200 or non-streamed 404. The same content assertions cover a revoked public share. The test also now spaces synthetic signups 11 seconds apart to respect Better Auth's default three signup requests per 10 seconds, and scopes active/revoked link assertions to their list items to avoid matching explanatory copy.

| Check | Result | Evidence / limitation |
|---|---|---|
| Assessment notifications and report-sharing authenticated E2E | PASS | 1 test passed in 5.3 minutes on the isolated app at `localhost:3011` and the guarded feature-test branch. It covered learner request, admin assignment, assessor review, admin decision, notification privacy/preferences, outsider denial, learner report access, public-summary privacy, SHA-256 token persistence, revocation, and post-revocation denial. |
| Synthetic fixture cleanup | PASS | Separate branch readback: 0 matching assessment users, 0 synthetic roles, and no `new_assessments_enabled` row after test cleanup (the test restored the original absent state). |
| `npm run lint` | PASS | Exit 0 after the final E2E test changes. |
| `npx tsc --noEmit --incremental false` | PASS | Exit 0 after the final E2E test changes. |
| `npm run test:unit` | PASS | 33 passed, 0 failed, 0 skipped. |
| `npm run test:integration` | PASS | 1 guarded Neon contract passed with its fixtures in a rollback transaction. |
| Isolated `npm ci` and production build | PASS | Exact lockfile install and Webpack build passed separately; build used process-only placeholder database/auth/cron values and generated 36/36 static page units. |
| `git diff --check` | PASS | No whitespace errors; only LF/CRLF notices. |

No Production database/credential, push, or deployment was used. The user-owned server and `.next` output were not stopped or modified. The report-sharing browser-verification gate is now closed; broader release gates remain open as described in [Deployment Status](DEPLOYMENT_STATUS.md).

## Superseding taxonomy continuation — 2026-12-02

The initial taxonomy migration (`0021_handy_jackpot.sql`) was applied only to the guarded `proofwork-feature-test` Neon branch. The integration contract passed with taxonomy term and occupation-skill mapping assertions inside its rollback transaction. The taxonomy admin page and admin workspace-menu entry are implemented locally; the public navigation and existing learner free-text skill paths remain unchanged. The browser mutation journey is **not verified**: its latest run could not complete synthetic admin sign-in and stayed on `/login`, so it did not reach the taxonomy actions. Earlier isolated requests demonstrated the page/action response, but are insufficient to claim the full browser workflow passes. No further E2E retry was made in this continuation.

The latest read-only Production metadata check found 13 Drizzle ledger entries through `0012`, matching the checked-out migration hashes. Migration `0021` and the feature tables remain unapplied in Production. The current taxonomy is an initial curated/editable catalog foundation; external standards, regional validation, and integration with learner/employer workflows remain future work.

The disposable `proofwork-feature-test` credential had already been rotated on 2026-12-02 and the local ignored `.env.local` connection was configured. No second reset was made. The password is intentionally not copied into chat or repository files; Production credentials were not changed.

After this update, `npm run typecheck`, `npm run lint`, and `npm run test:unit` were rerun on the current checkout: all passed, with 36 unit tests passing. `git diff --check` also passed (Git emitted only existing LF/CRLF notices). These local checks do not cover the unresolved taxonomy browser sign-in path or Production.
