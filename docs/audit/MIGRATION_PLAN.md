# Migration Plan and Production Gate

_Updated 2026-12-02. Production has not been migrated by this work._

## Current state

- The checked-out Drizzle journal contains migrations `0000`–`0021`.
- Migrations `0013`–`0021` are applied on the disposable Neon branch `proofwork-feature-test` (`ep-cool-fog-beasjboh` host prefix). The guarded `npm run test:integration` passed after application; the new admin taxonomy browser journey is not yet verified.
- Migrations `0019`–`0020` add private direct conversations/messages, participant read state, message reports, user blocks, peer-message consent, the `message` notification category, and a sender/time index. They were applied to the disposable `proofwork-feature-test` branch on 2026-12-02; Production was not targeted.
- Migration `0021_handy_jackpot.sql` creates the editable taxonomy-term and occupation-skill mapping tables, constraints, indexes, and foreign keys. It adds no seed data and is applied only to `proofwork-feature-test`; no Production migration was run.
- Migration `0016_absent_lenny_balinger.sql` is additive: it creates `professional_verification`, foreign keys, status/kind/length checks, lookup indexes, and a partial unique index for one active case per user/kind. It does not alter or backfill existing user, opportunity, assessment, or production data.
- Read-only Neon MCP metadata and SQL on the `production` branch returned 13 migration entries through `0012`; the production branch remains the default and unprotected. A catalog-only query found all 13 target feature tables (including both taxonomy tables) absent. No participant data was queried and no Production migration was run. Neon reports a six-hour/1-GB Instant Restore window; no restore was tested. The owner must confirm that window is currently available and adequate. Production grants also remain unverified.
- Reconfirm the ledger and table absence immediately before any migration in case Production changes. The pending SQL contains no table drops or truncations. Backup/restore verification and explicit release authorization remain mandatory.

## Feature-test verification

1. The configured pooled and direct connection hostnames were checked without printing credential values; both pointed to the feature-test branch.
2. The feature migrations were generated from the schema. Migration `0017` adds the private notification table; `0018` adds per-user category preferences with a category check, user foreign key, and uniqueness constraint.
3. The additive SQL was reviewed and `npm run db:migrate` applied pending migrations through `0021` to that branch.
4. The guarded `npm run test:integration` passed after the messaging schema assertions were added (1 test, 0 failures). The authenticated notification browser journey verifies two-user inbox isolation, read state, preference persistence after reload, and synthetic-account cleanup. The final messaging browser journey passed after the sender row lock was added: peer opt-in/privacy, unread notice, reporting, blocking, outsider denial, and employer-task communication were tested on the local app with the isolated branch. Results are in `TEST_RESULTS.md`.
5. A synthetic employer submitted organization evidence, an admin approved it, and the opportunity publication gate allowed the listing. The longer marketplace test timed out on later employer-page navigation; the qualification approval and publication assertions had already passed. Cleanup readback found zero synthetic users, listings, and verification cases.

## Production release sequence

Do not apply migrations or deploy until all of these checks are complete:

1. Review SQL for `0013`–`0021` and confirm the production schema/ledger has not changed since the prior inspection.
2. Confirm a current recoverable Neon backup/PITR point and documented restore procedure in the owner console.
3. Run all unit, integration, mutation, build, and smoke checks against the intended release commit.
4. Sign in to the existing Vercel project and verify the target project, Production environment variable names, URLs, daily cron, and current deployment commit without copying secret values.
5. Obtain owner authorization for the reviewed Production migration and deployment.
6. Apply the migrations in order, verify the ledger and the new schema, then deploy and run read-only health checks plus explicitly authorized synthetic workflow checks.

If any precondition fails, stop Production work and preserve the live database. Do not use an ad hoc rollback that drops tables; this migration is additive, and recovery should follow the confirmed Neon restore procedure.
