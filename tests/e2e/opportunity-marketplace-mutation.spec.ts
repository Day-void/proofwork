import { randomUUID } from "node:crypto";
import { Pool } from "@neondatabase/serverless";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";

test.describe.configure({ mode: "serial" });

const mutationsEnabled = process.env.PLAYWRIGHT_TEST_MUTATIONS === "1";
const baseUrl = process.env.PLAYWRIGHT_BASE_URL;
const testDatabaseUrl = process.env.TEST_DATABASE_URL_UNPOOLED?.trim().replace(/^(['"])(.*)\1$/, "$2");

test("opportunity review, application, and employer progression work end to end", async ({ browser }) => {
  test.skip(!mutationsEnabled, "Set PLAYWRIGHT_TEST_MUTATIONS=1 to enable the local disposable-branch journey.");
  test.setTimeout(300_000);

  const hostname = baseUrl ? new URL(baseUrl).hostname : "";
  if (!new Set(["localhost", "127.0.0.1", "::1"]).has(hostname)) {
    throw new Error("Mutation E2E is restricted to a local app origin; no accounts were created.");
  }
  if (!testDatabaseUrl) throw new Error("TEST_DATABASE_URL_UNPOOLED is required; no accounts were created.");
  if (!new URL(testDatabaseUrl).hostname.startsWith("ep-cool-fog-beasjboh.")) {
    throw new Error("Mutation E2E is restricted to the proofwork-feature-test Neon branch; no accounts were created.");
  }

  const suffix = randomUUID();
  const employerEmail = `proofwork-opportunity-employer-${suffix}@example.invalid`;
  const learnerEmail = `proofwork-opportunity-learner-${suffix}@example.invalid`;
  const adminEmail = `proofwork-opportunity-admin-${suffix}@example.invalid`;
  const password = `Test-${randomUUID()}-Aa1!`;
  const title = `E2E opportunity ${suffix.slice(0, 8)}`;
  const organizationName = `Synthetic E2E Organization ${suffix.slice(0, 8)}`;
  const pool = new Pool({ connectionString: testDatabaseUrl, max: 1 });
  let employerContext: BrowserContext | undefined;
  let learnerContext: BrowserContext | undefined;
  let adminContext: BrowserContext | undefined;

  async function register(email: string, name: string) {
    const context = await browser.newContext();
    try {
      const page = await context.newPage();
      await page.goto("/register");
      await page.getByLabel("Email address").fill(email);
      await page.getByLabel("Your name").fill(name);
      await page.getByLabel("Password", { exact: true }).fill(password);
      await page.getByRole("button", { name: "Create my account" }).click();
      await expect(page).toHaveURL(/\/dashboard\/?$/, { timeout: 30_000 });
    } finally {
      await context.close();
    }
  }

  async function signIn(page: Page, email: string, expectedPath: string) {
    await page.goto("/login");
    await page.getByLabel("Email address").fill(email);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Continue to my workspace" }).click();
    await expect(page).toHaveURL(new RegExp(`${expectedPath}/?$`), { timeout: 30_000 });
  }

  try {
    await register(employerEmail, "Synthetic Opportunity Employer");
    await register(learnerEmail, "Synthetic Opportunity Learner");
    await register(adminEmail, "Synthetic Opportunity Admin");
    const users = await pool.query(`select id,email from "user" where email = any($1::text[])`, [[employerEmail, learnerEmail, adminEmail]]);
    const ids = new Map(users.rows.map((row) => [row.email as string, row.id as string]));
    const employerId = ids.get(employerEmail);
    const learnerId = ids.get(learnerEmail);
    const adminId = ids.get(adminEmail);
    expect(employerId && learnerId && adminId).toBeTruthy();
    await pool.query(`update "user" set role = case id when $1 then 'employer' when $2 then 'admin' else role end, updated_at = now() where id = any($3::text[])`, [employerId, adminId, [employerId, learnerId, adminId]]);

    employerContext = await browser.newContext();
    learnerContext = await browser.newContext();
    adminContext = await browser.newContext();
    const employerPage = await employerContext.newPage();
    const learnerPage = await learnerContext.newPage();
    const adminPage = await adminContext.newPage();
    await signIn(employerPage, employerEmail, "/employer");
    await signIn(learnerPage, learnerEmail, "/dashboard");
    await signIn(adminPage, adminEmail, "/admin");

    await employerPage.goto("/employer/verification");
    await employerPage.getByLabel("Registered organization name").fill(organizationName);
    await employerPage.getByLabel("Country or jurisdiction").fill("Zimbabwe");
    await employerPage.getByLabel("Evidence link").fill(`https://example.org/registry/${suffix}`);
    await employerPage.getByLabel("Tell us what this evidence shows").fill("Synthetic registry evidence for the isolated automated verification workflow; no real organization or document is used.");
    await employerPage.getByRole("button", { name: "Submit for review" }).click();
    await expect(employerPage).toHaveURL(/\/employer\/verification\?submitted=1$/, { timeout: 30_000 });
    await adminPage.goto("/admin/verifications");
    const organizationCase = adminPage.locator("article").filter({ hasText: organizationName });
    await expect(organizationCase).toBeVisible();
    await organizationCase.getByLabel("Reviewer note").fill("Synthetic registry evidence reviewed in the isolated E2E flow.");
    await organizationCase.getByRole("button", { name: "Approve verification" }).click();
    await expect(adminPage).toHaveURL(/\/admin\/verifications\?updated=1$/, { timeout: 30_000 });
    const [approvedOrganization] = (await pool.query(`select verification.status from professional_verification verification join "user" applicant on applicant.id=verification.user_id where applicant.email=$1 and verification.kind='organization' and verification.subject_name=$2`, [employerEmail, organizationName])).rows;
    expect(approvedOrganization?.status).toBe("approved");

    await employerPage.goto("/employer/opportunities", { waitUntil: "domcontentloaded", timeout: 60_000 });
    await employerPage.getByLabel("Title").fill(title);
    await employerPage.getByLabel("Industry").fill("Healthcare");
    await employerPage.getByLabel("Occupation").fill("Care assistant");
    await employerPage.getByLabel("Description").fill("Support a care team with day-to-day resident assistance, clear handovers, and accurate records. Work with colleagues to keep routines safe and consistent.");
    await employerPage.getByLabel("Required skills").fill("Communication\nRecord keeping");
    await employerPage.getByLabel("Pay or compensation information").fill("Paid role; salary range shared during interview");
    await employerPage.getByRole("button", { name: "Submit for content review" }).click();
    await expect(employerPage).toHaveURL(/\/employer\/opportunities\?submitted=1$/, { timeout: 30_000 });
    await expect(employerPage.getByRole("status")).toContainText("Sent for review");
    await expect(employerPage.getByText("pending review", { exact: false })).toBeVisible();

    await adminPage.goto("/admin/opportunities");
    await expect(adminPage.getByRole("heading", { name: title })).toBeVisible();
    await expect(adminPage.getByText("Organization verified", { exact: true })).toBeVisible();
    await adminPage.getByLabel("Review note (optional)").fill("Synthetic listing reviewed for the automated workflow.");
    await adminPage.getByRole("button", { name: "Approve listing" }).click();
    await expect(adminPage).toHaveURL(/\/admin\/opportunities\?updated=1$/, { timeout: 30_000 });
    await expect(adminPage.getByRole("heading", { name: "No listings awaiting review" })).toBeVisible();

    await learnerPage.goto("/dashboard/opportunities");
    await expect(learnerPage.getByRole("heading", { name: title })).toBeVisible();
    await learnerPage.getByText("Apply to this opportunity").click();
    await learnerPage.getByLabel("Tell the employer why this opportunity interests you").fill("I am interested in supporting a care team and bring careful record keeping, clear handovers, and a reliable approach to working with colleagues.");
    await learnerPage.getByRole("button", { name: "Submit application" }).click();
    await expect(learnerPage).toHaveURL(/\/dashboard\/opportunities\?applied=1$/, { timeout: 30_000 });
    await expect(learnerPage.getByRole("status")).toContainText("Application submitted");

    await employerPage.goto("/employer/opportunities");
    await expect(employerPage.getByText("Synthetic Opportunity Learner", { exact: true })).toBeVisible();
    await employerPage.getByRole("button", { name: "Mark in review" }).click();
    await expect(employerPage).toHaveURL(/applicationUpdated=1$/, { timeout: 30_000 });
    await expect(employerPage.getByText("under review", { exact: true })).toBeVisible();
    await employerPage.getByRole("button", { name: "Invite to interview" }).click();
    await expect.poll(async () => {
      const result = await pool.query(
        `select application.status from opportunity_application application join opportunity listing on listing.id=application.opportunity_id where listing.employer_id=$1 and listing.title=$2 and application.candidate_id=$3`,
        [employerId, title, learnerId],
      );
      return result.rows[0]?.status;
    }, { timeout: 30_000 }).toBe("interview");
    await employerPage.reload();
    await expect(employerPage.getByText("interview", { exact: true })).toBeVisible();

    await learnerPage.goto("/dashboard/opportunities");
    await expect(learnerPage.getByRole("listitem").filter({ hasText: title }).getByText("interview", { exact: true })).toBeVisible();
    const records = await pool.query(`select listing.status as listing_status, application.status as application_status from opportunity listing join opportunity_application application on application.opportunity_id=listing.id where listing.employer_id=$1 and listing.title=$2 and application.candidate_id=$3`, [employerId, title, learnerId]);
    expect(records.rows).toEqual([{ listing_status: "published", application_status: "interview" }]);
  } finally {
    await Promise.all([employerContext?.close(), learnerContext?.close(), adminContext?.close()]);
    try {
      const verificationCases = await pool.query(`select id from professional_verification where user_id in (select id from "user" where email=$1)`, [employerEmail]);
      const verificationIds = verificationCases.rows.map((row) => row.id as string);
      if (verificationIds.length) await pool.query(`delete from audit_log where target_type='professional_verification' and target_id=any($1::text[])`, [verificationIds]);
      const target = await pool.query(`select id from opportunity where employer_id in (select id from "user" where email = $1) and title=$2`, [employerEmail, title]);
      const listingIds = target.rows.map((row) => row.id as string);
      if (listingIds.length) {
        const apps = await pool.query(`select id from opportunity_application where opportunity_id = any($1::text[])`, [listingIds]);
        const appIds = apps.rows.map((row) => row.id as string);
        if (appIds.length) await pool.query(`delete from audit_log where target_type='opportunity_application' and target_id=any($1::text[])`, [appIds]);
        await pool.query(`delete from audit_log where target_type='opportunity' and target_id=any($1::text[])`, [listingIds]);
      }
      await pool.query(`delete from "user" where email = any($1::text[])`, [[employerEmail, learnerEmail, adminEmail]]);
    } finally {
      await pool.end();
    }
  }
});
