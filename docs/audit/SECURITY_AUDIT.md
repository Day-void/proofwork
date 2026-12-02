# Security Audit

_Latest dependency check: 2026-12-02. Compatible transitive development-tool updates were recorded in the lockfile; no forced downgrade was applied._

_Audit initially recorded 2026-11-24; updated 2026-11-26. Scope: repository source, local dependency audit, isolated Neon test branch, and read-only HTTP checks of `https://proofwork-steel.vercel.app`. No production login, user data, database mutation, configuration change or deployment was performed._

## Summary

No critical or high severity npm advisories were reported in the audited output. `npm audit --omit=dev --audit-level=moderate` was rerun on 2026-11-26 and still reports four moderate `esbuild` findings through Drizzle Kit's `@esbuild-kit` loader. A scoped override experiment was rejected because it produced an invalid dependency tree and was reverted; no esbuild override remains. The current manifest delta adds only a dev-only axe test package. npm's advertised fix downgrades Drizzle Kit to `0.18.1`, which is a breaking and inappropriate fix. The advisory remains unresolved pending a compatible upstream release or verified migration away from the legacy loader.

| Severity | Finding | Remediation / status |
|---|---|---|
| Moderate | Legacy `esbuild <=0.24.2` via `drizzle-kit -> @esbuild-kit/esm-loader -> @esbuild-kit/core-utils` | Unresolved. Dev/config tool path; do not downgrade Drizzle Kit. Replace loader via compatible upstream release or tested migration. |
| Moderate | `minimatch` globparts amplification in TypeScript ESLint chain | Earlier full audit reported this in the development tool tree; the latest production-tree audit focuses on the four unresolved esbuild findings. Re-run full audit with registry access before dependency changes. |
| High/Critical | None reported by current npm audit output | Verified as zero by audit output. |

The latest registry-backed `npm audit --omit=dev --audit-level=moderate` returned four moderate `esbuild <=0.24.2` findings through Drizzle Kit's legacy `@esbuild-kit` loader. npm's automatic fix is a breaking downgrade to Drizzle Kit 0.18.1; it was not applied. This audit was limited to the production dependency view and is not a fresh full-tree audit.

## Findings

| ID / severity | Observation | Assessment | Action and verification |
|---|---|---|---|
| SEC-01 / Moderate | Source response lacked standard anti-framing, MIME sniffing, referrer and permissions headers on the sampled production response. | Confirmed at baseline for sampled public response; other routes were not individually audited. | Added headers in `next.config.ts`. Final local production build passed, and local `/` returned all five headers; Production verification is pending deployment, so do not claim remediated live. |
| SEC-02 / Moderate | R2 upload validates the browser-declared MIME type and signed length, not file magic bytes or malware. | Confirmed in source; storage not configured/verified. Allowed formats exclude HTML/SVG, which reduces active-content risk, but metadata is not proof of safe content. | No safe automated scanning provider exists in current setup. Keep storage private; add byte sniffing/antivirus before broader public file handling. |
| SEC-03 / Moderate | Worker previously allowed model-invented rubric criterion IDs and persisted arbitrary caught error messages. | Confirmed in source. | Added output token cap, output criterion allowlist/uniqueness validation, and generic persisted failure text; 3 unit tests pass. Live provider call not run. |
| SEC-04 / Low | Multi-write workflows were vulnerable to partial updates/races in selected submission, admin and assessment flows. | Confirmed through source inspection. | Wrapped affected mutations in interactive transactions and added row locks/conditional state updates. Typecheck, lint, unit suite, the Neon schema integration contract, and opportunity lifecycle transaction E2E pass on the isolated branch. Submission and assessment transaction flows still lack their own database-backed E2E coverage. |
| SEC-05 / Low | Storage presign error handler returned provider exception text to a learner. | Confirmed in source. | Returns generic 503 and logs provider plus error class only. Typecheck/lint/build pass. |
| SEC-06 / Low | Default Playwright smoke tests ran in parallel against the live deployment, making transient delays produce cascading failures. | First run: 4 passed, 3 failed, 2 appropriately skipped. Serial rerun: all 7 read-only smoke tests passed, 2 mutation tests skipped. | Config runs sequentially with one worker and a 60-second timeout. The three mutation journeys (employer request, employer tasks, opportunity marketplace) have passed locally on the isolated Neon branch; live smoke tests are read-only. |
| SEC-07 / Informational | No CSP. | Deliberately not added because inline style/script compatibility has not been assessed and a safe nonce-based policy needs framework integration. | Revisit separately with nonce testing and report route/script inventory. |
| SEC-08 / Informational | No email verification, MFA/passkeys, account email change/delete, or general notification center in inspected auth/product code. | Feature gap, not represented as built. | Documented in feature status and roadmap; product/provider work remains. |
| SEC-09 / Low | Workspace role approval alone could allow employer listing publication or assessor review work without separate legal/credential evidence. | Confirmed in prior workflow design; workspace access is distinct from professional trust. | Added HTTPS evidence submissions, admin-reviewed and audited cases, active-case uniqueness, publish/assignment/review gates, and listing closure on organization suspension or revocation. Verified through the isolated schema integration test and the browser organization-approval→publish path. Assessor workflow is typechecked but still lacks a complete authenticated E2E. |

