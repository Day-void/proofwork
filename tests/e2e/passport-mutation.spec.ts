import { randomUUID } from "node:crypto";
import { loadEnvConfig } from "@next/env";
import { Pool } from "@neondatabase/serverless";
import { expect, test, type BrowserContext } from "@playwright/test";

loadEnvConfig(process.cwd());

const mutationsEnabled = process.env.PLAYWRIGHT_TEST_MUTATIONS === "1";
const baseUrl = process.env.PLAYWRIGHT_BASE_URL;
const testDatabaseUrl = (process.env.TEST_DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL_UNPOOLED)?.trim().replace(/^(['"])(.*)\1$/, "$2");

test("Passport skill claims stay private to their learner and can be removed", async ({ browser }) => {
  test.skip(!mutationsEnabled, "Set PLAYWRIGHT_TEST_MUTATIONS=1 to enable this disposable-branch journey.");
  test.setTimeout(180_000);

  const origin = baseUrl ? new URL(baseUrl) : undefined;
  if (!origin || !new Set(["localhost", "127.0.0.1", "::1"]).has(origin.hostname)) {
    throw new Error("Passport mutation E2E is restricted to a local app origin; no accounts were created.");
  }
  if (!testDatabaseUrl || !new URL(testDatabaseUrl).hostname.startsWith("ep-cool-fog-beasjboh.")) {
    throw new Error("Passport mutation E2E requires the proofwork-feature-test Neon branch; no accounts were created.");
  }

  const suffix = randomUUID();
  const emails = [`proofwork-passport-a-${suffix}@example.invalid`, `proofwork-passport-b-${suffix}@example.invalid`];
  const password = `Test-${randomUUID()}-Aa1!`;
  const skillName = `Synthetic customer support ${suffix.slice(0, 8)}`;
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
    const [account] = (await pool.query(`SELECT id FROM "user" WHERE email=$1`, [email])).rows;
    expect(account?.id).toBeTruthy();
    return { page, userId: account.id as string };
  }

  try {
    const first = await register(emails[0], "Synthetic Passport Learner A");
    await first.page.goto("/dashboard/passport");
    await expect(first.page.getByRole("heading", { name: "Skills you have added" })).toBeVisible();
    await first.page.getByLabel("Skill", { exact: true }).fill(skillName);
    await first.page.getByLabel("Industry (optional)").fill("Hospitality");
    await first.page.getByLabel("Occupation (optional)").fill("Guest services");
    await first.page.getByLabel("How would you describe your experience?").selectOption("capable");
    await first.page.getByRole("button", { name: "Add a skill" }).click();
    await expect.poll(async () => {
      const result = await pool.query(`SELECT count(*)::int AS count, bool_or(learner_id=$2) AS owned FROM learner_skill WHERE name=$1`, [skillName, first.userId]);
      return result.rows[0];
    }, { timeout: 20_000, intervals: [1_000, 2_000, 4_000] }).toMatchObject({ count: 1, owned: true });
    await first.page.reload();
    const skillRow = first.page.locator("li").filter({ hasText: skillName });
    await expect(skillRow).toBeVisible();
    await expect(skillRow).toContainText("self-declared");
    await expect(skillRow).toContainText("Guest services · Hospitality");
    const [savedSkill] = (await pool.query(`SELECT id, name, industry, occupation, proficiency FROM learner_skill WHERE learner_id=$1 AND name=$2`, [first.userId, skillName])).rows;
    expect(savedSkill).toMatchObject({ name: skillName, industry: "Hospitality", occupation: "Guest services", proficiency: "capable" });

    const second = await register(emails[1], "Synthetic Passport Learner B");
    await second.page.goto("/dashboard/passport");
    await expect(second.page.getByRole("heading", { name: "Skills you have added" })).toBeVisible();
    await expect(second.page.getByText("No skills added yet.")).toBeVisible();
    await expect(second.page.getByText(skillName)).toHaveCount(0);

    await first.page.goto("/dashboard/passport");
    await first.page.locator("li").filter({ hasText: skillName }).getByRole("button", { name: `Remove ${skillName}` }).click();
    await expect.poll(async () => {
      const result = await pool.query(`SELECT count(*)::int AS count FROM learner_skill WHERE learner_id=$1 AND name=$2`, [first.userId, skillName]);
      return result.rows[0]?.count;
    }, { timeout: 20_000, intervals: [1_000, 2_000, 4_000] }).toBe(0);
    await first.page.reload();
    await expect(first.page.getByText(skillName)).toHaveCount(0);
  } finally {
    await Promise.allSettled(contexts.map((context) => context.close()));
    try {
      await pool.query(`DELETE FROM "user" WHERE email = ANY($1::text[])`, [emails]);
      const leftovers = await pool.query(`SELECT count(*)::int AS count FROM "user" WHERE email = ANY($1::text[])`, [emails]);
      if (leftovers.rows[0]?.count !== 0) throw new Error("Synthetic Passport accounts remain after cleanup.");
    } finally {
      await pool.end();
    }
  }
});
