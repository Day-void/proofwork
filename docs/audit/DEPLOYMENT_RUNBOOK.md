# Deployment Runbook

This runbook describes safe release steps for the existing Vercel project. It does not authorize a push or production change.

## Before a release

1. Review the complete working-tree diff and confirm it contains only intended audit remediation and Passport work. Preserve unrelated user work.
2. Run `npm run typecheck`, `npm run lint`, `npm run test:unit`, `npm run test:integration`, `npm run test:e2e`, and the documented production build with reserved local test URLs. Confirm the Neon integration is pointed only at the isolated test branch.
3. In the existing Vercel project, confirm the production branch is `main`, project root is the repository root, build command is `npm run build`, and the deployment commit is the intended Git commit. Do not create a second project.
4. Confirm required production variable names are configured without copying values into chat or source: `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `CRON_SECRET`, and `NEXT_PUBLIC_APP_URL`. Keep optional provider variables absent unless the owner has intentionally enabled that provider.
5. Confirm `BETTER_AUTH_URL` and `NEXT_PUBLIC_APP_URL` use the existing production origin. Use `DATABASE_URL_UNPOOLED` from the same Neon branch as the pooled app URL.
6. Check Vercel deployment logs and Neon migration state. Migrations `0013`–`0021` are present on the disposable `proofwork-feature-test` branch; see [Migration Plan](MIGRATION_PLAN.md). A read-only Production query confirmed 13 applied entries through `0012`; all 13 target feature tables were absent in the latest catalog-only query. Confirm the six-hour/1-GB Instant Restore window is currently available and adequate, verify the restore procedure, recheck the ledger and table state, and get owner authorization first. No Production migration has been applied.

## Deploy and smoke test (owner-authorized release only)

1. Push the reviewed commit to the existing `main` branch only after explicit owner approval.
2. Wait for Vercel to build. Stop if the build fails; do not change production secrets as a quick fix.
3. Verify the active deployment commit, `/`, `/login`, `/api/auth/get-session`, protected-route behavior, and security headers.
4. Use a synthetic test account only on a preview/disposable environment for mutations. Never create test users, upload files, submit assessment data, send email, or invoke paid AI in Production without explicit authorization.
5. Verify Vercel function/cron logs and provider behavior only if the owner has configured each service and accepts any usage charges.
6. Record deployment commit, environment names present (never values), HTTP results, logs/request IDs, and any follow-up in `DEPLOYMENT_STATUS.md`.

## Provider-specific boundaries

- **Neon:** confirm backup/PITR and branch before migrations. Production migration is owner-authorized only.
- **Resend:** configure a sender under a domain the owner controls. Public/free domains are not acceptable for sender verification; an owned domain is currently unavailable.
- **R2:** optional uploads. Do not enable until the owner accepts the provider's usage-based billing. Until then, use HTTPS evidence links.
- **OpenAI:** optional AI assistance. Requires an owner-managed key and explicit acceptance of usage costs; keep the admin switch off until tested with synthetic, consented data.
- **Cron:** schedule is daily at 03:00 UTC. It should remain a daily Hobby-compatible schedule unless the owner approves a plan change.
