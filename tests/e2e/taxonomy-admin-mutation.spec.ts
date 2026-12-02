import { randomUUID } from "node:crypto";
import { loadEnvConfig } from "@next/env";
import { Pool } from "@neondatabase/serverless";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";

loadEnvConfig(process.cwd());

const mutationsEnabled = process.env.PLAYWRIGHT_TEST_MUTATIONS === "1";
const baseUrl = process.env.PLAYWRIGHT_BASE_URL;
const testDatabaseUrl = (process.env.TEST_DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL_UNPOOLED)?.trim().replace(/^(['"])(.*)\1$/, "$2");

test("admin can maintain the taxonomy and occupation-skill links", async ({ browser }) => {
  test.skip(!mutationsEnabled, "Set PLAYWRIGHT_TEST_MUTATIONS=1 to enable this isolated-branch journey.");
  test.setTimeout(180_000);
  const hostname = baseUrl ? new URL(baseUrl).hostname : "";
  if (!new Set(["localhost", "127.0.0.1", "::1"]).has(hostname)) throw new Error("Taxonomy mutation E2E is restricted to a local app origin.");
  if (!testDatabaseUrl || !new URL(testDatabaseUrl).hostname.startsWith("ep-cool-fog-beasjboh.")) {
    throw new Error("Taxonomy mutation E2E requires the disposable proofwork-feature-test Neon branch.");
  }

  const suffix = randomUUID();
  const email = `proofwork-taxonomy-admin-${suffix}@example.invalid`;
  const password = `Test-${randomUUID()}-Aa1!`;
  const labelPrefix = `E2E taxonomy ${suffix.slice(0, 8)}`;
  const labels = { industry: `${labelPrefix} industry`, occupation: `${labelPrefix} occupation`, category: `${labelPrefix} category`, skill: `${labelPrefix} skill` };
  const pool = new Pool({ connectionString: testDatabaseUrl, max: 1 });
  let context: BrowserContext | undefined;
  let adminId: string | undefined;

  async function signIn(page: Page) {
    await page.goto("/login");
    await page.getByLabel("Email address").fill(email);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Continue to my workspace" }).click();
    await expect(page).toHaveURL(/\/admin\/?$/, { timeout: 30_000 });
  }

  async function submitTaxonomyAction(page: Page, buttonName: string, redirectTo: string) {
    const [response] = await Promise.all([
      page.waitForResponse((candidate) => candidate.request().method() === "POST" && new URL(candidate.url()).pathname === "/admin/taxonomy"),
      page.getByRole("button", { name: buttonName }).click(),
    ]);
    expect(response.status()).toBe(200);
    expect(response.headers()["x-action-redirect"]).toContain(redirectTo);
  }

  try {
    const signup = await browser.newContext();
    try {
      const page = await signup.newPage();
      await page.goto("/register");
      await page.getByLabel("Email address").fill(email);
      await page.getByLabel("Your name").fill("Synthetic Taxonomy Admin");
      await page.getByLabel("Password", { exact: true }).fill(password);
      await page.getByRole("button", { name: "Create my account" }).click();
      await expect(page).toHaveURL(/\/dashboard\/?$/, { timeout: 30_000 });
    } finally { await signup.close(); }
    const [account] = (await pool.query(`SELECT id FROM "user" WHERE email=$1`, [email])).rows;
    adminId = account?.id as string | undefined;
    expect(adminId).toBeTruthy();
    await pool.query(`UPDATE "user" SET role='admin',updated_at=now() WHERE id=$1`, [adminId]);

    context = await browser.newContext();
    const page = await context.newPage();
    await signIn(page);
    await page.getByLabel("Open workspace menu").click();
    const taxonomyLink = page.getByRole("navigation", { name: "Workspace menu" }).getByRole("link", { name: "Industry and skills taxonomy" });
    await expect(taxonomyLink).toHaveAttribute("href", "/admin/taxonomy");
    await page.goto("/admin/taxonomy", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: "Industries, occupations, and skills" })).toBeVisible();

    await page.getByLabel("Label", { exact: true }).fill(labels.industry);
    await submitTaxonomyAction(page, "Add term", "/admin/taxonomy?created=1");
    const industry = (await pool.query(`SELECT id FROM taxonomy_term WHERE created_by=$1 AND label=$2`, [adminId, labels.industry])).rows[0];
    expect(industry?.id).toBeTruthy();
    await page.goto("/admin/taxonomy?created=1", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("status")).toHaveText("Taxonomy term added.");

    const occupationId = randomUUID();
    const categoryId = randomUUID();
    const skillId = randomUUID();
    await pool.query(`INSERT INTO taxonomy_term (id,kind,parent_id,slug,label,created_by)
      VALUES ($1,'occupation',$2,$3,$4,$5),($6,'skill_category',NULL,$7,$8,$5),($9,'skill',$6,$10,$11,$5)`, [
      occupationId, industry.id, `e2e-occupation-${suffix}`, labels.occupation,
      adminId, categoryId, `e2e-category-${suffix}`, labels.category, skillId, `e2e-skill-${suffix}`, labels.skill,
    ]);
    await page.goto("/admin/taxonomy?created=1", { waitUntil: "domcontentloaded" });

    await page.locator('select[name="occupationId"]').selectOption(occupationId);
    await page.locator('select[name="skillId"]').selectOption(skillId);
    await page.locator('select[name="suggestedProficiency"]').selectOption("capable");
    await submitTaxonomyAction(page, "Save link", "/admin/taxonomy?mapped=1");
    const [mapping] = (await pool.query(`SELECT suggested_proficiency FROM taxonomy_occupation_skill mapping
      JOIN taxonomy_term occupation ON occupation.id=mapping.occupation_id
      JOIN taxonomy_term skill ON skill.id=mapping.skill_id WHERE occupation.label=$1 AND skill.label=$2`, [labels.occupation, labels.skill])).rows;
    expect(mapping?.suggested_proficiency).toBe("capable");
    await page.goto("/admin/taxonomy?mapped=1");
    await expect(page.getByText(labels.skill, { exact: true })).toBeVisible();
  } finally {
    await context?.close();
    try {
      if (adminId) {
        const terms = await pool.query(`SELECT id FROM taxonomy_term WHERE created_by=$1 AND label LIKE $2`, [adminId, `${labelPrefix}%`]);
        const termIds = terms.rows.map((row) => row.id as string);
        const mappings = await pool.query(`SELECT id FROM taxonomy_occupation_skill WHERE created_by=$1 AND (occupation_id=ANY($2::text[]) OR skill_id=ANY($2::text[]))`, [adminId, termIds]);
        const mappingIds = mappings.rows.map((row) => row.id as string);
        if (termIds.length) await pool.query(`DELETE FROM audit_log WHERE target_id=ANY($1::text[])`, [termIds]);
        if (mappingIds.length) await pool.query(`DELETE FROM audit_log WHERE target_id=ANY($1::text[])`, [mappingIds]);
        if (termIds.length) await pool.query(`DELETE FROM taxonomy_occupation_skill WHERE occupation_id=ANY($1::text[]) OR skill_id=ANY($1::text[])`, [termIds]);
        if (termIds.length) await pool.query(`DELETE FROM taxonomy_term WHERE id=ANY($1::text[])`, [termIds]);
        await pool.query(`DELETE FROM "user" WHERE id=$1`, [adminId]);
      }
    } finally { await pool.end(); }
  }
});
