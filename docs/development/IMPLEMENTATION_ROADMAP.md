# ProofWork Implementation Roadmap

_Last reconciled: 2026-12-02. This roadmap distinguishes source work from provider-owner steps; see `docs/audit/DEPLOYMENT_FINAL_REPORT.md`._

## Completed in code / verified locally

- Next.js App Router, Better Auth, Drizzle/Neon, Zod, learner/employer/assessor/admin areas.
- Learner projects, versioned submissions, evidence links/files, role challenges, published rubrics, calibrated human assessment, moderation, reports and revocable share links.
- Admin-reviewed employer/assessor access requests, learner opt-in discovery, and employer task invite/response/feedback flow.
- Assessment submit/moderation/report workflows already use transactions. This audit extended transaction protection to submission version creation and evidence attachment, assessor assignment/calibration review, role/rubric/challenge publishing and selected admin mutations.
- AI remains advisory, consent-gated, and admin-enabled. Output token budget and rubric criterion ID validation were added.
- Standard HTTP security headers and storage-safe error responses were added in source.
- Current verification: TypeScript and lint pass; 36 unit tests pass; the guarded Neon contract and authenticated Passport, messaging, assessment-notification and learner-submission mutation journeys pass on `proofwork-feature-test`; the optimized build generates all 36 static page units. The local read-only smoke/accessibility suite previously passed 15 cases; latest evidence and limits are in `docs/audit/TEST_RESULTS.md`.
- Private Skills Passport foundation aggregates submitted work and approved human-reviewed competencies; learners can maintain self-declared skill claims, and consented employer discovery labels those claims as self-declared.
- The authenticated Passport mutation journey now passes against the isolated `proofwork-feature-test` branch: learner claim persistence/readback, privacy from a second learner, removal, and synthetic-account cleanup are verified. Test cleanup continues to delete fixtures even if browser context teardown fails.
- The authenticated learner submission mutation journey now passes against the isolated `proofwork-feature-test` branch: draft/version creation, draft persistence, evidence-link attachment, consented submission, immutable version 1, separate version 2, cross-learner project denial, and cleanup are verified. Submission write paths lock the owned project/draft within a transaction. Playwright waits for each server-action redirect before reading back database state.
- Migrations `0013`–`0018` add learner skill claims, opportunity/application tables, database checks, auditable organization/assessor verification, notifications, and per-user notification preferences. They were applied and integration-tested on the disposable Neon branch `proofwork-feature-test`; no Production migration was performed.
- Opportunity workflow foundation is implemented: employer drafts and content review, learner discovery/application/withdrawal, employer application progression, ownership and timing checks, transactional audit events, and policy constraints. The transactional schema contract and authenticated synthetic employer/admin/learner E2E passed against `proofwork-feature-test` on 2026-11-26. Production remains unmigrated.
- Organization verification has separate applicant submission/history and admin review. Listing publication requires an active approved organization case; suspension or revocation closes published listings with audit events. Assessor qualification approval is required before assignment, evidence access, draft saving, or review submission. The organization submission → admin approval → opportunity publication browser path passed on the test branch; full assessor browser coverage remains open.
- In-app notification foundation stores private, deduplicated events for verification decisions, opportunity moderation, application receipt/stage changes, employer task invitation/response/submission/feedback, and assessment request/assignment/review submission/final decision. Event writes are transactional with their source changes, respect category preferences, use internal links, and keep private rationale out of notification text. Authenticated assessment lifecycle coverage passes on the disposable test branch.
- Opportunity discovery now sorts published listings by transparent exact matches against the learner's own self-declared skill claims, submitted project areas, and declared industry/occupation. It explains each cue, retains unmatched listings, and presents no employability score. This is a deterministic foundation, not a full matching system; interests, location, assessed competencies, eligibility, and a maintainable taxonomy remain open.
- Learner career guidance now compares published opportunity requirements with positive ratings from approved assessments, submitted project areas, and self-declared skill claims. It labels provenance for covered skills, gives generic practice/project ideas for uncovered requirements, and provides optional milestones. It is deterministic, not AI-generated, and does not predict hiring outcomes. Learning resources are not curated or provider-linked.
- Initial taxonomy foundation is implemented locally: admins can add and deactivate industries, occupations, skill categories and skills, and connect skills with occupations and optional suggested proficiency. Changes are transactional and audited; the admin route labels the catalog as ProofWork-curated, not externally validated. Migration `0021` and its synthetic taxonomy schema contract passed on `proofwork-feature-test`; learner/employer workflows still use their existing free-text fields.
- The project remains the web-development pilot. The new taxonomy is an editable seedless catalog and does not amount to a validated global/local industry intelligence framework.

