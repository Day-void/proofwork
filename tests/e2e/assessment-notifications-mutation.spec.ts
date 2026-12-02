import { createHash, randomUUID } from "node:crypto";
import { loadEnvConfig } from "@next/env";
import { Pool } from "@neondatabase/serverless";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";

loadEnvConfig(process.cwd());

const mutationsEnabled = process.env.PLAYWRIGHT_TEST_MUTATIONS === "1";
const baseUrl = process.env.PLAYWRIGHT_BASE_URL;
const testDatabaseUrl = (process.env.TEST_DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL_UNPOOLED)?.trim().replace(/^(['"])(.*)\1$/, "$2");

test("assessment review notifies recipients and report sharing is private, scoped, and revocable", async ({ browser }) => {
  test.skip(!mutationsEnabled, "Set PLAYWRIGHT_TEST_MUTATIONS=1 to enable this disposable-branch journey.");
  test.setTimeout(300_000);

  const origin = baseUrl ? new URL(baseUrl) : undefined;
  if (!origin || !new Set(["localhost", "127.0.0.1", "::1"]).has(origin.hostname)) {
    throw new Error("Assessment notification E2E is restricted to a local app origin; no accounts were created.");
  }
  if (!testDatabaseUrl || !new URL(testDatabaseUrl).hostname.startsWith("ep-cool-fog-beasjboh.")) {
    throw new Error("Assessment notification E2E requires proofwork-feature-test; no accounts were created.");
  }

  const suffix = randomUUID();
  const learnerEmail = `proofwork-assessment-learner-${suffix}@example.invalid`;
  const assessorEmail = `proofwork-assessment-assessor-${suffix}@example.invalid`;
  const adminEmail = `proofwork-assessment-admin-${suffix}@example.invalid`;
  const optedOutAdminEmail = `proofwork-assessment-admin-optout-${suffix}@example.invalid`;
  const outsiderEmail = `proofwork-assessment-outsider-${suffix}@example.invalid`;
  const roleTitle = `Synthetic review role ${suffix.slice(0, 8)}`;
  const rationale = "Synthetic assessment evidence supports the selected rating and is included only for this isolated test.";
  const adminNote = "Synthetic final decision rationale for the isolated assessment notification test.";
  const password = `Test-${randomUUID()}-Aa1!`;
  const ids = {
    role: randomUUID(), rubric: randomUUID(), criterion: randomUUID(), challenge: randomUUID(),
    project: randomUUID(), portfolio: randomUUID(), challengeSubmission: randomUUID(), qualification: randomUUID(), calibration: randomUUID(),
  };
  const pool = new Pool({ connectionString: testDatabaseUrl, max: 1 });
  const contexts: BrowserContext[] = [];
  let requestId: string | undefined;
  let shareId: string | undefined;
  let adminId: string | undefined;
  let previousAssessmentSetting: { value: string; updated_by: string | null; updated_at: Date } | undefined;
  let assessmentSettingChanged = false;
  let lastSignupRequestAt = 0;

  async function cleanStaleFixtures() {
    const learners = await pool.query(`SELECT id FROM "user" WHERE email LIKE 'proofwork-assessment-learner-%@example.invalid'`);
    const learnerIds = learners.rows.map((row) => row.id as string);
    if (learnerIds.length) {
      const requests = await pool.query(`SELECT id FROM verification_request WHERE learner_id=ANY($1::text[])`, [learnerIds]);
      const requestIds = requests.rows.map((row) => row.id as string);
      if (requestIds.length) {
        const shares = await pool.query(`SELECT id FROM verification_share WHERE request_id=ANY($1::text[])`, [requestIds]);
        const shareIds = shares.rows.map((row) => row.id as string);
        if (shareIds.length) await pool.query(`DELETE FROM audit_log WHERE target_id=ANY($1::text[])`, [shareIds]);
        await pool.query(`DELETE FROM audit_log WHERE target_id=ANY($1::text[])`, [requestIds]);
      }
      await pool.query(`DELETE FROM verification_request WHERE learner_id=ANY($1::text[])`, [learnerIds]);
      await pool.query(`DELETE FROM challenge_submission WHERE learner_id=ANY($1::text[])`, [learnerIds]);
    }
    const roles = await pool.query(`SELECT id FROM assessment_role WHERE slug IN (
      SELECT 'synthetic-' || split_part(split_part(email, 'proofwork-assessment-learner-', 2), '@', 1)
      FROM "user" WHERE email LIKE 'proofwork-assessment-learner-%@example.invalid'
    )`);
    await pool.query(`DELETE FROM platform_setting WHERE key='new_assessments_enabled' AND updated_by IN (
      SELECT id FROM "user" WHERE email LIKE 'proofwork-assessment-admin-%@example.invalid'
    )`);
    await pool.query(`DELETE FROM "user" WHERE email LIKE 'proofwork-assessment-%@example.invalid'`);
    if (roles.rowCount) await pool.query(`DELETE FROM assessment_role WHERE id=ANY($1::text[])`, [roles.rows.map((row) => row.id)]);
  }

  async function register(email: string, name: string) {
    const context = await browser.newContext();
    try {
      const page = await context.newPage();
      await page.goto("/register");
      await page.getByLabel("Email address").fill(email);
      await page.getByLabel("Your name").fill(name);
      await page.getByLabel("Password", { exact: true }).fill(password);
      const waitForSignupWindow = 11_000 - (Date.now() - lastSignupRequestAt);
      if (lastSignupRequestAt && waitForSignupWindow > 0) await page.waitForTimeout(waitForSignupWindow);
      lastSignupRequestAt = Date.now();
      await page.getByRole("button", { name: "Create my account" }).click();
      await expect(page).toHaveURL(/\/dashboard\/?$/, { timeout: 30_000 });
      const [account] = (await pool.query(`SELECT id FROM "user" WHERE email=$1 AND role='learner'`, [email])).rows;
      expect(account?.id).toBeTruthy();
      return account.id as string;
    } finally {
      await context.close();
    }
  }

  async function signIn(page: Page, email: string, path: string) {
    await page.goto("/login");
    await page.getByLabel("Email address").fill(email);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Continue to my workspace" }).click();
    await expect(page).toHaveURL(new RegExp(`${path}/?$`), { timeout: 30_000 });
  }

  try {
    await cleanStaleFixtures();
    const learnerId = await register(learnerEmail, `Synthetic Learner ${suffix.slice(0, 8)}`);
    const assessorId = await register(assessorEmail, `Synthetic Assessor ${suffix.slice(0, 8)}`);
    adminId = await register(adminEmail, `Synthetic Admin ${suffix.slice(0, 8)}`);
    const optedOutAdminId = await register(optedOutAdminEmail, `Synthetic Opt-out Admin ${suffix.slice(0, 8)}`);
    await pool.query(`UPDATE "user" SET role=CASE id WHEN $1 THEN 'assessor' WHEN $2 THEN 'admin' WHEN $3 THEN 'admin' ELSE role END,updated_at=now() WHERE id=ANY($4::text[])`, [assessorId, adminId, optedOutAdminId, [assessorId, adminId, optedOutAdminId]]);
    await pool.query(`INSERT INTO notification_preference (id,user_id,category,enabled) VALUES ($1,$2,'assessment',false)`, [randomUUID(), optedOutAdminId]);

    await pool.query(`INSERT INTO assessment_role (id,slug,title,target_level,description,active) VALUES ($1,$2,$3,'entry','A synthetic role for a private isolated notification test.',true)`, [ids.role, `synthetic-${suffix}`, roleTitle]);
    await pool.query(`INSERT INTO rubric_version (id,role_id,version,title,status,published_at) VALUES ($1,$2,1,'Synthetic notification rubric','published',now())`, [ids.rubric, ids.role]);
    await pool.query(`INSERT INTO rubric_criterion (id,rubric_version_id,criterion_key,title,description,evidence_guidance,developing_anchor,meets_anchor,strong_anchor,sort_order) VALUES ($1,$2,'evidence','Evidence use','Connect a decision to relevant supplied evidence.','Reference a concrete submitted artifact.','Evidence links are limited.','Evidence supports the decision.','Evidence is specific and well interpreted.',1)`, [ids.criterion, ids.rubric]);
    await pool.query(`INSERT INTO role_challenge (id,role_id,version,title,brief,acceptance_criteria,status,published_at) VALUES ($1,$2,1,'Synthetic challenge','Complete a bounded practice task using the supplied scenario.','Explain the decisions made and their evidence.','published',now())`, [ids.challenge, ids.role]);
    await pool.query(`INSERT INTO learner_project (id,learner_id,title,summary,skill_area) VALUES ($1,$2,'Synthetic portfolio project','A private example project for testing the assessment workflow.','Evidence use')`, [ids.project, learnerId]);
    await pool.query(`INSERT INTO project_submission (id,project_id,version,status,project_description,process,outcomes,submitted_at) VALUES ($1,$2,1,'submitted','Synthetic project description.','Synthetic process note.','Synthetic outcome note.',now())`, [ids.portfolio, ids.project]);
    await pool.query(`INSERT INTO challenge_submission (id,challenge_id,learner_id,version,response,status,submitted_at) VALUES ($1,$2,$3,1,'Synthetic challenge response with enough context for independent review.','submitted',now())`, [ids.challengeSubmission, ids.challenge, learnerId]);
    await pool.query(`INSERT INTO professional_verification (id,user_id,kind,subject_name,country,qualification_title,issuer_name,evidence_url,applicant_note,status,reviewed_by,reviewed_at) VALUES ($1,$2,'assessor','Synthetic assessor qualification','Zimbabwe','Test assessor credential','Synthetic issuer','https://example.org/synthetic-credential','Synthetic qualification evidence for an isolated test.','approved',$3,now())`, [ids.qualification, assessorId, adminId]);
    await pool.query(`INSERT INTO assessor_calibration (id,assessor_id,rubric_version_id,status,answers,reviewed_by,reviewed_at) VALUES ($1,$2,$3,'approved','[]'::jsonb,$4,now())`, [ids.calibration, assessorId, ids.rubric, adminId]);

    const [setting] = (await pool.query(`SELECT value,updated_by,updated_at FROM platform_setting WHERE key='new_assessments_enabled'`)).rows;
    if (setting) previousAssessmentSetting = setting as typeof previousAssessmentSetting;
    await pool.query(`INSERT INTO platform_setting (key,value,updated_by,updated_at) VALUES ('new_assessments_enabled','true',$1,now())
      ON CONFLICT (key) DO UPDATE SET value='true',updated_by=EXCLUDED.updated_by,updated_at=EXCLUDED.updated_at`, [adminId]);
    assessmentSettingChanged = true;

    const learnerContext = await browser.newContext();
    contexts.push(learnerContext);
    const learnerPage = await learnerContext.newPage();
    await signIn(learnerPage, learnerEmail, "/dashboard");
    await learnerPage.goto("/dashboard/assessment");
    const learnerAssessmentCard = learnerPage.locator("article").filter({ hasText: roleTitle });
    await learnerAssessmentCard.getByRole("button", { name: "Request human review" }).click();
    await expect(learnerPage).toHaveURL(/\/dashboard\/assessment\?requestSubmitted=1$/, { timeout: 30_000 });
    const [createdRequest] = (await pool.query(`SELECT id,status FROM verification_request WHERE learner_id=$1 AND role_id=$2`, [learnerId, ids.role])).rows;
    requestId = createdRequest?.id as string | undefined;
    expect(requestId).toBeTruthy();
    expect(createdRequest.status).toBe("submitted");
    const [requestNotice] = (await pool.query(`SELECT category,title,body,href FROM notification WHERE user_id=$1 AND dedupe_key=$2`, [adminId, `assessment-request:${requestId}:submitted`])).rows;
    expect(requestNotice).toMatchObject({ category: "assessment", title: "Assessment request submitted", href: "/admin/assessments" });
    expect(requestNotice.body).not.toContain(learnerEmail);
    const [optedOutRequestNotice] = (await pool.query(`SELECT id FROM notification WHERE user_id=$1 AND dedupe_key=$2`, [optedOutAdminId, `assessment-request:${requestId}:submitted`])).rows;
    expect(optedOutRequestNotice).toBeUndefined();

    const adminContext = await browser.newContext();
    contexts.push(adminContext);
    const adminPage = await adminContext.newPage();
    await signIn(adminPage, adminEmail, "/admin");
    await adminPage.goto("/admin/assessments");
    const assignmentCard = adminPage.locator("article").filter({ hasText: `Request ${requestId}` });
    await expect(assignmentCard).toBeVisible();
    await assignmentCard.getByLabel("Assign assessor").selectOption(assessorId);
    await assignmentCard.getByRole("button", { name: "Assign assessor" }).click();
    await expect(adminPage).toHaveURL(/\/admin\/assessments\?assigned=1$/, { timeout: 30_000 });

    const [review] = (await pool.query(`SELECT id,status,conflict_status FROM assessor_review WHERE request_id=$1 AND assessor_id=$2`, [requestId, assessorId])).rows;
    expect(review).toMatchObject({ status: "assigned", conflict_status: "pending" });
    const [assignmentNotice] = (await pool.query(`SELECT category,title,body,href FROM notification WHERE user_id=$1 AND dedupe_key=$2`, [assessorId, `assessment-assigned:${requestId}:${assessorId}`])).rows;
    expect(assignmentNotice).toMatchObject({ category: "assessment", title: "Assessment review assigned", href: "/assessor" });
    expect(assignmentNotice.body).not.toContain(learnerEmail);

    const assessorContext = await browser.newContext();
    contexts.push(assessorContext);
    const assessorPage = await assessorContext.newPage();
    await signIn(assessorPage, assessorEmail, "/assessor");
    const reviewCard = assessorPage.locator("article").filter({ hasText: `Request ${requestId}` });
    await reviewCard.getByRole("button", { name: "No conflict — continue" }).click();
    await expect(assessorPage).toHaveURL(/\/assessor\?disclosureRecorded=1$/, { timeout: 30_000 });
    await assessorPage.goto(`/assessor/reviews/${review.id}`);
    await assessorPage.locator(`input[name="rating:${ids.criterion}"][value="meets_expectations"]`).check();
    await assessorPage.locator(`select[name="evidence:${ids.criterion}"]`).selectOption("portfolio:narrative");
    await assessorPage.locator(`textarea[name="rationale:${ids.criterion}"]`).fill(rationale);
    await assessorPage.getByRole("button", { name: "Submit independent review" }).click();
    await expect(assessorPage).toHaveURL(/\/assessor\?reviewSubmitted=1$/, { timeout: 30_000 });
    const [reviewNotice] = (await pool.query(`SELECT category,title,body,href FROM notification WHERE user_id=$1 AND dedupe_key=$2`, [adminId, `assessment-review:${requestId}:${review.id}`])).rows;
    expect(reviewNotice).toMatchObject({ category: "assessment", title: "Assessor review submitted", href: "/admin/assessments" });
    expect(reviewNotice.body).not.toContain(rationale);
    const [optedOutReviewNotice] = (await pool.query(`SELECT id FROM notification WHERE user_id=$1 AND dedupe_key=$2`, [optedOutAdminId, `assessment-review:${requestId}:${review.id}`])).rows;
    expect(optedOutReviewNotice).toBeUndefined();

    await adminPage.goto("/admin/assessments");
    const decisionCard = adminPage.locator("article").filter({ hasText: `Request ${requestId}` });
    await decisionCard.getByLabel("Decision rationale").fill(adminNote);
    await decisionCard.getByRole("button", { name: "Approve" }).click();
    await expect(adminPage).toHaveURL(/\/admin\/assessments\?decisionSaved=1$/, { timeout: 30_000 });
    const [finalNotice] = (await pool.query(`SELECT category,title,body,href FROM notification WHERE user_id=$1 AND dedupe_key=$2`, [learnerId, `assessment-decision:${requestId}:in_review:approved`])).rows;
    expect(finalNotice).toMatchObject({ category: "assessment", title: "Assessment update", href: "/dashboard/assessment" });
    expect(finalNotice.body).not.toContain(adminNote);
    expect(finalNotice.body).not.toContain(rationale);
    const [finalStatus] = (await pool.query(`SELECT status FROM verification_request WHERE id=$1`, [requestId])).rows;
    expect(finalStatus.status).toBe("approved");

    const outsiderContext = await browser.newContext();
    contexts.push(outsiderContext);
    const outsiderPage = await outsiderContext.newPage();
    await register(outsiderEmail, `Synthetic Report Outsider ${suffix.slice(0, 8)}`);
    await signIn(outsiderPage, outsiderEmail, "/dashboard");
    const privateReportResponse = await outsiderPage.goto(`/dashboard/reports/${requestId}`);
    expect([200, 404]).toContain(privateReportResponse?.status());
    await expect(outsiderPage.getByRole("heading", { name: "That page has moved or does not exist" })).toBeVisible();
    await expect(outsiderPage.getByRole("heading", { name: roleTitle })).toHaveCount(0);
    await expect(outsiderPage.getByRole("heading", { name: `Synthetic Learner ${suffix.slice(0, 8)}` })).toHaveCount(0);

    await learnerPage.goto(`/dashboard/reports/${requestId}`);
    await expect(learnerPage.getByRole("heading", { name: roleTitle })).toBeVisible();
    await learnerPage.getByRole("button", { name: "Create share link" }).click();
    const shareLink = learnerPage.getByRole("status").getByRole("link");
    await expect(shareLink).toBeVisible({ timeout: 30_000 });
    const shareUrl = new URL((await shareLink.getAttribute("href"))!);
    expect(shareUrl.origin).toBe(origin.origin);
    const [emptyPath, verifyPath, token] = shareUrl.pathname.split("/");
    expect([emptyPath, verifyPath]).toEqual(["", "verify"]);
    expect(token).toMatch(/^[\da-f-]{68}$/i);
    const [shareRecord] = (await pool.query(`SELECT id,created_by,token_hash,revoked_at FROM verification_share WHERE request_id=$1`, [requestId])).rows;
    shareId = shareRecord?.id as string | undefined;
    expect(shareRecord).toMatchObject({
      created_by: learnerId,
      token_hash: createHash("sha256").update(token).digest("hex"),
      revoked_at: null,
    });
    const [shareCreatedAudit] = (await pool.query(`SELECT action FROM audit_log WHERE actor_id=$1 AND target_id=$2 AND action='verification_share_created'`, [learnerId, requestId])).rows;
    expect(shareCreatedAudit?.action).toBe("verification_share_created");

    const publicContext = await browser.newContext();
    contexts.push(publicContext);
    const publicPage = await publicContext.newPage();
    const publicResponse = await publicPage.goto(shareUrl.href);
    expect(publicResponse?.status()).toBe(200);
    await expect(publicPage.getByRole("heading", { name: `Synthetic Learner ${suffix.slice(0, 8)}` })).toBeVisible();
    await expect(publicPage.getByText("Evidence use", { exact: true })).toBeVisible();
    await expect(publicPage.getByText("Synthetic project description.", { exact: true })).toHaveCount(0);
    await expect(publicPage.getByText("Synthetic process note.", { exact: true })).toHaveCount(0);
    await expect(publicPage.getByText(rationale, { exact: true })).toHaveCount(0);
    await expect(publicPage.getByText(adminNote, { exact: true })).toHaveCount(0);
    await expect(publicPage.getByText(/omits private submission content, assessor notes, and evidence URLs/)).toBeVisible();

    await learnerPage.reload();
    const activeShareItem = learnerPage.getByRole("listitem").filter({ hasText: "Active link · created" });
    await expect(activeShareItem).toBeVisible();
    const revokeResponse = learnerPage.waitForResponse((response) =>
      response.request().method() === "POST" && response.url().includes(`/dashboard/reports/${requestId}`),
    );
    await activeShareItem.getByRole("button", { name: "Revoke" }).click();
    await revokeResponse;
    const [revokedShare] = (await pool.query(`SELECT revoked_at FROM verification_share WHERE id=$1`, [shareId])).rows;
    expect(revokedShare?.revoked_at).toBeTruthy();
    const [shareRevokedAudit] = (await pool.query(`SELECT action FROM audit_log WHERE actor_id=$1 AND target_id=$2 AND action='verification_share_revoked'`, [learnerId, shareId])).rows;
    expect(shareRevokedAudit?.action).toBe("verification_share_revoked");
    await learnerPage.reload();
    await expect(learnerPage.getByRole("listitem").filter({ hasText: "Revoked · created" })).toBeVisible();
    const revokedResponse = await publicPage.reload();
    expect([200, 404]).toContain(revokedResponse?.status());
    await expect(publicPage.getByRole("heading", { name: "That page has moved or does not exist" })).toBeVisible();
    await expect(publicPage.getByRole("heading", { name: `Synthetic Learner ${suffix.slice(0, 8)}` })).toHaveCount(0);
  } finally {
    await Promise.allSettled(contexts.map((context) => context.close()));
    try {
      if (assessmentSettingChanged) {
        if (previousAssessmentSetting) {
          await pool.query(`UPDATE platform_setting SET value=$1,updated_by=$2,updated_at=$3 WHERE key='new_assessments_enabled'`, [previousAssessmentSetting.value, previousAssessmentSetting.updated_by, previousAssessmentSetting.updated_at]);
        } else {
          await pool.query(`DELETE FROM platform_setting WHERE key='new_assessments_enabled' AND updated_by=$1`, [adminId]);
        }
      }
      if (requestId) {
        const shares = await pool.query(`SELECT id FROM verification_share WHERE request_id=$1`, [requestId]);
        const shareIds = shares.rows.map((row) => row.id as string);
        if (shareIds.length) await pool.query(`DELETE FROM audit_log WHERE target_id=ANY($1::text[])`, [shareIds]);
        await pool.query(`DELETE FROM audit_log WHERE target_id=$1`, [requestId]);
        await pool.query(`DELETE FROM verification_request WHERE id=$1`, [requestId]);
      }
      await pool.query(`DELETE FROM challenge_submission WHERE id=$1`, [ids.challengeSubmission]);
      await pool.query(`DELETE FROM "user" WHERE email=ANY($1::text[])`, [[learnerEmail, assessorEmail, adminEmail, optedOutAdminEmail, outsiderEmail]]);
      await pool.query(`DELETE FROM assessment_role WHERE id=$1`, [ids.role]);
      const leftovers = await pool.query(`SELECT count(*)::int AS count FROM "user" WHERE email=ANY($1::text[])`, [[learnerEmail, assessorEmail, adminEmail, optedOutAdminEmail, outsiderEmail]]);
      if (leftovers.rows[0]?.count !== 0) throw new Error("Synthetic assessment notification accounts remain after cleanup.");
      if (shareId) {
        const shareLeftovers = await pool.query(`SELECT count(*)::int AS count FROM verification_share WHERE id=$1`, [shareId]);
        if (shareLeftovers.rows[0]?.count !== 0) throw new Error("Synthetic report share remains after cleanup.");
      }
      if (requestId) {
        const shareLeftovers = await pool.query(`SELECT count(*)::int AS count FROM verification_share WHERE request_id=$1`, [requestId]);
        if (shareLeftovers.rows[0]?.count !== 0) throw new Error("A synthetic report share remains after cleanup.");
      }
    } finally {
      await pool.end();
    }
  }
});
