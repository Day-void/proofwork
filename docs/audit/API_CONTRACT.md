# API Contract (Current Routes)

_Inspected 2026-12-01. This is a hand-maintained contract; there is no generated OpenAPI schema. Most domain mutations are Next.js server actions rather than public REST endpoints._

## HTTP routes

| Method and path | Auth | Input | Result / errors |
|---|---|---|---|
| `GET/POST /api/auth/[...all]` | Better Auth-managed | Better Auth email/password, session, reset endpoints | Better Auth response shapes; sign-in/reset rate limits are configured. No third-party OAuth provider is currently present. |
| `POST /api/uploads/presign` | Learner session | JSON: `submissionId` UUID, `fileName` (1–200), allowlisted `contentType`, integer `byteSize` 1–10,485,760 | 200: `{uploadUrl, objectKey, uploadSessionId}`; 400 invalid type/size/input; 401 unauthenticated/wrong role; 403 disabled; 404 unavailable draft; 503 storage unavailable. Signed PUT expires in five minutes and binds declared type and size. |
| `GET /api/uploads/download?evidenceId=…` | Session | Evidence ID | Redirect to short-lived signed private object URL if owner/eligible assigned assessor/admin/moderator; 401 unsigned; 403 unauthorized/disabled; 404 unknown file; 503 storage unavailable. |
| `POST /api/jobs/assessment-analysis` | `Authorization: Bearer <CRON_SECRET>` | No caller payload; reads at most three queued jobs | 200 `{processed, pickedUp}`; 401 invalid secret; 503 missing DB/provider/disabled feature. Each job is consent checked and output is schema/criterion validated. A configured Vercel cron invokes it daily. |

## Server action families

All validate submitted fields with Zod and enforce a fresh server-side session/role. There is no browser-trusted role mutation.

- `src/features/users/access-actions.ts`: learner requests elevated access; admin approve/decline.
- `src/features/submissions/actions.ts`: profile, project, versioned submission, evidence link/file attach and submit.
- `src/features/assessment/learner-actions.ts`: challenge version, verification request and learner appeal/share workflows.
- `src/features/assessment/workflow-actions.ts`: assessor assignment, conflict disclosure, calibration, ratings and review submission.
- `src/features/assessment/admin-actions.ts` and `moderation-actions.ts`: role/rubric/challenge publication, decisions, final report and revocation.
- `src/features/administration/actions.ts`: role/disable/session revocation and feature settings.
- `src/features/employer-tasks/actions.ts`: employer invites/reviews and learner response/decline.
- `src/features/passport/actions.ts`: learner-only self-declared skill creation/removal, bounded by Zod validation and scoped to the active learner; duplicate owner/name claims are idempotently ignored.
- `src/features/opportunities/actions.ts`: employers create drafts or submit opportunities for content review; admins approve/reject publication; employers close their own published opportunities; learners apply to published, open opportunities and may withdraw eligible applications; owning employers may progress an application through the allowed review/interview/offer/decline states. Mutations validate inputs, lock affected rows, and write audit events transactionally.
- `src/features/professional-verification/actions.ts`: employer organization and assessor credential case submissions; admin approve/reject/suspend/revoke decisions. Evidence and website links must be HTTPS. Publication checks organization approval in the same transaction; organization suspension/revocation closes published listings. Assessor approval is checked for assignment, evidence access, draft saving, and final review submission.
- `src/features/messaging/actions.ts`: start a relationship-scoped direct conversation, send bounded plain text, update participant read state, block/unblock the other participant, report another participant's message, and review reports as an admin/moderator. Actions check session and authorization on the server. `/messages` displays only participant conversations and eligible contact options; `/messages/[conversationId]` returns 404 to nonparticipants; `/admin/messages` is restricted to admin/moderator and exposes only reported messages.

`/dashboard/passport` is a private, role-guarded server-rendered view. It reads only the signed-in learner's claims, submitted projects, and approved human assessment records. `/employer` shows the explicitly self-declared skill names only after profile opt-in, approved assessment discoverability and the platform discovery setting all permit the profile to appear.

Opportunity routes: `/employer/opportunities` is the employer workspace for drafting/submitting opportunities and handling applicants; `/dashboard/opportunities` shows open published listings to learners and supports application/withdrawal; `/admin/opportunities` is the content moderation queue. Moderation approves listing content only: it does not verify the employer's legal identity. Candidate pages do not reveal private email addresses or evidence, and no automated ranking or employment recommendation is claimed. Migrations `0013`–`0015` are applied only to `proofwork-feature-test`; the synthetic employer/admin/learner workflow passed against that isolated branch on 2026-11-26. Production has not been migrated.

Server actions generally return redirects with query flags on success and throw validation/authorization errors for framework UI handling. That differs from API JSON errors; a shared machine-readable error envelope is not implemented.

## Operational notes

- Do not treat the cron endpoint as public; protect the secret in host configuration and rotate only with an approved host update.
- Presigned URL is a bearer capability; never log or expose it outside the intended user action.
- Evidence URLs are constrained to HTTP(S); server does not fetch user URLs, so these fields are not an SSRF fetch path.
- Keep this contract synchronized when adding routes/actions; consider generated OpenAPI only if a public API is introduced.
