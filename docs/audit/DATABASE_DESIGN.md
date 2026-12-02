# Database Design

_Inspected 2026-12-02 from `src/lib/database/schema.ts` and `drizzle/`. Production schema/history was read-only inspected earlier; production privileges and backup state remain unknown._

## Provider and connection pattern

- PostgreSQL hosted on Neon (provider/project identification is based on repo configuration/docs and the verified live app architecture; production connection state not independently queried).
- Drizzle ORM schema in `src/lib/database/schema.ts`; 22 SQL migrations from `0000` through `0021`. Migrations `0013`–`0021` were applied and their schema contracts were tested on the disposable `proofwork-feature-test` branch. Production remains on its earlier schema; migrations `0013`–`0021` were not applied there.
- `DATABASE_URL` configures Neon HTTP for ordinary queries. `DATABASE_URL_UNPOOLED` configures a small `@neondatabase/serverless` Pool and Drizzle for interactive transactions. Never use pooled HTTP transactions for multi-statement atomic operations.
- Migration command is `npm run db:migrate`; this audit did not execute it against Production. The integration contract test is opt-in and requires an isolated test branch.

## Entity groups

| Group | Tables | Purpose / key relationships |
|---|---|---|
| Identity | `user`, `session`, `account`, `verification` | Better Auth users, credentials/provider accounts, sessions and verification tokens. Unique email and session token; dependent records generally cascade on user deletion. |
| Learner portfolio | `learner_profile`, `learner_project`, `project_submission`, `submission_evidence`, `upload_session` | One profile per user; owned projects; versioned draft/submitted snapshots; evidence links/private file metadata; expiring one-use upload sessions. Project/version unique index; owner and evidence indexes. |
| Skills Passport foundation | `learner_skill` | Learner-owned, explicitly self-declared skill claims with optional industry/occupation labels and self-described experience level. Unique owner/name and owner/industry indexes. Human-reviewed competencies remain sourced from approved assessment records and are never written into this table. |
| Opportunities | `opportunity`, `opportunity_application` | Employer-authored permanent, temporary, contract, freelance, internship, apprenticeship, graduate, project, seasonal, remote and volunteer opportunities; content review state, fair-work/compensation details, skill requirements and application lifecycle. Unique learner/opportunity applications and database checks constrain status/proficiency values. |
| Assessment design | `assessment_role`, `rubric_version`, `rubric_criterion`, `role_challenge` | Role catalog; immutable published versions; criterion anchors; challenge versions. Slugs/version/criterion keys are unique; role/status lookup indexed. |
| Learner assessment | `challenge_submission`, `challenge_evidence`, `verification_request` | Learner challenge snapshots and evidence; request pairs role/rubric, portfolio and challenge versions, tracks consent and status. Unique learner/submission pair and hashed token indexes. |
| Human review | `assessor_review`, `assessor_calibration`, `competency_rating` | Request/assessor assignment, conflict status, rubric-specific calibration, criterion rating/rationale/evidence reference. Unique reviewer/request, calibration pair, and criterion/rating pair constraints. |
| Sharing/operations | `verification_share`, `audit_log`, `platform_setting` | Hashed share tokens, append-style admin event records, feature settings. Share tokens unique; audit chronological/target indexes. |
| Access and employer | `workspace_access_request`, `employer_task` | Pending employer/assessor access decision and employer-authored task invitation lifecycle. Pending request uniqueness and employer/learner status indexes. |
| Professional trust | `professional_verification` | Separate organization identity and assessor credential cases; applicant evidence links and reviewer decisions remain auditable. A partial unique index allows one pending/approved case per user and kind while preserving rejected/suspended/revoked history. |
| Notifications | `notification` | Private per-user inbox events with deduplication key, internal destination, bounded copy, read timestamp, and user/time indexes. |
| Notification preferences | `notification_preference` | One enabled/disabled flag per user and notification category. Account/platform notices remain enabled by product policy; deleting a user cascades preference removal. |
| Messaging | `conversation`, `conversation_participant`, `direct_message`, `user_block`, `message_report` | Two-participant conversations keyed by relationship and pair; member-specific last-read state; bounded plain-text messages; directional blocks; one report per message/reporter with moderation status and reviewer audit. Peer-message discovery is opt-in on `learner_profile`. |
| AI | `ai_analysis_job` | One job per verification request, status/created index, result and bounded failure state. |

## Integrity and consistency

- Foreign keys encode ownership/deletion rules (`cascade`, `restrict`, or `set null` according to history semantics).
- Unique indexes protect identity, version sequence, assessment assignment, calibration, criterion rating, request/share tokens and one-job-per-request.
- Row locks plus transaction updates now serialize version allocation, evidence attachment, review submission/moderation checks, assignment/calibration decisions and selected administrative audit changes.
- Verification decisions, resubmission, organization publication gates, assessor assignment/review gates, and closing listings after organization suspension/revocation use row-locked transactions. Audit details do not contain evidence URLs.
- Existing share token hashes and report snapshots limit accidental exposure and preserve assessment lineage.
- No production row-level security policy was found/documented; authorization is implemented at the app server. The DB role should be least-privileged, but production grants were not inspected.

## Retention, backups, and migrations

- Cascade behavior on user/project deletion can remove dependent records; no self-service deletion path is exposed. Confirm retention policy before enabling account deletion.
- Backup/PITR settings and restore drills are unknown. Confirm these in Neon before any production schema change.
- Production migration state was read-only checked on 2026-12-02: its ledger records hashes matching `0000`–`0012`; migrations `0013`–`0021` were applied only to the disposable feature-test branch. `0013` creates self-declared skill claims; `0014` adds opportunities and applications; `0015` adds allowed-value checks; `0016` adds professional verification cases and constraints; `0017` adds private notifications; `0018` adds per-user category preferences; `0019` adds private messaging and peer consent; `0020` adds the sender/time index; `0021` adds the initial editable industry/occupation/skill taxonomy. Never run production migrations without reviewing SQL, testing on a disposable branch, confirming backup/restore, and owner authorization.

## Safe validation

`npm run test:integration` loads local environment configuration and refuses to run unless the selected database hostname belongs to the disposable `proofwork-feature-test` branch. It creates synthetic records in a rollback transaction. The 2026-12-02 run passed after applying `0021`, including taxonomy term/mapping constraints and the verification, opportunity/application, notification, and messaging schema contracts. One separately provisioned administrator account/session exists on that branch and is not used by the schema fixture. Never run these checks against Production.
