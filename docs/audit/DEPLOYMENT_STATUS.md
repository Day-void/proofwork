# Deployment Status

_Updated 2026-12-02 from authenticated, read-only Vercel CLI inspection and a Production migration-ledger query. No provider configuration was changed._

## Known deployment

- Public URL: `https://proofwork-steel.vercel.app`.
- Hosting: Vercel. Authenticated CLI inspection confirmed the `proofwork` project in the `maringisanwaday-1914s-projects` account.
- Source repository: `https://github.com/Day-void/proofwork`, branch `main`, local baseline `c79582fa2c3b2407963daedcf0d930809778f0a8`.
- Live response checks from this audit: `/` 200, `/login` 200, `/api/auth/get-session` 200 JSON, unauthenticated `/api/uploads/download` 401.
- `vercel ls proofwork` showed the latest Production deployment as Ready, about 11 days old: `https://proofwork-403ldzv2q-maringisanwaday-1914s-projects.vercel.app`. `vercel inspect` confirmed the `proofwork-steel.vercel.app` alias and deployment ID `dpl_CqtUuTQJZrqxcM6vQ8BxcTAa46Xw`. The deployment's `gitSource` and GitHub commit metadata are null in Vercel's inspection output, so its source revision cannot be matched to the current checkout.
- Read-only project metadata reports Next.js, Node.js `26.x`, iad1, and the project root as the deployment entrypoint. The inspected deployment configuration includes the daily `0 3 * * *` schedule for `/api/jobs/assessment-analysis`.
- Read-only `vercel env list production --format json` confirmed these Production variable names: `AUTH_EMAIL_FROM`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `CRON_SECRET`, `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `NEON_BRANCH`, `NEXT_PUBLIC_APP_URL`, and `RESEND_API_KEY`. Values were kept in process memory only and were never displayed or saved. This confirms names/targets exist, not correctness, currentness, or successful service connectivity. No `OPENAI_API_KEY` or R2 variable names appeared in the Production listing.
- Read-only queries through the Neon MCP on the explicit `production` branch found 13 migration rows through `0012`; no participant data was queried and no migration was executed. A catalog-only query found all 13 target feature tables absent, including the two new taxonomy tables. Migrations `0013`–`0021` remain pending in Production.
- Production `DATABASE_URL` and `DATABASE_URL_UNPOOLED` were each used for a read-only ledger query through Vercel's Production environment. Both connected, their normalized Neon hostnames matched, both returned the same 13-row ledger, and configured `NEON_BRANCH` matched `production`. Connection values were not printed or saved.
- Build/runtime logs and Production grants/least privilege remain unverified.

## Neon recovery metadata

- Read-only Neon CLI metadata reports the Free plan and `history_retention_seconds=21600` (six hours). The current Free plan documents Instant Restore as limited to six hours or 1 GB of changes, whichever is smaller ([Neon Free plan](https://neon.com/blog/neon-free-plan-1-gb-per-project)). This confirms a limited recovery window, not a tested restore.
- The Production branch is primary/default and ready, but Neon reports `protected=false`. The manual snapshot list and Production branch automatic-snapshot schedule both returned empty. No snapshot, restore branch, or protection setting was created or changed.
- Before a migration, the owner must decide whether the six-hour/1-GB restore window is sufficient, confirm it is currently available, and verify the recovery procedure. Consider branch protection or a separately retained snapshot after reviewing operational and billing impact.

## Differences / pending

- Local source has transaction, AI output-validation, storage-error, security-header, Playwright stability, Skills Passport, opportunity workflow, professional-verification, and initial notification inbox changes. They have not been pushed or deployed.
- A GitHub Actions CI workflow is now authored for locked installation, lint, type checking, unit tests, and guarded integration tests. It has only been YAML-parsed locally; it has not run in GitHub because no push or pull request was made.
- Migrations `0013`–`0021` add self-declared skills, opportunities/applications, database checks, professional verification cases, notifications/preferences, private messaging, a message sender rate index, and an editable taxonomy. They are present on the disposable Neon branch `proofwork-feature-test`; none were applied to Production. The current live site therefore does not have the matching schema or code.
- Baseline production response included HSTS but lacked the standard headers now configured in source. Confirm after an authorized deploy.
- The live site is responding, but no authenticated end-to-end production workflow was tested. The deployment's DB state, backups, R2, Resend, OpenAI, cron execution/logs and domain configuration are unknown.
- On 2026-12-02, a read-only Playwright run against the configured live target passed 9 checks and failed 6: axe reported insufficient contrast on the deployed landing page's numbered process-step labels, and five protected paths did not redirect to login. The current local source passes all 15 equivalent smoke/accessibility checks; the mismatch suggests the deployment is behind this source, but exact protected-path response behavior still needs to be checked after a coordinated release. No login/signup or mutation form was submitted, and no account or Production record was changed.
- The local production build succeeded with reserved test URL overrides; normal local build fails closed when local auth URLs remain `localhost` under production mode. Vercel Production should use its actual configured app URLs.

## Status

**Live service: reachable. Latest inspected Production deployment: Ready, about 11 days old. Production migration metadata is verified through `0012`, with `0013`–`0021` pending; Production feature tables are absent. Neon reports a six-hour/1-GB Instant Restore window, but recovery has not been tested. Source provenance, non-database environment correctness and grants remain unverified. Current local changes are not deployed.**

## Release gates still open

- Review the full local diff and decide which parts of the broad, unstaged worktree belong in the release.
- Confirm the current Neon Instant Restore window is available and adequate, and verify the restore procedure; immediately before an authorized migration, recheck the ledger and that pending target tables remain absent.
- Resolve the remaining moderate dependency advisories or explicitly accept them after review.
- Lockfile-only dependency fixes removed the prior critical `cross-spawn` issue and TypeScript-ESLint/minimatch findings; four moderate esbuild findings remain through Drizzle Kit's deprecated loader. A clean isolated `npm ci` and production Webpack build now pass (36/36 page units) using build-only placeholder URLs and no real database credentials. Review a compatible loader fix; do not use npm's forced Drizzle Kit downgrade.
- Have the owner verify the Production variable values and service connectivity without sharing values in chat; match the deployed source commit once Vercel/GitHub provenance is available. The names and target scopes were confirmed in a read-only listing.
- The `proofwork-feature-test` role credential has been rotated and verified using a read-only direct-connection query; local ignored `.env.local` has both connection URLs updated. The initial report-sharing journey on the pre-rotation user-owned server failed at assessor sign-in. This is superseded: the full guarded assessment/report-sharing E2E subsequently passed using an isolated app process on port 3011 and `proofwork-feature-test`; a cleanup readback found no synthetic assessment users or roles. The user's port 3000 server was not restarted or modified. No Production credential or DB was changed.
- Run the post-deploy role, privacy and accessibility checks after the schema and code release are coordinated.

No source push, Production migration or deployment was performed during this inspection. The Production checks read only the migration ledger and database/project metadata.
