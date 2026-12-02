# Testing Strategy

_Last reviewed 2026-11-26._

## Commands and intended use

| Command | Scope | Safety |
|---|---|---|
| `npm run typecheck` | TypeScript `tsc --noEmit` | Local, no external writes |
| `npm run lint` | ESLint over `src/` | Local, no external writes |
| `npm run test:unit` | Native Node tests in `tests/*.test.mjs` | Synthetic, no DB/provider |
| `npm run test:integration` | Neon schema/lifecycle integration contract | Skips unless `TEST_DATABASE_URL_UNPOOLED` points to the guarded disposable branch; never use Production |
| `npm run test:e2e` | Playwright public smoke suite | Defaults to live Production, read-only tests only; sequential to avoid avoidable production traffic |
| `npm run test:e2e -- --grep "automated WCAG"` | axe-core WCAG 2.2 A/AA scan on landing, login, and registration pages | Local or preview target; no data writes |
| `npm run build` | Next Webpack production build | Local artifacts; production URL invariant requires non-local build URLs. Use reserved `https://proofwork-build.invalid` overrides when verifying without changing any config file. |

## Coverage boundaries

- Unit: assessment scoring/moderation state, workflow transitions, employer task transitions, strict AI output schema and criterion IDs, and self-declared skill input validation.
- Integration: schema/lifecycle contract passed on the isolated `proofwork-feature-test` Neon branch on 2026-11-26.
- E2E: public landing-to-registration, registration role-choice fields, signed-out workspace guards, Passport claim isolation, private notification preferences, employer task lifecycle and its four transactional notifications, and the employer/admin/learner opportunity lifecycle. Mutation tests require `PLAYWRIGHT_TEST_MUTATIONS=1`, local origin and the dedicated test-branch guard.
- Accessibility: axe-core WCAG 2.2 A/AA tags pass on landing, login, and registration. This automated scan does not certify authenticated dashboards or replace keyboard, screen-reader, zoom/reflow, and manual contrast review.
- Not automated: authenticated project submission, uploads, calibration, assessor review, report sharing/revocation, admin mutation boundaries, AI provider contract and full visual/accessibility matrix.
- The authenticated Passport database journey is now covered on the isolated Neon branch for self-declared claim insert/remove, owner privacy, persistence and fixture cleanup. Approved assessment aggregation, share/revocation, and employer opt-in visibility remain to be exercised end to end.

## Safe extension guidance

Use a dedicated synthetic administrator/learner/assessor/employer on an isolated disposable DB branch and local/preview app origin. Never point mutation tests at Production. Keep production smoke checks read-only. Add permission tests for both allowed and denied ownership cases; keep provider APIs behind injectable boundaries so unavailable credentials do not block unit tests.
