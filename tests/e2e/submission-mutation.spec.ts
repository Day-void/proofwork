import { randomUUID } from "node:crypto";
import { loadEnvConfig } from "@next/env";
import { Pool } from "@neondatabase/serverless";
import { and, eq } from "drizzle-orm";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";

loadEnvConfig(process.cwd());

const mutationsEnabled = process.env.PLAYWRIGHT_TEST_MUTATIONS === "1";
const baseUrl = process.env.PLAYWRIGHT_BASE_URL;
const testDatabaseUrl = (process.env.TEST_DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL_UNPOOLED)?.trim().replace(/^(['"])(.*)\1$/, "$2");

test("learner submission saves drafts, submits an immutable version, and isolates project access", async ({ browser }) => {
  test.skip(!mutationsEnabled, "Set PLAYWRIGHT_TEST_MUTATIONS=1 to enable this disposable-branch journey.");
  test.setTimeout(240_000);

  const origin = baseUrl ? new URL(baseUrl) : undefined;
  if (!origin || !new Set(["localhost", "127.0.0.1", "::1"]).has(origin.hostname)) {
    throw new Error("Submission mutation E2E is restricted to a local app origin; no accounts were created.");
  }
  if (!testDatabaseUrl || !new URL(testDatabaseUrl).hostname.startsWith("ep-cool-fog-beasjboh.")) {
    throw new Error("Submission mutation E2E requires proofwork-feature-test; no accounts were created.");
  }

  const suffix = randomUUID();
  const ownerEmail = `proofwork-submission-owner-${suffix}@example.invalid`;
  const outsiderEmail = `proofwork-submission-outsider-${suffix}@example.invalid`;
  const password = `Test-${randomUUID()}-Aa1!`;
  const projectTitle = `Synthetic community marketplace ${suffix.slice(0, 8)}`;
  const projectSummary = "A private synthetic project used to verify a learner's submission lifecycle.";
  const description = "I built a small marketplace that helps local makers present their work and reach nearby customers.";
  const process = "I interviewed two fictional users, sketched the flow, then built and iterated on the listing and search screens.";
  const outcomes = "The prototype made the catalogue easier to scan; I would next improve keyboard navigation and test with more users.";
  const evidenceUrl = `https://example.invalid/proofwork/${suffix}`;
  const pool = new Pool({ connectionString: testDatabaseUrl, max: 1 });
  const contexts: BrowserContext[] = [];

  async function register(email: string, name: string) {
    const context = await browser.newContext();
    contexts.push(context);
    const page = await context.newPage();
    await page.goto("/register");
    await page.getByLabel("Email address").fill(email);
    await page.getByLabel("Your name").fill(name);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Create my account" }).click();
    await expect(page).toHaveURL(/\/dashboard\/?$/, { timeout: 30_000 });
    const [account] = (await pool.query(`SELECT id FROM "user" WHERE email=$1 AND role='learner'`, [email])).rows;
    expect(account?.id).toBeTruthy();
    return { id: account.id as string, page };
  }

  async function signIn(page: Page, email: string) {
    await page.goto("/login");
    await page.getByLabel("Email address").fill(email);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Continue to my workspace" }).click();
    await expect(page).toHaveURL(/\/dashboard\/?$/, { timeout: 30_000 });
  }

  try {
    const owner = await register(ownerEmail, `Synthetic Submission Owner ${suffix.slice(0, 8)}`);
    await owner.page.goto("/dashboard/projects/new");
    await owner.page.getByLabel("What should we call this project?").fill(projectTitle);
    await owner.page.getByLabel("Which skill does this show best?").fill("Product design");
    await owner.page.getByLabel("What did you build, and who was it for?").fill(projectSummary);
    await owner.page.getByRole("button", { name: "Create project" }).click();
    await expect(owner.page).toHaveURL(/\/dashboard\/projects\/[0-9a-f-]+$/i, { timeout: 30_000 });
    await expect(owner.page.getByRole("heading", { name: projectTitle })).toBeVisible();
    const projectId = new URL(owner.page.url()).pathname.split("/").at(-1)!;
    const [createdProject] = (await pool.query(`SELECT learner_id FROM learner_project WHERE id=$1`, [projectId])).rows;
    expect(createdProject).toMatchObject({ learner_id: owner.id });
    const sessionResponse = await owner.page.request.get("/api/auth/get-session");
    expect(sessionResponse.ok()).toBeTruthy();
    const currentSession = await sessionResponse.json() as { user?: { id?: string } };
    expect(currentSession.user?.id).toBe(owner.id);

    await owner.page.getByRole("button", { name: "New version" }).click();
    await expect(owner.page).toHaveURL(new RegExp(`/dashboard/projects/${projectId}\\?versionStarted=1$`), { timeout: 30_000 });
    const startedRows = await pool.query(`SELECT version,status FROM project_submission WHERE project_id=$1`, [projectId]);
    expect(startedRows.rows).toEqual([{ version: 1, status: "draft" }]);
    await owner.page.reload();
    await expect(owner.page.getByRole("heading", { name: "Version 1" })).toBeVisible();
    await owner.page.getByLabel("What did you build, and what problem does it solve?").fill(description);
    await owner.page.getByLabel("How did you approach the work?").fill(process);
    await owner.page.getByLabel("What was the result, and what would you improve?").fill(outcomes);
    await owner.page.getByRole("button", { name: "Save draft" }).click();
    await expect(owner.page).toHaveURL(new RegExp(`/dashboard/projects/${projectId}\\?saved=1$`), { timeout: 30_000 });

    const [savedDraft] = (await pool.query(`SELECT version,status,project_description,process,outcomes FROM project_submission WHERE project_id=$1`, [projectId])).rows;
    expect(savedDraft).toMatchObject({ version: 1, status: "draft", project_description: description, process, outcomes });

    await owner.page.getByLabel("Evidence title").fill("Synthetic project demo");
    await owner.page.getByLabel("URL").fill(evidenceUrl);
    await owner.page.getByRole("button", { name: "Add link" }).click();
    await expect(owner.page).toHaveURL(new RegExp(`/dashboard/projects/${projectId}$`), { timeout: 30_000 });
    await expect(owner.page.getByRole("link", { name: evidenceUrl })).toBeVisible();
    await owner.page.getByLabel("I consent to this project being reviewed by ProofWork assessors and understand the evidence will be used to prepare feedback.").check();
    await owner.page.getByLabel("I confirm this submission represents my work, and I have permission to share the materials linked as evidence.").check();
    await owner.page.getByRole("button", { name: "Submit for review" }).click();
    await expect(owner.page).toHaveURL(new RegExp(`/dashboard/projects/${projectId}\\?submitted=1$`), { timeout: 30_000 });
    await expect(owner.page.getByRole("status")).toContainText("immutable snapshot");
    await expect(owner.page.getByRole("button", { name: "Save draft" })).toHaveCount(0);

    const [submitted] = (await pool.query(`SELECT id,version,status,project_description,process,outcomes,consent_recorded,integrity_confirmed,submitted_at FROM project_submission WHERE project_id=$1`, [projectId])).rows;
    const [evidence] = (await pool.query(`SELECT kind,title,url FROM submission_evidence WHERE submission_id=$1`, [submitted.id])).rows;
    expect(submitted).toMatchObject({ version: 1, status: "submitted", project_description: description, process, outcomes, consent_recorded: true, integrity_confirmed: true });
    expect(submitted.submitted_at).toBeTruthy();
    expect(evidence).toMatchObject({ kind: "link", title: "Synthetic project demo", url: evidenceUrl });

    await owner.page.getByRole("button", { name: "New version" }).click();
    await expect(owner.page).toHaveURL(new RegExp(`/dashboard/projects/${projectId}\\?versionStarted=1$`), { timeout: 30_000 });
    const startedVersions = (await pool.query(`SELECT version,status FROM project_submission WHERE project_id=$1 ORDER BY version`, [projectId])).rows;
    expect(startedVersions).toEqual([{ version: 1, status: "submitted" }, { version: 2, status: "draft" }]);
    await owner.page.reload();
    await expect(owner.page.getByRole("heading", { name: "Version 2" })).toBeVisible();
    await owner.page.getByLabel("What did you build, and what problem does it solve?").fill("A second synthetic draft describing a later improvement to the same project.");
    await owner.page.getByLabel("How did you approach the work?").fill("I reviewed feedback and made a separate draft without changing the submitted snapshot.");
    await owner.page.getByLabel("What was the result, and what would you improve?").fill("The new draft keeps the original version intact for review.");
    await owner.page.getByRole("button", { name: "Save draft" }).click();
    await expect(owner.page).toHaveURL(new RegExp(`/dashboard/projects/${projectId}\\?saved=1$`), { timeout: 30_000 });
    const versions = (await pool.query(`SELECT version,status,project_description FROM project_submission WHERE project_id=$1 ORDER BY version`, [projectId])).rows;
    expect(versions).toHaveLength(2);
    expect(versions[0]).toMatchObject({ version: 1, status: "submitted", project_description: description });
    expect(versions[1]).toMatchObject({ version: 2, status: "draft", project_description: "A second synthetic draft describing a later improvement to the same project." });

    const outsider = await register(outsiderEmail, `Synthetic Submission Outsider ${suffix.slice(0, 8)}`);
    await outsider.page.goto(`/dashboard/projects/${projectId}`);
    await expect(outsider.page.getByRole("heading", { name: "That page has moved or does not exist" })).toBeVisible();
    await expect(outsider.page.getByText(projectTitle, { exact: true })).toHaveCount(0);

    const [storedProject] = (await pool.query(`SELECT learner_id,title FROM learner_project WHERE id=$1`, [projectId])).rows;
    expect(storedProject).toMatchObject({ learner_id: owner.id, title: projectTitle });
    expect(storedProject.learner_id).not.toBe(outsider.id);
  } finally {
    await Promise.allSettled(contexts.map((context) => context.close()));
    try {
      await pool.query(`DELETE FROM "user" WHERE email=ANY($1::text[])`, [[ownerEmail, outsiderEmail]]);
      const leftovers = await pool.query(`SELECT count(*)::int AS count FROM "user" WHERE email=ANY($1::text[])`, [[ownerEmail, outsiderEmail]]);
      if (leftovers.rows[0]?.count !== 0) throw new Error("Synthetic submission accounts remain after cleanup.");
    } finally {
      await pool.end();
    }
  }
});
