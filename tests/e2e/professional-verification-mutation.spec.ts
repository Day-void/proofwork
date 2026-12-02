import { randomUUID } from "node:crypto";
import { Pool } from "@neondatabase/serverless";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";

const mutationsEnabled = process.env.PLAYWRIGHT_TEST_MUTATIONS === "1";
const baseUrl = process.env.PLAYWRIGHT_BASE_URL;
const testDatabaseUrl = process.env.TEST_DATABASE_URL_UNPOOLED?.trim().replace(/^(['"])(.*)\1$/, "$2");

test("organization verification is required before an employer listing can publish", async ({ browser }) => {
  test.skip(!mutationsEnabled, "Set PLAYWRIGHT_TEST_MUTATIONS=1 to enable the local disposable-branch journey.");
  test.setTimeout(180_000);
  const origin = baseUrl ? new URL(baseUrl) : undefined;
  if (!origin || !new Set(["localhost", "127.0.0.1", "::1"]).has(origin.hostname)) {
    throw new Error("Mutation E2E is restricted to a local app origin; no accounts were created.");
  }
  if (!testDatabaseUrl || !new URL(testDatabaseUrl).hostname.startsWith("ep-cool-fog-beasjboh.")) {
    throw new Error("Mutation E2E requires the proofwork-feature-test Neon branch; no accounts were created.");
  }

  const suffix = randomUUID();
  const employerEmail = `proofwork-verification-employer-${suffix}@example.invalid`;
  const adminEmail = `proofwork-verification-admin-${suffix}@example.invalid`;
  const organizationName = `Synthetic Verification Organization ${suffix.slice(0, 8)}`;
  const opportunityTitle = `Verification gate opportunity ${suffix.slice(0, 8)}`;
  const password = `Test-${randomUUID()}-Aa1!`;
  const pool = new Pool({ connectionString: testDatabaseUrl, max: 1 });
  let employerContext: BrowserContext | undefined;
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
    } finally { await context.close(); }
  }

  async function signIn(page: Page, email: string, path: string) {
    await page.goto("/login");
    await page.getByLabel("Email address").fill(email);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Continue to my workspace" }).click();
    await expect(page).toHaveURL(new RegExp(`${path}/?$`), { timeout: 30_000 });
  }

  try {
    await register(employerEmail, "Synthetic Verification Employer");
    await register(adminEmail, "Synthetic Verification Admin");
    const created = await pool.query(`select id,email from "user" where email=any($1::text[])`, [[employerEmail, adminEmail]]);
    const ids = new Map(created.rows.map((row) => [row.email as string, row.id as string]));
    const employerId = ids.get(employerEmail);
    const adminId = ids.get(adminEmail);
    expect(employerId && adminId).toBeTruthy();
    await pool.query(`update "user" set role=case id when $1 then 'employer' when $2 then 'admin' else role end,updated_at=now() where id=any($3::text[])`, [employerId, adminId, [employerId, adminId]]);

    employerContext = await browser.newContext();
    adminContext = await browser.newContext();
    const employerPage = await employerContext.newPage();
    const adminPage = await adminContext.newPage();
    await signIn(employerPage, employerEmail, "/employer");
    await signIn(adminPage, adminEmail, "/admin");

    await employerPage.goto("/employer/opportunities", { waitUntil: "domcontentloaded" });
    await employerPage.getByLabel("Title").fill(opportunityTitle);
    await employerPage.getByLabel("Industry").fill("Healthcare");
    await employerPage.getByLabel("Occupation").fill("Care assistant");
    await employerPage.getByLabel("Description").fill("Support a care team with clear handovers, accurate records, and respectful resident assistance.");
    await employerPage.getByLabel("Required skills").fill("Communication\nRecord keeping");
    await employerPage.getByLabel("Pay or compensation information").fill("Paid role; salary range shared during interview");
    await employerPage.getByRole("button", { name: "Submit for content review" }).click();
    await expect(employerPage).toHaveURL(/\/employer\/opportunities\?submitted=1$/, { timeout: 30_000 });

    await adminPage.goto("/admin/opportunities", { waitUntil: "domcontentloaded" });
    const listingCard = adminPage.locator("article").filter({ hasText: opportunityTitle });
    await expect(listingCard.getByText("Organization not verified", { exact: true })).toBeVisible();
    await expect(listingCard.getByRole("button", { name: "Approve listing" })).toBeDisabled();

    await employerPage.goto("/employer/verification", { waitUntil: "domcontentloaded" });
    await employerPage.getByLabel("Registered organization name").fill(organizationName);
    await employerPage.getByLabel("Country or jurisdiction").fill("Zimbabwe");
    await employerPage.getByLabel("Evidence link").fill(`https://example.org/registry/${suffix}`);
    await employerPage.getByLabel("Tell us what this evidence shows").fill("Synthetic registry evidence for an isolated test; this is not a real organization or document.");
    await employerPage.getByRole("button", { name: "Submit for review" }).click();
    await expect(employerPage).toHaveURL(/\/employer\/verification\?submitted=1$/, { timeout: 30_000 });

    await adminPage.goto("/admin/verifications", { waitUntil: "domcontentloaded" });
    const verificationCard = adminPage.locator("article").filter({ hasText: organizationName });
    await verificationCard.getByLabel("Reviewer note").fill("Synthetic evidence reviewed in the isolated test environment.");
    await verificationCard.getByRole("button", { name: "Approve verification" }).click();
    await expect(adminPage).toHaveURL(/\/admin\/verifications\?updated=1$/, { timeout: 30_000 });
    const [approved] = (await pool.query(`select status from professional_verification where user_id=$1 and kind='organization'`, [employerId])).rows;
    expect(approved?.status).toBe("approved");

    await adminPage.goto("/admin/opportunities", { waitUntil: "domcontentloaded" });
    await expect(listingCard.getByText("Organization verified", { exact: true })).toBeVisible();
    await expect(listingCard.getByRole("button", { name: "Approve listing" })).toBeEnabled();
    await listingCard.getByRole("button", { name: "Approve listing" }).click();
    await expect(adminPage).toHaveURL(/\/admin\/opportunities\?updated=1$/, { timeout: 30_000 });
    const [published] = (await pool.query(`select status from opportunity where employer_id=$1 and title=$2`, [employerId, opportunityTitle])).rows;
    expect(published?.status).toBe("published");
  } finally {
    await Promise.all([employerContext?.close(), adminContext?.close()]);
    try {
      const verificationRows = await pool.query(`select id from professional_verification where user_id in (select id from "user" where email=$1)`, [employerEmail]);
      const verificationIds = verificationRows.rows.map((row) => row.id as string);
      if (verificationIds.length) await pool.query(`delete from audit_log where target_type='professional_verification' and target_id=any($1::text[])`, [verificationIds]);
      const listings = await pool.query(`select id from opportunity where employer_id in (select id from "user" where email=$1) and title=$2`, [employerEmail, opportunityTitle]);
      const listingIds = listings.rows.map((row) => row.id as string);
      if (listingIds.length) await pool.query(`delete from audit_log where target_type='opportunity' and target_id=any($1::text[])`, [listingIds]);
      await pool.query(`delete from "user" where email=any($1::text[])`, [[employerEmail, adminEmail]]);
    } finally { await pool.end(); }
  }
});
