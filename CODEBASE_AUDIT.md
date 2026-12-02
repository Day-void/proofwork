# ProofWork Codebase Audit

**Audit started:** 2026-11-24
**Baseline commit:** `c79582f` (`main`, same as `origin/main` at inspection)
**Scope:** read-only discovery before remediation. This file records the initial repository and live-site baseline; later remediation and verification are tracked separately in `docs/audit/DEPLOYMENT_FINAL_REPORT.md`.

## Repository and release baseline

- Repository: `Day-void/proofwork`, remote `https://github.com/Day-void/proofwork.git`; current branch `main`, tracking `origin/main`.
- The branch list contains only local `main` and `origin/main`; `git ls-remote origin refs/heads/main` matched local `HEAD` at `c79582fa2c3b2407963daedcf0d930809778f0a8`.
- One file is flagged modified by Git: `tests/e2e/workspace-access-mutation.spec.ts`. Its content hash exactly matches `HEAD`, both normal and whitespace-ignored diffs are empty, and the worktree has CRLF where the index has LF. It is an EOL-only status flag and is being preserved.
- Node package manager: npm, `package-lock.json`; installed dependencies are present. Main scripts: `dev`, `build` (`next build --webpack`), `start`, `lint`, `typecheck`, unit/integration/E2E test commands, and Drizzle generate/migrate/studio.
- No `.github` workflows or Vercel project-link directory are present. `vercel.json` configures one daily 03:00 UTC assessment-analysis cron.
- Vercel CLI is installed but not authenticated in this environment. The attempted read-only `vercel inspect` opened a device-login flow; it was cancelled without authenticating or changing provider state. Production commit, deployment history, environment configuration and logs remain unverified here.
- Environment variable names are documented in `.env.example`; values were not read or recorded. `.env.local` and `.neon` are ignored local files and were not opened.

## Actual architecture discovered

- **Frontend/runtime:** Next.js App Router, React, TypeScript, Tailwind CSS v4 and a small local UI component set.
- **Authentication:** Better Auth email/password with Drizzle adapter, database-backed sessions, seven-day session lifetime, one-day refresh, password reset and route/server-action guards.
- **Database:** PostgreSQL on Neon via `@neondatabase/serverless`; Drizzle uses Neon HTTP for ordinary single-query operations and a `Pool`/`neon-serverless` connection from `DATABASE_URL_UNPOOLED` for interactive transactions.
- **Validation:** Zod v4 in server actions, API handlers, and environment configuration.
- **File storage:** custom AWS SigV4 presigned Cloudflare R2 URLs; optional configuration, private objects, 10 MB limits, short-lived upload/download URLs.
- **AI:** optional OpenAI Responses API integration in `/api/jobs/assessment-analysis`, schema-constrained advisory output, explicit learner consent, admin setting, worker limit of three jobs per request, and a Vercel daily cron. AI credentials and live execution were not verified.
- **Hosting:** repository and existing project documentation identify Vercel at `https://proofwork-steel.vercel.app`. Live HTTP checks below confirmed Vercel serves it; deployment provenance is unverified.
- **Supporting services:** Neon; optional Resend for password recovery; optional Cloudflare R2; optional OpenAI; GitHub for source and Vercel for hosting.

## Initial system and feature assessment

| Area | Baseline classification | Evidence and remaining verification |
| --- | --- | --- |
| Frontend | Implemented; unverified beyond live public routes | Public landing, auth, learner, employer, assessor and admin App Router pages exist. Need full role journey and accessibility review. |
| Backend | Implemented; partially verified | Server actions and three API route groups exist; major operations validate input and enforce roles. Need exercise workflows and review consistency/error behavior. |
| Authentication | Implemented; partially verified | Better Auth setup, registration/login/reset UI and protected pages exist. Live session endpoint returned 200. Email delivery, reset, rate-limit deployment semantics and full login/logout remain unverified. |
| Authorization | Implemented; partially verified | `requireRole` reloads the current database role and disabled status; actions generally scope data by owner/assignee/employer. Live unauthenticated upload download returned 401. Full cross-role and cross-user adversarial checks remain. |
| Database | Implemented; migration history present | Drizzle schema has auth, profiles, projects, versioned submissions/evidence, roles/rubrics/challenges, verification/reviews/calibration, sharing/audit/settings, AI jobs, access requests and employer tasks. 13 migration files through `0012`; production applied state and permissions are not independently inspectable. |
| APIs | Implemented; partially verified | Better Auth catch-all, upload presign/download, assessment-analysis worker. Need integration and abuse-boundary tests. |
| AI integration | Implemented but not operationally verified | Responses API call with strict JSON schema and advisory-only instructions; consent and admin toggle checked. Provider credential, actual output behavior, costs and production worker logs unknown. |
| File storage | Implemented but not operationally verified | R2 presign/download paths and ownership/assignment checks exist. Bucket configuration, object byte/content verification, CORS and runtime credentials unknown. |
| User workflows | Implemented in code; incomplete verification | Learner project/submission, access requests, employer tasks, assessment request, assessor review, moderation and reports are represented. Full synthetic end-to-end coverage is missing. |
| Admin functionality | Implemented; owner reported basic access works | User management, access request decisions, roles/rubrics, assignments, moderation, settings and audit log exist. Current admin queue behavior was reported by the owner; no production changes were performed. |
| Security | Baseline findings are under review | Server-side role checks and private-share hashing exist. Live public response had HSTS; CSP, X-Frame-Options, X-Content-Type-Options, Referrer-Policy and Permissions-Policy were absent from the sampled response. File-content validation and rate limiting outside Better Auth need review. |
| Deployment | Live service reachable; provenance/config partly unknown | Production homepage/login/session returned 200; unauthenticated evidence download returned 401. Exact deployed commit, Vercel settings/logs and provider credentials are unavailable without Vercel account access. |
| Testing | Partial automated suite | 10 unit tests across state/scoring/task transition; 1 opt-in Neon integration contract; 7 default Playwright smoke tests plus 2 guarded mutation journeys. Broader authenticated learner/assessor/admin/storage/AI tests are absent or manual. |
| Documentation | Present but stale/conflicting | Existing feature status and roadmap were last updated 2026-11-19 and contain claims about prior commits/configuration that need reconciliation with current repo and provider evidence. |

## Initial live read-only checks

Checked on 2026-11-24 with HTTPS GETs; no account, form, or data mutation was performed:

| URL | Result |
| --- | --- |
| `/` | 200, HTML served by Vercel; page title `ProofWork — Make your work count` |
| `/login` | 200, HTML |
| `/api/auth/get-session` | 200, JSON |
| `/api/uploads/download` | 401 unauthenticated, expected protected behavior |

The sampled public response included `Strict-Transport-Security`, but no CSP, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy` or `Permissions-Policy`. This is a source/deployment header finding to assess and remediate safely; no claim is made about untested routes.

## First known gaps to prioritize after baseline

1. Add safe baseline HTTP response headers and verify them locally and on a deployment when available.
2. Complete authorization/IDOR and upload-content boundary review; add targeted tests where missing.
3. Review multi-write consistency and transaction coverage, especially project submission upload attachment, role/access administration, and assessor assignment/calibration flows.
4. Reconcile feature/deployment docs with current source and state which provider facts could not be confirmed.
5. Run the full test/build/security checks, then manually inspect responsive and keyboard behavior.

## Safety boundaries observed

- No secrets were printed, copied, or included in this report.
- No production database, user, environment variable, DNS, storage, billing or deployment settings were changed.
- No remote push or commit was performed.
- No production migration was run.
