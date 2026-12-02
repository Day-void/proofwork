# ProofWork Security Model

_Last reviewed: 2026-11-24 against source; production settings remain partially unverified._

## Identity and sessions

- Better Auth 1.7 with email/password, Drizzle database adapter and server-side database sessions (7-day lifetime, 1-day refresh).
- New public accounts are forced to the learner role; role fields are not client-writable. Elevated workspace requests are separately reviewed by an administrator.
- Password recovery uses one-hour reset tokens and configured rate limits. Email verification and MFA are not configured in the inspected auth options.
- Role guards load the authenticated session and verify the current database role and disabled flag. Administrative role/disable changes revoke active sessions transactionally.

## Authorization and data ownership

- Authorization is enforced in route handlers and server actions, not only by navigation visibility.
- Learner projects/submissions are scoped to learner ownership; assessor files/reviews require an eligible assignment and cleared conflict; employer discovery and reports require platform and learner opt-in; employer tasks are scoped to the inviting employer and invited learner.
- Admin/moderator actions are restricted by role and recorded in `audit_log` for critical decisions.
- Public report links are bearer credentials; random tokens are SHA-256 hashed at rest and can be revoked. Anyone holding a live share URL can see the shared public report; it must be treated as private.

## Database and secrets

- Environment values are validated with Zod and are not exposed via `NEXT_PUBLIC_` except the application URL.
- Neon HTTP adapter is used for single queries; a small pooled/unpooled connection is used for interactive transactions. The app requires a direct/unpooled URL for these workflows and fails closed if not configured.
- Schema uses foreign keys, unique indexes for identities/versions/assignments/tokens, and owner/status indexes.
- No production credentials, roles, allowlists, backups or migration ledger were inspected. Keep DB credentials least-privileged and restrict network access to the host/provider where supported.

## Files, AI, and web responses

- Upload types are PDF, JPEG, PNG, WebP, and plain text, with a 10 MiB limit and 5-minute signed PUT, binding content type/length. Objects are private and download authorization precedes a short-lived signed URL.
- File bytes are not magic-byte checked or malware scanned. Do not treat MIME metadata as proof of content safety; R2 must remain private and user uploads should be downloaded cautiously. Storage was not configured/verified.
- AI is disabled by default, requires per-request learner consent and admin enablement, sends text only (no supplied files or URLs), bounds output to 2,500 tokens, validates a strict schema and known rubric criterion IDs, and remains advisory. Errors persisted on the job are generic to avoid storing submitted text from provider/parser exceptions.
- Source now sets `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, restrictive `Permissions-Policy`, `X-Permitted-Cross-Domain-Policies: none`. No CSP is set because inline style/runtime compatibility needs a nonce policy. These source headers require deployment before production verification.

## Threat boundaries / remaining controls

- Better Auth protects sign-in and password recovery with rate limits; application upload and cron endpoints have no general IP rate limiter. Cron uses timing-safe bearer secret comparison.
- No automated malware scanning or document parsing occurs. Evidence is not sent to AI.
- No independent source-level automated cross-tenant IDOR suite covers every role. Isolated authenticated E2E testing remains a release prerequisite for confidence.
- No `emailVerification`, MFA/passkey, self-service account deletion or general session/device management is implemented.

## Private messaging

- Conversations are direct and have exactly two application-created participants. Every message read and write is scoped to a conversation membership checked server-side; opaque conversation IDs do not grant access.
- New conversation initiation requires a matching opportunity application, employer task, conflict-cleared assessor assignment, or a shared learner case that also requires current approved organization and assessor verification. Peer conversations require both accounts to be learners and both to opt into peer messaging; this preference is independent of employer discoverability and defaults off.
- Blocking either participant pauses sending for both; the blocker may undo their own block. Existing conversation history stays available to both participants. Message reports are participant-scoped, and only the moderator/admin queue reads reported content for moderation.
- Message notifications contain no message body and link only to the private conversation. They are controlled by the optional `message` inbox preference. Message bodies are plain text and bounded to 4,000 characters. Each send locks its sender account before checking the 60-per-minute limit, serializing concurrent sends for that account.
- Messaging migrations `0019`/`0020` are applied to the isolated feature-test branch only. Peer and employer-task messaging mutation E2E passed there on 2026-12-02; assessor/shared-case and moderator review browser journeys remain unverified.
# Skills Passport visibility

Learner-entered skill claims are stored separately from assessor ratings and always labeled self-declared. The private Passport page is learner-only. Employer discovery reads those claim names only for profiles that passed the existing learner opt-in, approved/discoverable assessment record, and platform-wide discovery setting. The schema migration must be applied before deploying this code; authenticated owner-isolation tests remain a release requirement.

## Opportunity and application access

Opportunity content is private while draft or pending review, and only published, non-closed, in-deadline opportunities are shown to learners. Employers can act only on opportunities they own; learner applications are unique per learner/opportunity and are visible only to the applicant, the owning employer, and authorized administration. Application statements and learner display names are shared for the purpose of applying; private portfolio evidence and email addresses are not automatically shared. Application transitions are constrained and audited. Admin approval is content moderation only and must not be represented as verification of an organization's legal identity. Migrations `0013`–`0016` are verified on `proofwork-feature-test` only; Production remains at `0012` per the last read-only check. The core opportunity journey passed earlier; this iteration verified organization approval and publication, while the longer marketplace E2E timed out on later page navigation. Broader negative/authorization matrices remain a release gate.

## Professional verification

Workspace access, organization evidence, assessor credentials, rubric calibration, and listing content are distinct decisions. Employer and assessor applicants may submit only for their current role; case submissions accept HTTPS links and are reviewed manually without server-side fetching. Admin decisions are row-locked, self-review is prohibited, adverse outcomes require a reason, and audit records omit evidence URLs. One active case per user and kind is enforced by a partial unique index. Employers cannot publish without active organization approval; suspending or revoking an organization's approval closes its currently published listings. Assessors need active approved qualification for assignment, evidence-page access, draft saves, and review submission. These controls are in the local working tree with migration `0016`; they are not deployed or applied to Production.
