# ProofWork System Architecture

_Last reviewed: 2026-12-02 against source._

ProofWork is a modular monolith. Next.js App Router hosts server-rendered/client React UI, route handlers and server actions. Drizzle talks to PostgreSQL on Neon. Better Auth stores users and sessions in the same database. Optional providers are Resend (password-recovery email), Cloudflare R2 (private uploads), and OpenAI Responses API (consent-gated assessor assistance). Vercel hosts the web app and runs the daily AI queue cron.

## Stack

| Layer | Implementation |
|---|---|
| UI/runtime | Next.js 16 App Router, React 19, TypeScript 5.7, Tailwind CSS v4 |
| Auth | Better Auth 1.7 email/password, database sessions, route/action guards |
| Database | PostgreSQL on Neon; Drizzle ORM 0.45; Neon HTTP for ordinary queries |
| Transactions | `@neondatabase/serverless` `Pool` from `DATABASE_URL_UNPOOLED` for multi-statement atomic mutations |
| Validation | Zod v4 |
| Storage | Optional Cloudflare R2 with short-lived SigV4 presigned URLs |
| AI | Optional OpenAI Responses API structured output; advisory only |
| Jobs | PostgreSQL-backed AI job table; Vercel Cron daily at 03:00 UTC, capped per invocation |
| Host/source | Vercel production URL `https://proofwork-steel.vercel.app`; GitHub `Day-void/proofwork` |

## Request and data flow

1. Browser navigates to Next.js App Router page. Server pages and actions load a Better Auth session, re-read the current user role/disabled state, then scope data to owner, assignee, or privileged role.
2. Single-statement database reads/writes use Neon HTTP. Multi-write operations use a pooled/direct Neon transaction so related status, audit, and session changes commit together.
3. File upload creates a short-lived signed PUT and an owned upload-session row. Evidence attachment locks and consumes the upload session in the same transaction as creating its evidence row. Downloads check current account and evidence ownership/assignment before issuing a short signed GET.
4. Assessment AI job can be queued only after learner consent and admin enablement. Worker rechecks consent and the global setting, sends text (not file bytes or URLs) to OpenAI, stores bounded strict-schema advice, and never calculates final outcomes. Human assessor/moderator owns ratings and decisions.
5. A public report share is a random bearer token whose SHA-256 digest is stored; the learner can revoke it.

## Domain boundaries

- `src/app`: public/auth/dashboard/admin/assessor/employer routes and three application API families.
- `src/features`: server actions and workflow logic for assessment, administration, submissions, users, employer tasks, learner Passport claims, opportunities, notifications and private messaging.
- `src/lib/auth`, `database`, `ai`, `storage`, `observability`: shared providers and guards.
- `src/lib/database/schema.ts`: Better Auth entities plus profile, learner skill claims, opportunities/applications, projects/submissions/evidence, assessment/reports, audit/access requests, tasks, notifications, two-party messaging, and AI job tables.
- `drizzle`: migrations through `0020`; `0013`–`0020` were applied and integration-tested on the disposable Neon branch `proofwork-feature-test`, not Production.

## Important boundaries

- Public registration always creates a learner. Employer/assessor requests remain pending until admin approval; approval revokes sessions, so the approved account signs in again.
- UI role visibility is not authorization; protected actions re-check server-side role and ownership.
- Production provider state, migration ledger, backups, and current deployment commit were not available for inspection in this audit.
- `DATABASE_URL_UNPOOLED` is required for workflows implemented with interactive transactions. The app fails closed with a clear action error if it is missing.
- `/messages` starts conversations only from an existing application, employer task, assigned conflict-cleared review, a qualifying shared learner case, or explicit opt-in from both learners. Reads/actions enforce exact two-party membership; message reporting and blocks remain scoped to conversation participants.
- Message reports expose reported message content only to admin/moderator review. Message body notifications contain no message text; notification preferences may disable the message category.
- `/dashboard/passport` combines learner-owned self-declared claims and existing work with approved human-reviewed assessment records. Employer discovery only reads self-declared skill names after existing discovery consent and assessment visibility checks.
- Employer `/employer/opportunities`, learner `/dashboard/opportunities`, and admin `/admin/opportunities` form an opportunity lifecycle slice. Admin approval moderates opportunity content only and does not certify employer identity. Learner listings show deterministic overlap cues for self-declared skills and submitted project areas; this is not full preference, location, eligibility, or assessed-competency matching.
- The live deployment does not contain the Passport/opportunity implementation; its migrations have only been applied to the isolated test branch.