## Positive controls observed

- Better Auth issues database sessions and rate-limits sign-in/reset flows; public roles default to learner.
- Current database role and disabled state are checked server-side; ownership/assignment restrictions are used in routes and actions.
- Project and challenge submissions are versioned; reports use hashed random bearer tokens and can be revoked.
- R2 paths use short-lived signed URLs, content type/length constraints, a 10 MiB cap, private storage pattern, and resource access checks before download.
- AI requires both learner consent and admin enablement; the prompt explicitly rejects applicant instructions and final ratings; no uploaded file or URL is provided to AI.
- No credential values are included in repository files. A local diagnostic accidentally emitted the disposable `proofwork-feature-test` database credential into tool output on 2026-12-02. It was rotated before subsequent DB-backed checks; the updated URLs are in ignored local `.env.local`, and no Production credential or database was changed. See the latest continuation in `TEST_RESULTS.md`.

## Not verified

Production headers after deployment, Vercel settings/runtime logs, production DB permissions/backups/migration ledger, R2 ACL/CORS/configuration, Resend sender, OpenAI controls, and every cross-account path. These require owner/provider access and must be assessed using synthetic accounts.

## 2026-12-02 dependency and credential addendum

A fresh full `npm audit --json` after `npm audit fix --package-lock-only --ignore-scripts` reports 4 moderate, 0 high, and 0 critical advisories. The compatible lockfile updates removed the earlier `cross-spawn` critical and TypeScript-ESLint/minimatch findings. The remaining four advisories all resolve to `esbuild <=0.24.2` pulled by `drizzle-kit -> @esbuild-kit/esm-loader -> @esbuild-kit/core-utils`. npm proposes downgrading Drizzle Kit to `0.18.1`, which would be a breaking downgrade from the installed `0.31.11`; it was not applied. A scoped esbuild override was tried, did not change the lockfile resolution, and was removed. `package.json` retains no override. The lockfile was updated only; `node_modules` was not reinstalled during this addendum, and the existing local dev server remained running. TypeScript, lint, and 33 unit tests pass on the source; a clean install/build against the refreshed lockfile remains to be done when safe.

The current npm registry metadata still lists `@esbuild-kit/esm-loader` in the published `drizzle-kit@0.31.11` package, and `@esbuild-kit/core-utils@3.3.2` brings the vulnerable `esbuild@0.18.20`. The upstream 0.31.10 changelog mentions moving from `esbuild-register` to `tsx`, but the published package metadata confirms that this did not remove the legacy loader dependency ([upstream changelog](https://github.com/drizzle-team/drizzle-orm/blob/main/changelogs/drizzle-kit/0.31.10.md), [upstream package manifest](https://github.com/drizzle-team/drizzle-orm/blob/main/drizzle-kit/package.json)). `drizzle-kit` is declared as a development dependency, and `npm ls drizzle-kit --omit=dev --depth=0` returned empty; these advisories affect migration/developer tooling, not the production runtime dependency tree. No compatible upstream release currently removes that chain.

Credential rotation for the disposable feature-test branch is complete and connection-verified. This disclosure does not establish that a Production credential was exposed; rotate Production only if the same password was reused there.