## Priority 1 — owner action before deployment

- Review the broad working tree and select the intended release scope. No source push/deploy has occurred in this continuation.
- Vercel access is authenticated. Read-only inspection confirmed the `proofwork` project, Ready Production deployment about 11 days old, Node 26.x/Next.js, iad1, daily cron, and Production environment variable names/targets without showing values. Vercel returned no deployment Git source or commit SHA; effective values/connectivity remain unverified.
- Confirm production Neon migration state and backup/restore capability. No production SQL was run.
- Review production response headers after the code is deployed.

## Priority 2 — service-dependent

- Email recovery: use a domain the owner controls, verify sender DNS in Resend, set the sender and key in Vercel, then run a synthetic mailbox test. Do not use an unowned public domain.
- File uploads: choose storage only after accepting its billing terms; R2 billing was declined. Until then, users can use evidence links; the upload route remains optional and may return a safe unavailable response.
- AI: configure OpenAI key/model and cron secret in the hosting provider only if the owner accepts usage costs; run a consented synthetic job and inspect advisory output. No AI request was sent.

## Priority 3 — technical follow-up

- Remove or replace Drizzle Kit's legacy `@esbuild-kit` loader after a compatible upstream version or tested migration is available; do not force-downgrade Drizzle Kit.
- Resolve remaining `npm audit` moderate findings through compatible updates, then rerun the full tree audit and package checks.
- Complete synthetic authenticated E2E coverage for assessor qualification/assessment, report, file storage, and admin on an isolated Neon branch. The latest organization test verified approval and publication but did not complete the downstream application lifecycle. The notification preference journey passes on the feature-test branch. Submission transaction race behavior is covered by row locking in implementation, but no concurrent stress run has been done.
- Restart the local app with the rotated `.env.local` credential, diagnose the assessor sign-in hang, and rerun the expanded assessment/report-sharing journey. The feature-test role is rotated and a direct connection plus the rollback-only schema integration test pass; the browser path is not yet verified.
- Evaluate email verification, MFA, self-service account controls, general notifications, employer job listings and application tracking as product scope.
- Run a formal WCAG 2.2 AA audit (keyboard, screen reader, contrast and mobile layouts) and collect real-user Core Web Vitals after a deployment.

## New master brief backlog

1. **Critical before release:** add remaining authenticated assessment/report UI journeys on the verified disposable branch. The learner submission lifecycle is now authenticated-E2E verified. Current production does not include this code or schema.
2. **High:** expand Skills Passport with qualifications, licences, issuer provenance, consented per-record sharing, corrections and appeals; complete employer identity verification before representing listings as verified.
3. **High:** extend the initial explainable opportunity relevance cues with learner preferences, assessed competencies, location, eligibility, taxonomy, and candidate/employer discovery controls; saved listings are still absent.
4. **High:** add authenticated coverage for assessor/shared-case messaging and moderator report review. Assessment request, assignment, review submission and final-decision notifications now pass an authenticated lifecycle journey on the isolated branch. The core private messaging journey (peer opt-in/privacy, notifications, reporting/blocking, outsider denial, and employer-task messaging) passes on the isolated branch; migrations `0019`/`0020` are not in Production.
5. **Medium:** add authenticated browser verification for admin taxonomy editing, then integrate the catalog as optional suggestions in learner/employer forms without removing free-text entry; validate local and external mappings before using them. Timed assessment availability/working duration, institution membership, and role switching also remain. Career guidance has an initial rule-based implementation; curated learning resources, learner-saved pathways, and richer preferences remain.
6. **Release gate:** use the isolated test branch and synthetic accounts, then obtain owner review of migrations `0013`–`0020` and deployment. Do not apply these migrations to Production without confirming backup/restore and migration state.
