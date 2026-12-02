import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Pool } from "@neondatabase/serverless";
import nextEnv from "@next/env";

nextEnv.loadEnvConfig(process.cwd());

const rawTestDatabaseUrl = (process.env.TEST_DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL_UNPOOLED)?.trim();
const testDatabaseUrl = rawTestDatabaseUrl?.replace(/^(['"])(.*)\1$/, "$2") || undefined;
if (testDatabaseUrl && !new URL(testDatabaseUrl).hostname.startsWith("ep-cool-fog-beasjboh.")) {
  throw new Error("Integration tests are restricted to the proofwork-feature-test Neon branch; no database records were created.");
}

test("Neon workspace access and employer task schema supports the intended lifecycle", {
  skip: !testDatabaseUrl,
}, async () => {
  let pool;
  let client;
  const employerId = randomUUID();
  const learnerId = randomUUID();
  const opportunityId = randomUUID();
  const applicationId = randomUUID();
  const requestId = randomUUID();
  const taskId = randomUUID();
  const approvalRequestId = randomUUID();
  const organizationVerificationId = randomUUID();
  const resubmittedVerificationId = randomUUID();
  const assessorVerificationId = randomUUID();
  const conversationId = randomUUID();
  const messageId = randomUUID();
  const reportId = randomUUID();
  const industryId = randomUUID();
  const occupationId = randomUUID();
  const skillCategoryId = randomUUID();
  const skillId = randomUUID();
  const occupationSkillId = randomUUID();

  try {
    try {
      pool = new Pool({ connectionString: testDatabaseUrl, max: 1 });
      client = await pool.connect();
    } catch {
      throw new Error("Could not connect to TEST_DATABASE_URL_UNPOOLED. Check that it is a valid, unquoted test-branch URL; connection details are suppressed.");
    }
    await client.query("BEGIN");
    await client.query(
      `INSERT INTO "user" (id, name, email, role) VALUES ($1, 'Integration employer', $2, 'employer'), ($3, 'Integration learner', $4, 'learner')`,
      [employerId, `${employerId}@proofwork-test.invalid`, learnerId, `${learnerId}@proofwork-test.invalid`],
    );
    await client.query(`INSERT INTO taxonomy_term (id,kind,slug,label,created_by) VALUES ($1,'industry',$2,'Synthetic Industry',$3)`,
      [industryId, `synthetic-industry-${industryId}`, employerId]);
    await client.query(`INSERT INTO taxonomy_term (id,kind,parent_id,slug,label,created_by) VALUES ($1,'occupation',$2,$3,'Synthetic Occupation',$4)`,
      [occupationId, industryId, `synthetic-occupation-${occupationId}`, employerId]);
    await client.query(`INSERT INTO taxonomy_term (id,kind,slug,label,created_by) VALUES ($1,'skill_category',$2,'Synthetic Skill Category',$3)`,
      [skillCategoryId, `synthetic-skill-category-${skillCategoryId}`, employerId]);
    await client.query(`INSERT INTO taxonomy_term (id,kind,parent_id,slug,label,created_by) VALUES ($1,'skill',$2,$3,'Synthetic Skill',$4)`,
      [skillId, skillCategoryId, `synthetic-skill-${skillId}`, employerId]);
    await client.query(`INSERT INTO taxonomy_occupation_skill (id,occupation_id,skill_id,suggested_proficiency,created_by) VALUES ($1,$2,$3,'capable',$4)`,
      [occupationSkillId, occupationId, skillId, employerId]);
    const taxonomyLink = await client.query(`SELECT occupation.label AS occupation, skill.label AS skill, mapping.suggested_proficiency
      FROM taxonomy_occupation_skill mapping
      JOIN taxonomy_term occupation ON occupation.id=mapping.occupation_id
      JOIN taxonomy_term skill ON skill.id=mapping.skill_id
      WHERE mapping.id=$1`, [occupationSkillId]);
    assert.deepEqual(taxonomyLink.rows, [{ occupation: "Synthetic Occupation", skill: "Synthetic Skill", suggested_proficiency: "capable" }],
      "occupation-skill links should retain the editorial suggested level");
    await client.query("SAVEPOINT duplicate_taxonomy_mapping");
    await assert.rejects(client.query(`INSERT INTO taxonomy_occupation_skill (id,occupation_id,skill_id) VALUES ($1,$2,$3)`,
      [randomUUID(), occupationId, skillId]), /taxonomy_occupation_skill_unique/, "an occupation and skill pair should only have one retained mapping");
    await client.query("ROLLBACK TO SAVEPOINT duplicate_taxonomy_mapping");
    await client.query("SAVEPOINT invalid_taxonomy_kind");
    await assert.rejects(client.query(`INSERT INTO taxonomy_term (id,kind,slug,label) VALUES ($1,'credential',$2,'Invalid Term')`,
      [randomUUID(), `invalid-taxonomy-${randomUUID()}`]), /taxonomy_term_kind_check/, "database should reject unknown taxonomy kinds");
    await client.query("ROLLBACK TO SAVEPOINT invalid_taxonomy_kind");
    await client.query(`INSERT INTO learner_profile (id,user_id,allow_peer_messages) VALUES ($1,$2,false)`, [randomUUID(), learnerId]);
    const [privateByDefault] = (await client.query(`SELECT allow_peer_messages FROM learner_profile WHERE user_id=$1`, [learnerId])).rows;
    assert.equal(privateByDefault.allow_peer_messages, false, "peer messaging must default to opt-out");
    await client.query(`INSERT INTO conversation (id,kind,reference_id,pair_key,created_by) VALUES ($1,'task',$2,$3,$4)`, [conversationId, taskId, `integration:${conversationId}`, employerId]);
    await client.query(`INSERT INTO conversation_participant (id,conversation_id,user_id) VALUES ($1,$2,$3),($4,$2,$5)`, [randomUUID(), conversationId, employerId, randomUUID(), learnerId]);
    await client.query(`INSERT INTO direct_message (id,conversation_id,sender_id,body) VALUES ($1,$2,$3,'Synthetic integration message for a private thread.')`, [messageId, conversationId, employerId]);
    const privateHistory = await client.query(`SELECT body FROM direct_message m JOIN conversation_participant p ON p.conversation_id=m.conversation_id WHERE m.conversation_id=$1 AND p.user_id=$2`, [conversationId, learnerId]);
    assert.equal(privateHistory.rowCount, 1, "a conversation participant can read the thread");
    await client.query(`INSERT INTO message_report (id,message_id,reporter_id,reason) VALUES ($1,$2,$3,'Synthetic report reason with sufficient detail.')`, [reportId, messageId, learnerId]);
    await client.query(`INSERT INTO user_block (id,blocker_id,blocked_id) VALUES ($1,$2,$3)`, [randomUUID(), learnerId, employerId]);
    const [privateBlock] = (await client.query(`SELECT count(*)::int AS count FROM user_block WHERE blocker_id=$1 AND blocked_id=$2`, [learnerId, employerId])).rows;
    assert.equal(privateBlock.count, 1, "a participant can persist a scoped block");
    await client.query("SAVEPOINT duplicate_message_report");
    await assert.rejects(client.query(`INSERT INTO message_report (id,message_id,reporter_id,reason) VALUES ($1,$2,$3,'Duplicate synthetic report with enough detail.')`, [randomUUID(), messageId, learnerId]), /message_reporter_unique/, "a participant may report the same message once");
    await client.query("ROLLBACK TO SAVEPOINT duplicate_message_report");

    await client.query(`INSERT INTO professional_verification
      (id,user_id,kind,subject_name,country,evidence_url,applicant_note)
      VALUES ($1,$2,'organization','Synthetic Employer','Zimbabwe','https://example.org/registry','Synthetic organization verification evidence for isolated integration testing.')`,
    [organizationVerificationId, employerId]);
    await client.query("SAVEPOINT duplicate_professional_verification");
    await assert.rejects(client.query(`INSERT INTO professional_verification
      (id,user_id,kind,subject_name,country,evidence_url,applicant_note)
      VALUES ($1,$2,'organization','Duplicate Employer','Zimbabwe','https://example.org/registry','Synthetic duplicate verification case for isolated testing.')`,
    [randomUUID(), employerId]), /professional_verification_active_user_kind_unique/, "only one active verification per owner and kind should be allowed");
    await client.query("ROLLBACK TO SAVEPOINT duplicate_professional_verification");
    await client.query(`UPDATE professional_verification SET status='rejected',review_note='Please provide a public registry reference.',reviewed_by=$2,reviewed_at=now() WHERE id=$1`, [organizationVerificationId, learnerId]);
    await client.query(`INSERT INTO professional_verification
      (id,user_id,kind,subject_name,country,qualification_title,issuer_name,evidence_url,applicant_note)
      VALUES ($1,$2,'organization','Synthetic Employer','Zimbabwe','', '', 'https://example.org/registry','A resubmitted organization case after a recorded rejection.')`,
    [resubmittedVerificationId, employerId]);
    await client.query(`INSERT INTO professional_verification
      (id,user_id,kind,subject_name,country,qualification_title,issuer_name,evidence_url,applicant_note)
      VALUES ($1,$2,'assessor','Synthetic Assessor','Zimbabwe','Qualified Reviewer','Synthetic Council','https://example.org/credential','A test qualification issued by a synthetic professional council.')`,
    [assessorVerificationId, learnerId]);
    const activeCases = await client.query(`SELECT kind,status FROM professional_verification WHERE id = ANY($1::text[]) ORDER BY kind,status`, [[organizationVerificationId, resubmittedVerificationId, assessorVerificationId]]);
    assert.deepEqual(activeCases.rows, [{ kind: "assessor", status: "pending" }, { kind: "organization", status: "pending" }, { kind: "organization", status: "rejected" }], "rejected cases remain auditable while an applicant can resubmit");
    await client.query("SAVEPOINT invalid_verification_status");
    await assert.rejects(client.query(`UPDATE professional_verification SET status='verified' WHERE id=$1`, [assessorVerificationId]), /professional_verification_status_check/, "invalid verification state must be rejected");
    await client.query("ROLLBACK TO SAVEPOINT invalid_verification_status");

    const firstRequest = await client.query(
      `INSERT INTO workspace_access_request (id, user_id, requested_role, reason)
       VALUES ($1, $2, 'employer', 'Integration test request for employer workspace')
       ON CONFLICT DO NOTHING RETURNING id`,
      [requestId, learnerId],
    );
    assert.equal(firstRequest.rowCount, 1, "first pending request should be inserted");
    const wrongApplicantRequest = await client.query(
      `INSERT INTO workspace_access_request (id, user_id, requested_role, reason)
       VALUES ($1, $2, 'assessor', 'A separate test request from the wrong account')
       ON CONFLICT DO NOTHING RETURNING id`,
      [randomUUID(), employerId],
    );
    assert.equal(wrongApplicantRequest.rowCount, 1, "a different account may request its own workspace");
    const duplicateRequest = await client.query(
      `INSERT INTO workspace_access_request (id, user_id, requested_role, reason)
       VALUES ($1, $2, 'employer', 'Duplicate integration request for employer workspace')
       ON CONFLICT DO NOTHING RETURNING id`,
      [randomUUID(), learnerId],
    );
    assert.equal(duplicateRequest.rowCount, 0, "duplicate pending request should be ignored");

    await client.query(`UPDATE workspace_access_request SET status = 'declined' WHERE id = $1`, [requestId]);
    const resubmittedRequest = await client.query(
      `INSERT INTO workspace_access_request (id, user_id, requested_role, reason)
       VALUES ($1, $2, 'employer', 'A new integration request after decline') RETURNING id`,
      [randomUUID(), learnerId],
    );
    assert.equal(resubmittedRequest.rowCount, 1, "declined applicant should be able to request again");

    await client.query("SAVEPOINT invalid_role");
    await assert.rejects(client.query(
      `INSERT INTO workspace_access_request (id, user_id, requested_role, reason)
       VALUES ($1, $2, 'admin', 'Invalid integration role')`, [randomUUID(), learnerId],
    ), /workspace_access_request_role_check/, "database constraint should reject public admin requests");
    await client.query("ROLLBACK TO SAVEPOINT invalid_role");

    await client.query(
      `INSERT INTO employer_task (id, employer_id, learner_id, title, skill_area, instructions, criteria)
       VALUES ($1, $2, $3, 'Integration task', 'Testing', 'Describe a small test approach in at least a few sentences.', 'Explain correctness and edge cases.')`,
      [taskId, employerId, learnerId],
    );
    const accepted = await client.query(
      `UPDATE employer_task SET status = 'accepted' WHERE id = $1 AND learner_id = $2 AND status = 'invited' RETURNING id`,
      [taskId, learnerId],
    );
    assert.equal(accepted.rowCount, 1, "learner should accept an invitation");
    const wrongLearnerUpdate = await client.query(
      `UPDATE employer_task SET status = 'declined' WHERE id = $1 AND learner_id = $2 AND status = 'invited' RETURNING id`,
      [taskId, employerId],
    );
    assert.equal(wrongLearnerUpdate.rowCount, 0, "a different account cannot accept or decline the learner's task");
    const staleAccept = await client.query(
      `UPDATE employer_task SET status = 'accepted' WHERE id = $1 AND learner_id = $2 AND status = 'invited' RETURNING id`,
      [taskId, learnerId],
    );
    assert.equal(staleAccept.rowCount, 0, "a stale invitation update should not change the task");
    const submitted = await client.query(
      `UPDATE employer_task SET status = 'submitted', learner_response = 'Integration response with sufficient detail.'
       WHERE id = $1 AND learner_id = $2 AND status = 'accepted' RETURNING id`,
      [taskId, learnerId],
    );
    assert.equal(submitted.rowCount, 1, "accepted task should accept a learner response");
    const wrongEmployerReview = await client.query(
      `UPDATE employer_task SET status = 'reviewed', employer_feedback = 'Unauthorized feedback'
       WHERE id = $1 AND employer_id = $2 AND status = 'submitted' RETURNING id`,
      [taskId, learnerId],
    );
    assert.equal(wrongEmployerReview.rowCount, 0, "only the inviting employer can review a learner's response");
    const reviewed = await client.query(
      `UPDATE employer_task SET status = 'reviewed', employer_feedback = 'Clear and useful integration feedback.'
       WHERE id = $1 AND employer_id = $2 AND status = 'submitted' RETURNING id`,
      [taskId, employerId],
    );
    assert.equal(reviewed.rowCount, 1, "inviting employer should be able to review submitted work");

    await client.query(
      `INSERT INTO opportunity (id, employer_id, title, description, industry, occupation, type, work_mode, compensation, required_skills, mandatory_requirements, status)
       VALUES ($1, $2, 'Integration opportunity', 'A synthetic listing with clear duties, expectations, and compensation.', 'Healthcare', 'Care assistant', 'permanent', 'onsite', 'Paid position', '["communication"]', '', 'pending_review')`,
      [opportunityId, employerId],
    );
    const hiddenBeforeReview = await client.query(`SELECT id FROM opportunity WHERE id = $1 AND status = 'published'`, [opportunityId]);
    assert.equal(hiddenBeforeReview.rowCount, 0, "pending listings must not be visible as published opportunities");
    const published = await client.query(`UPDATE opportunity SET status = 'published' WHERE id = $1 AND status = 'pending_review' RETURNING id`, [opportunityId]);
    assert.equal(published.rowCount, 1, "reviewed listing should publish");
    await client.query(`INSERT INTO opportunity_application (id, opportunity_id, candidate_id, statement) VALUES ($1, $2, $3, 'A synthetic application statement with enough context for review.')`, [applicationId, opportunityId, learnerId]);
    const duplicateApplication = await client.query(`INSERT INTO opportunity_application (id, opportunity_id, candidate_id, statement) VALUES ($1, $2, $3, 'Duplicate synthetic application statement.') ON CONFLICT DO NOTHING RETURNING id`, [randomUUID(), opportunityId, learnerId]);
    assert.equal(duplicateApplication.rowCount, 0, "candidate should have at most one application per opportunity");
    const reviewedApplication = await client.query(`UPDATE opportunity_application SET status = 'under_review' WHERE id = $1 AND status = 'submitted' RETURNING id`, [applicationId]);
    assert.equal(reviewedApplication.rowCount, 1, "employer should advance a submitted application to review");

    const learnerNotificationId = randomUUID();
    const employerNotificationId = randomUUID();
    const learnerNotification = await client.query(`
      INSERT INTO notification (id,user_id,category,title,body,href,dedupe_key)
      VALUES ($1,$2,'application','Application update','The employer reviewed your application.','/dashboard/opportunities',$3)
      ON CONFLICT (user_id,dedupe_key) DO NOTHING RETURNING id
    `, [learnerNotificationId, learnerId, `application:${applicationId}:under_review`]);
    assert.equal(learnerNotification.rowCount, 1, "a notification should be stored for its intended learner");
    const duplicateNotification = await client.query(`
      INSERT INTO notification (id,user_id,category,title,body,href,dedupe_key)
      VALUES ($1,$2,'application','Application update','Duplicate test event.','/dashboard/opportunities',$3)
      ON CONFLICT (user_id,dedupe_key) DO NOTHING RETURNING id
    `, [randomUUID(), learnerId, `application:${applicationId}:under_review`]);
    assert.equal(duplicateNotification.rowCount, 0, "a domain event should not create duplicate notifications for the same user");
    await client.query(`INSERT INTO notification (id,user_id,category,title,body,href,dedupe_key) VALUES ($1,$2,'application','New application','A learner applied.','/employer/opportunities',$3)`,
      [employerNotificationId, employerId, `application:${applicationId}:submitted`]);
    const learnerInbox = await client.query(`SELECT id FROM notification WHERE user_id=$1`, [learnerId]);
    const employerInbox = await client.query(`SELECT id FROM notification WHERE user_id=$1`, [employerId]);
    assert.deepEqual(learnerInbox.rows.map((row) => row.id), [learnerNotificationId], "each inbox should only return notifications belonging to that account");
    assert.deepEqual(employerInbox.rows.map((row) => row.id), [employerNotificationId], "notification ownership should isolate another account's inbox");
    await client.query(`INSERT INTO notification_preference (id,user_id,category,enabled) VALUES ($1,$2,'application',false),($3,$4,'application',true)`,
      [randomUUID(), learnerId, randomUUID(), employerId]);
    const [learnerPreference] = (await client.query(`SELECT enabled FROM notification_preference WHERE user_id=$1 AND category='application'`, [learnerId])).rows;
    const [employerPreference] = (await client.query(`SELECT enabled FROM notification_preference WHERE user_id=$1 AND category='application'`, [employerId])).rows;
    assert.equal(learnerPreference.enabled, false, "a user can turn off a non-critical notification category");
    assert.equal(employerPreference.enabled, true, "notification preferences are isolated to the account that set them");
    await client.query("SAVEPOINT invalid_notification_link");
    await assert.rejects(client.query(`INSERT INTO notification (id,user_id,category,title,body,href,dedupe_key) VALUES ($1,$2,'account','Unsafe link','External link.','https://example.com','unsafe-link')`,
      [randomUUID(), learnerId]), /notification_href_internal_check/, "database should reject notification links that leave ProofWork");
    await client.query("ROLLBACK TO SAVEPOINT invalid_notification_link");

    await client.query("SAVEPOINT invalid_opportunity_state");
    await assert.rejects(client.query(`UPDATE opportunity SET status = 'hired' WHERE id = $1`, [opportunityId]), /opportunity_status_check/, "database should reject unknown listing states");
    await client.query("ROLLBACK TO SAVEPOINT invalid_opportunity_state");

    await client.query("SAVEPOINT invalid_application_status");
    await assert.rejects(client.query(`UPDATE opportunity_application SET status = 'hired' WHERE id = $1`, [applicationId]), /opportunity_application_status_check/, "database should reject unknown application states");
    await client.query("ROLLBACK TO SAVEPOINT invalid_application_status");

    await client.query(
      `INSERT INTO workspace_access_request (id, user_id, requested_role, reason)
       VALUES ($1, $2, 'assessor', 'Integration test request for assessor workspace')`,
      [approvalRequestId, learnerId],
    );
    await client.query(
      `INSERT INTO "session" (id, expires_at, token, user_id) VALUES ($1, $2, $3, $4)`,
      [randomUUID(), new Date(Date.now() + 60_000), randomUUID(), learnerId],
    );
    const approval = await client.query(`
      WITH approved AS (
        UPDATE workspace_access_request
        SET status = 'approved', reviewed_by = $2, reviewed_at = now()
        WHERE id = $1 AND status = 'pending'
        RETURNING id, user_id, requested_role
      ), promoted AS (
        UPDATE "user" AS account
        SET role = approved.requested_role, updated_at = now()
        FROM approved
        WHERE account.id = approved.user_id
        RETURNING account.id, approved.id AS request_id, approved.requested_role
      ), revoked AS (
        DELETE FROM "session" WHERE user_id = (SELECT id FROM promoted)
        RETURNING id
      ), logged AS (
        INSERT INTO audit_log (id, actor_id, action, target_type, target_id, details)
        SELECT $3, $2, 'workspace_access_approved', 'workspace_access_request', promoted.request_id,
          jsonb_build_object('requestedRole', promoted.requested_role, 'userId', promoted.id)
        FROM promoted
        RETURNING id
      )
      SELECT promoted.id FROM promoted JOIN logged ON true
    `, [approvalRequestId, employerId, randomUUID()]);
    assert.equal(approval.rowCount, 1, "approval should update the access request and grant the requested role");
    const [promotedLearner] = (await client.query(`SELECT role FROM "user" WHERE id = $1`, [learnerId])).rows;
    assert.equal(promotedLearner.role, "assessor", "approved role should be applied");
    const [remainingSessions] = (await client.query(`SELECT count(*)::int AS count FROM "session" WHERE user_id = $1`, [learnerId])).rows;
    assert.equal(remainingSessions.count, 0, "approval should revoke old sessions");
    const [approvalAudit] = (await client.query(
      `SELECT action FROM audit_log WHERE target_type = 'workspace_access_request' AND target_id = $1`,
      [approvalRequestId],
    )).rows;
    assert.equal(approvalAudit.action, "workspace_access_approved", "approval should leave an audit event");

    await client.query("SAVEPOINT invalid_status");
    await assert.rejects(client.query(
      `UPDATE employer_task SET status = 'unknown' WHERE id = $1`, [taskId],
    ), /employer_task_status_check/, "database constraint should reject invalid task status");
    await client.query("ROLLBACK TO SAVEPOINT invalid_status");
  } finally {
    try {
      if (client) {
        try {
          await client.query("ROLLBACK");
        } finally {
          client.release();
        }
      }
    } finally {
      await pool?.end();
    }
  }
});
