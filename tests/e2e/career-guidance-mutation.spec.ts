import { randomUUID } from "node:crypto";
import { loadEnvConfig } from "@next/env";
import { Pool } from "@neondatabase/serverless";
import { expect, test, type BrowserContext } from "@playwright/test";

loadEnvConfig(process.cwd());

const mutationsEnabled = process.env.PLAYWRIGHT_TEST_MUTATIONS === "1";
const baseUrl = process.env.PLAYWRIGHT_BASE_URL;
const testDatabaseUrl = (process.env.TEST_DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL_UNPOOLED)?.trim().replace(/^(['"])(.*)\1$/, "$2");

test("career guidance uses each learner's own records and published requirements", async ({ browser }) => {
  test.skip(!mutationsEnabled, "Set PLAYWRIGHT_TEST_MUTATIONS=1 to enable this disposable-branch journey.");
  test.setTimeout(180_000);

  const origin = baseUrl ? new URL(baseUrl) : undefined;
  if (!origin || !new Set(["localhost", "127.0.0.1", "::1"]).has(origin.hostname)) {
    throw new Error("Career guidance mutation E2E is restricted to a local app origin; no accounts were created.");
  }
  if (!testDatabaseUrl || !new URL(testDatabaseUrl).hostname.startsWith("ep-cool-fog-beasjboh.")) {
    throw new Error("Career guidance mutation E2E requires proofwork-feature-test; no accounts were created.");
  }

  const suffix = randomUUID();
  const learnerAEmail = `proofwork-guidance-a-${suffix}@example.invalid`;
  const learnerBEmail = `proofwork-guidance-b-${suffix}@example.invalid`;
  const employerEmail = `proofwork-guidance-employer-${suffix}@example.invalid`;
  const learnerAName = `Synthetic Guidance Learner A ${suffix.slice(0, 8)}`;
  const learnerBName = `Synthetic Guidance Learner B ${suffix.slice(0, 8)}`;
  const employerId = randomUUID();
  const opportunityId = randomUUID();
  const skillName = `Synthetic spreadsheet analysis ${suffix.slice(0, 8)}`;
  const password = `Test-${randomUUID()}-Aa1!`;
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

  try {
    await pool.query(`INSERT INTO "user" (id, name, email, role) VALUES ($1, 'Synthetic Guidance Employer', $2, 'employer')`, [employerId, employerEmail]);
    await pool.query(
      `INSERT INTO opportunity (id, employer_id, title, description, industry, occupation, type, work_mode, compensation, mandatory_requirements, required_skills, status, application_deadline)
       VALUES ($1,$2,$3,'A synthetic listing for a private guidance test.','Finance','Junior analyst','internship','remote','Synthetic test listing; no compensation claim applies.','Synthetic eligible test account.',$4::jsonb,'published',now() + interval '30 days')`,
      [opportunityId, employerId, `Synthetic analyst opportunity ${suffix.slice(0, 8)}`, JSON.stringify([skillName, "Clear reporting"])],
    );

    const learnerA = await register(learnerAEmail, learnerAName);
    await pool.query(
      `INSERT INTO learner_skill (id, learner_id, name, industry, occupation, proficiency) VALUES ($1,$2,$3,'Finance','Junior analyst','learning')`,
      [randomUUID(), learnerA.id, skillName],
    );
    await learnerA.page.goto("/dashboard/guidance");
    await expect(learnerA.page.getByRole("heading", { name: "Career guidance" })).toBeVisible();
    await expect(learnerA.page.getByText("not AI-generated", { exact: false })).toBeVisible();
    const firstPath = learnerA.page.locator("article").filter({ hasText: `Synthetic analyst opportunity ${suffix.slice(0, 8)}` });
    await expect(firstPath).toContainText(`Self-declared: ${skillName}`);
    await expect(firstPath).toContainText("Clear reporting");
    await expect(firstPath).toContainText("Practise Clear reporting");

    const learnerB = await register(learnerBEmail, learnerBName);
    await learnerB.page.goto("/dashboard/guidance");
    const secondPath = learnerB.page.locator("article").filter({ hasText: `Synthetic analyst opportunity ${suffix.slice(0, 8)}` });
    await expect(secondPath).toBeVisible();
    await expect(secondPath).not.toContainText(`Self-declared: ${skillName}`);
    await expect(secondPath).toContainText("No listed skills are represented in your current records yet.");

    const [storedClaim] = (await pool.query(`SELECT learner_id,proficiency FROM learner_skill WHERE name=$1`, [skillName])).rows;
    const [storedOpportunity] = (await pool.query(`SELECT status,required_skills FROM opportunity WHERE id=$1`, [opportunityId])).rows;
    expect(storedClaim).toMatchObject({ learner_id: learnerA.id, proficiency: "learning" });
    expect(storedClaim.learner_id).not.toBe(learnerB.id);
    expect(storedOpportunity).toMatchObject({ status: "published", required_skills: [skillName, "Clear reporting"] });
  } finally {
    await Promise.allSettled(contexts.map((context) => context.close()));
    try {
      await pool.query(`DELETE FROM opportunity WHERE id=$1`, [opportunityId]);
      await pool.query(`DELETE FROM "user" WHERE email=ANY($1::text[])`, [[learnerAEmail, learnerBEmail, employerEmail]]);
      const leftovers = await pool.query(`SELECT count(*)::int AS count FROM "user" WHERE email=ANY($1::text[])`, [[learnerAEmail, learnerBEmail, employerEmail]]);
      if (leftovers.rows[0]?.count !== 0) throw new Error("Synthetic career-guidance fixtures remain after cleanup.");
    } finally {
      await pool.end();
    }
  }
});
