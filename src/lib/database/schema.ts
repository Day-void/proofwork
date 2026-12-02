import {
  boolean,
  check,
  AnyPgColumn,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import type { OpportunityType } from "@/lib/domain/opportunities.mjs";

export const userRoles = ["learner", "assessor", "moderator", "admin", "employer"] as const;
export type UserRole = (typeof userRoles)[number];

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  role: text("role").$type<UserRole>().notNull().default("learner"),
  disabled: boolean("disabled").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [uniqueIndex("user_email_unique").on(table.email)]);

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  token: text("token").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
}, (table) => [
  uniqueIndex("session_token_unique").on(table.token),
  index("session_user_id_idx").on(table.userId),
]);

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [index("account_user_id_idx").on(table.userId)]);

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [index("verification_identifier_idx").on(table.identifier)]);

export const authSchema = { user, session, account, verification };

export const learnerProfile = pgTable("learner_profile", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  headline: text("headline"),
  bio: text("bio"),
  portfolioUrl: text("portfolio_url"),
  discoverable: boolean("discoverable").notNull().default(false),
  allowPeerMessages: boolean("allow_peer_messages").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [uniqueIndex("learner_profile_user_unique").on(table.userId)]);

// Learner-entered claims are always self-declared. Verified competency records
// continue to come from the separately versioned human assessment workflow.
export const learnerSkill = pgTable("learner_skill", {
  id: text("id").primaryKey(),
  learnerId: text("learner_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  industry: text("industry"),
  occupation: text("occupation"),
  proficiency: text("proficiency").$type<"learning" | "capable" | "advanced">().notNull().default("learning"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("learner_skill_owner_name_unique").on(table.learnerId, table.name),
  index("learner_skill_owner_idx").on(table.learnerId),
  index("learner_skill_industry_idx").on(table.industry),
  check("learner_skill_proficiency_check", sql`${table.proficiency} IN ('learning', 'capable', 'advanced')`),
]);

export const taxonomyTermKinds = ["industry", "occupation", "skill_category", "skill"] as const;
export type TaxonomyTermKind = (typeof taxonomyTermKinds)[number];

// This is an editable ProofWork catalog, not an assertion that a learner or
// employer has been verified against an external occupational standard.
export const taxonomyTerm = pgTable("taxonomy_term", {
  id: text("id").primaryKey(),
  kind: text("kind").$type<TaxonomyTermKind>().notNull(),
  parentId: text("parent_id").references((): AnyPgColumn => taxonomyTerm.id, { onDelete: "restrict" }),
  slug: text("slug").notNull(),
  label: text("label").notNull(),
  description: text("description"),
  classificationScheme: text("classification_scheme"),
  externalCode: text("external_code"),
  isActive: boolean("is_active").notNull().default(true),
  createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("taxonomy_term_slug_unique").on(table.slug),
  uniqueIndex("taxonomy_term_external_code_unique").on(table.classificationScheme, table.externalCode)
    .where(sql`${table.classificationScheme} IS NOT NULL AND ${table.externalCode} IS NOT NULL`),
  index("taxonomy_term_kind_active_label_idx").on(table.kind, table.isActive, table.label),
  index("taxonomy_term_parent_idx").on(table.parentId),
  check("taxonomy_term_kind_check", sql`${table.kind} IN ('industry', 'occupation', 'skill_category', 'skill')`),
  check("taxonomy_term_label_length_check", sql`char_length(${table.label}) BETWEEN 2 AND 120`),
  check("taxonomy_term_slug_format_check", sql`${table.slug} ~ '^[a-z0-9]+(-[a-z0-9]+)*$'`),
  check("taxonomy_term_external_pair_check", sql`(${table.classificationScheme} IS NULL) = (${table.externalCode} IS NULL)`),
]);

export const taxonomyOccupationSkill = pgTable("taxonomy_occupation_skill", {
  id: text("id").primaryKey(),
  occupationId: text("occupation_id").notNull().references(() => taxonomyTerm.id, { onDelete: "restrict" }),
  skillId: text("skill_id").notNull().references(() => taxonomyTerm.id, { onDelete: "restrict" }),
  suggestedProficiency: text("suggested_proficiency").$type<"learning" | "capable" | "advanced">(),
  isActive: boolean("is_active").notNull().default(true),
  createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("taxonomy_occupation_skill_unique").on(table.occupationId, table.skillId),
  index("taxonomy_occupation_skill_skill_idx").on(table.skillId, table.isActive),
  check("taxonomy_occupation_skill_proficiency_check", sql`${table.suggestedProficiency} IS NULL OR ${table.suggestedProficiency} IN ('learning', 'capable', 'advanced')`),
  check("taxonomy_occupation_skill_distinct_terms_check", sql`${table.occupationId} <> ${table.skillId}`),
]);

export const opportunity = pgTable("opportunity", {
  id: text("id").primaryKey(),
  employerId: text("employer_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  description: text("description").notNull(),
  industry: text("industry").notNull(),
  occupation: text("occupation").notNull(),
  type: text("type").$type<OpportunityType>().notNull(),
  workMode: text("work_mode").$type<"onsite" | "hybrid" | "remote">().notNull(),
  location: text("location"),
  compensation: text("compensation").notNull(),
  voluntary: boolean("voluntary").notNull().default(false),
  requiredSkills: jsonb("required_skills").$type<string[]>().notNull().default([]),
  mandatoryRequirements: text("mandatory_requirements").notNull(),
  applicationDeadline: timestamp("application_deadline", { withTimezone: true }),
  status: text("status").$type<"draft" | "pending_review" | "published" | "rejected" | "closed">().notNull().default("draft"),
  reviewNote: text("review_note"),
  reviewedBy: text("reviewed_by").references(() => user.id, { onDelete: "set null" }),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("opportunity_employer_status_idx").on(table.employerId, table.status),
  index("opportunity_public_search_idx").on(table.status, table.industry, table.type),
  check("opportunity_type_check", sql`${table.type} IN ('permanent', 'temporary', 'contract', 'freelance', 'internship', 'apprenticeship', 'graduate_programme', 'project', 'seasonal', 'volunteer')`),
  check("opportunity_work_mode_check", sql`${table.workMode} IN ('onsite', 'hybrid', 'remote')`),
  check("opportunity_status_check", sql`${table.status} IN ('draft', 'pending_review', 'published', 'rejected', 'closed')`),
  check("opportunity_skills_array_check", sql`jsonb_typeof(${table.requiredSkills}) = 'array'`),
]);

export const opportunityApplication = pgTable("opportunity_application", {
  id: text("id").primaryKey(),
  opportunityId: text("opportunity_id").notNull().references(() => opportunity.id, { onDelete: "cascade" }),
  candidateId: text("candidate_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  statement: text("statement").notNull(),
  status: text("status").$type<"submitted" | "under_review" | "interview" | "offered" | "declined" | "withdrawn">().notNull().default("submitted"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("opportunity_application_candidate_unique").on(table.opportunityId, table.candidateId),
  index("opportunity_application_candidate_idx").on(table.candidateId, table.status),
  check("opportunity_application_status_check", sql`${table.status} IN ('submitted', 'under_review', 'interview', 'offered', 'declined', 'withdrawn')`),
]);

export const notification = pgTable("notification", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  category: text("category").$type<"application" | "opportunity" | "verification" | "assessment" | "account" | "message">().notNull(),
  title: text("title").notNull(),
  body: text("body").notNull(),
  href: text("href").notNull(),
  dedupeKey: text("dedupe_key").notNull(),
  readAt: timestamp("read_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("notification_user_dedupe_unique").on(table.userId, table.dedupeKey),
  index("notification_user_created_idx").on(table.userId, table.createdAt),
  index("notification_user_unread_idx").on(table.userId, table.readAt),
  check("notification_category_check", sql`${table.category} IN ('application', 'opportunity', 'verification', 'assessment', 'account', 'message')`),
  check("notification_title_length_check", sql`char_length(${table.title}) BETWEEN 1 AND 160`),
  check("notification_body_length_check", sql`char_length(${table.body}) BETWEEN 1 AND 500`),
  check("notification_href_internal_check", sql`${table.href} LIKE '/%' AND ${table.href} NOT LIKE '//%'`),
]);

export const notificationPreference = pgTable("notification_preference", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  category: text("category").$type<"application" | "opportunity" | "verification" | "assessment" | "account" | "message">().notNull(),
  enabled: boolean("enabled").notNull().default(true),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("notification_preference_user_category_unique").on(table.userId, table.category),
  index("notification_preference_user_idx").on(table.userId),
  check("notification_preference_category_check", sql`${table.category} IN ('application', 'opportunity', 'verification', 'assessment', 'account', 'message')`),
]);

export const learnerProject = pgTable("learner_project", {
  id: text("id").primaryKey(),
  learnerId: text("learner_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  summary: text("summary").notNull(),
  skillArea: text("skill_area").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [index("learner_project_owner_idx").on(table.learnerId)]);

export const projectSubmission = pgTable("project_submission", {
  id: text("id").primaryKey(),
  projectId: text("project_id").notNull().references(() => learnerProject.id, { onDelete: "cascade" }),
  version: integer("version").notNull(),
  status: text("status").$type<"draft" | "submitted">().notNull().default("draft"),
  projectDescription: text("project_description").notNull().default(""),
  process: text("process").notNull().default(""),
  outcomes: text("outcomes").notNull().default(""),
  consentRecorded: boolean("consent_recorded").notNull().default(false),
  integrityConfirmed: boolean("integrity_confirmed").notNull().default(false),
  submittedAt: timestamp("submitted_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("project_submission_version_unique").on(table.projectId, table.version),
  index("project_submission_project_idx").on(table.projectId),
]);

export const submissionEvidence = pgTable("submission_evidence", {
  id: text("id").primaryKey(),
  submissionId: text("submission_id").notNull().references(() => projectSubmission.id, { onDelete: "cascade" }),
  kind: text("kind").$type<"link" | "file">().notNull(),
  title: text("title").notNull(),
  url: text("url"),
  objectKey: text("object_key"),
  contentType: text("content_type"),
  byteSize: integer("byte_size"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("submission_evidence_submission_idx").on(table.submissionId),
  check("submission_evidence_shape_check", sql`(
    (${table.kind} = 'link' AND ${table.url} IS NOT NULL AND ${table.objectKey} IS NULL)
    OR
    (${table.kind} = 'file' AND ${table.objectKey} IS NOT NULL AND ${table.contentType} IS NOT NULL AND ${table.byteSize} IS NOT NULL AND ${table.byteSize} > 0)
  )`),
]);

export const uploadSession = pgTable("upload_session", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  submissionId: text("submission_id").notNull().references(() => projectSubmission.id, { onDelete: "cascade" }),
  objectKey: text("object_key").notNull().unique(),
  contentType: text("content_type").notNull(),
  byteSize: integer("byte_size").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("upload_session_user_idx").on(table.userId),
  index("upload_session_expiry_idx").on(table.expiresAt),
]);

export const assessmentRole = pgTable("assessment_role", {
  id: text("id").primaryKey(),
  slug: text("slug").notNull(),
  title: text("title").notNull(),
  targetLevel: text("target_level").notNull(),
  description: text("description").notNull(),
  active: boolean("active").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [uniqueIndex("assessment_role_slug_unique").on(table.slug)]);

export const rubricVersion = pgTable("rubric_version", {
  id: text("id").primaryKey(),
  roleId: text("role_id").notNull().references(() => assessmentRole.id, { onDelete: "cascade" }),
  version: integer("version").notNull(),
  title: text("title").notNull(),
  status: text("status").$type<"draft" | "published" | "retired">().notNull().default("draft"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  publishedAt: timestamp("published_at", { withTimezone: true }),
}, (table) => [uniqueIndex("rubric_role_version_unique").on(table.roleId, table.version)]);

export const rubricCriterion = pgTable("rubric_criterion", {
  id: text("id").primaryKey(),
  rubricVersionId: text("rubric_version_id").notNull().references(() => rubricVersion.id, { onDelete: "cascade" }),
  criterionKey: text("criterion_key").notNull(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  evidenceGuidance: text("evidence_guidance").notNull(),
  developingAnchor: text("developing_anchor").notNull(),
  meetsAnchor: text("meets_anchor").notNull(),
  strongAnchor: text("strong_anchor").notNull(),
  sortOrder: integer("sort_order").notNull(),
}, (table) => [
  uniqueIndex("rubric_criterion_key_unique").on(table.rubricVersionId, table.criterionKey),
  index("rubric_criterion_version_idx").on(table.rubricVersionId),
]);

export const roleChallenge = pgTable("role_challenge", {
  id: text("id").primaryKey(),
  roleId: text("role_id").notNull().references(() => assessmentRole.id, { onDelete: "cascade" }),
  version: integer("version").notNull(),
  title: text("title").notNull(),
  brief: text("brief").notNull(),
  acceptanceCriteria: text("acceptance_criteria").notNull(),
  status: text("status").$type<"draft" | "published" | "retired">().notNull().default("draft"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  publishedAt: timestamp("published_at", { withTimezone: true }),
}, (table) => [
  uniqueIndex("role_challenge_version_unique").on(table.roleId, table.version),
  index("role_challenge_role_status_idx").on(table.roleId, table.status),
]);

export const challengeSubmission = pgTable("challenge_submission", {
  id: text("id").primaryKey(),
  challengeId: text("challenge_id").notNull().references(() => roleChallenge.id, { onDelete: "restrict" }),
  learnerId: text("learner_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  version: integer("version").notNull(),
  response: text("response").notNull().default(""),
  sourceUrl: text("source_url"),
  demoUrl: text("demo_url"),
  status: text("status").$type<"draft" | "submitted">().notNull().default("draft"),
  assistanceDisclosure: text("assistance_disclosure").notNull().default(""),
  submittedAt: timestamp("submitted_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("challenge_submission_version_unique").on(table.challengeId, table.learnerId, table.version),
  index("challenge_submission_owner_idx").on(table.learnerId),
  index("challenge_submission_status_idx").on(table.challengeId, table.status),
]);

export const challengeEvidence = pgTable("challenge_evidence", {
  id: text("id").primaryKey(),
  challengeSubmissionId: text("challenge_submission_id").notNull().references(() => challengeSubmission.id, { onDelete: "cascade" }),
  kind: text("kind").$type<"link" | "file">().notNull(),
  title: text("title").notNull(),
  url: text("url"),
  objectKey: text("object_key"),
  contentType: text("content_type"),
  byteSize: integer("byte_size"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("challenge_evidence_submission_idx").on(table.challengeSubmissionId),
  check("challenge_evidence_shape_check", sql`(
    (${table.kind} = 'link' AND ${table.url} IS NOT NULL AND ${table.objectKey} IS NULL)
    OR
    (${table.kind} = 'file' AND ${table.objectKey} IS NOT NULL AND ${table.contentType} IS NOT NULL AND ${table.byteSize} IS NOT NULL AND ${table.byteSize} > 0)
  )`),
]);

export const verificationRequest = pgTable("verification_request", {
  id: text("id").primaryKey(),
  learnerId: text("learner_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  roleId: text("role_id").notNull().references(() => assessmentRole.id, { onDelete: "restrict" }),
  rubricVersionId: text("rubric_version_id").notNull().references(() => rubricVersion.id, { onDelete: "restrict" }),
  portfolioSubmissionId: text("portfolio_submission_id").notNull().references(() => projectSubmission.id, { onDelete: "restrict" }),
  challengeSubmissionId: text("challenge_submission_id").notNull().references(() => challengeSubmission.id, { onDelete: "restrict" }),
  status: text("status").$type<"submitted" | "in_review" | "moderation" | "approved" | "needs_more_evidence" | "appealed" | "rejected" | "revoked">().notNull().default("submitted"),
  discoverable: boolean("discoverable").notNull().default(false),
  aiAnalysisConsent: boolean("ai_analysis_consent").notNull().default(false),
  verificationTokenHash: text("verification_token_hash"),
  decisionNote: text("decision_note"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
}, (table) => [
  index("verification_request_learner_idx").on(table.learnerId),
  index("verification_request_status_idx").on(table.status),
  uniqueIndex("verification_request_token_hash_unique").on(table.verificationTokenHash),
  uniqueIndex("verification_request_submission_pair_unique").on(table.learnerId, table.portfolioSubmissionId, table.challengeSubmissionId),
]);

export const assessorReview = pgTable("assessor_review", {
  id: text("id").primaryKey(),
  requestId: text("request_id").notNull().references(() => verificationRequest.id, { onDelete: "cascade" }),
  assessorId: text("assessor_id").notNull().references(() => user.id, { onDelete: "restrict" }),
  status: text("status").$type<"assigned" | "in_progress" | "submitted" | "recused">().notNull().default("assigned"),
  conflictStatus: text("conflict_status").$type<"pending" | "cleared" | "recused">().notNull().default("pending"),
  conflictReason: text("conflict_reason"),
  summary: text("summary"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  submittedAt: timestamp("submitted_at", { withTimezone: true }),
}, (table) => [
  uniqueIndex("assessor_review_request_assessor_unique").on(table.requestId, table.assessorId),
  index("assessor_review_assessor_status_idx").on(table.assessorId, table.status),
]);

export type CalibrationAnswer = {
  criterionId: string;
  rating: "developing" | "meets_expectations" | "strong";
  rationale: string;
};

export const assessorCalibration = pgTable("assessor_calibration", {
  id: text("id").primaryKey(),
  assessorId: text("assessor_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  rubricVersionId: text("rubric_version_id").notNull().references(() => rubricVersion.id, { onDelete: "restrict" }),
  answers: jsonb("answers").$type<CalibrationAnswer[]>().notNull().default([]),
  status: text("status").$type<"draft" | "submitted" | "approved" | "revision_requested">().notNull().default("draft"),
  assessorNote: text("assessor_note"),
  reviewerNote: text("reviewer_note"),
  reviewedBy: text("reviewed_by").references(() => user.id, { onDelete: "set null" }),
  submittedAt: timestamp("submitted_at", { withTimezone: true }),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("assessor_calibration_assessor_rubric_unique").on(table.assessorId, table.rubricVersionId),
  index("assessor_calibration_rubric_status_idx").on(table.rubricVersionId, table.status),
]);

export const verificationShare = pgTable("verification_share", {
  id: text("id").primaryKey(),
  requestId: text("request_id").notNull().references(() => verificationRequest.id, { onDelete: "cascade" }),
  createdBy: text("created_by").notNull().references(() => user.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
}, (table) => [
  uniqueIndex("verification_share_token_hash_unique").on(table.tokenHash),
  index("verification_share_request_idx").on(table.requestId),
]);

export const auditLog = pgTable("audit_log", {
  id: text("id").primaryKey(),
  actorId: text("actor_id").references(() => user.id, { onDelete: "set null" }),
  action: text("action").notNull(),
  targetType: text("target_type").notNull(),
  targetId: text("target_id").notNull(),
  details: jsonb("details").$type<Record<string, string | number | boolean | null>>().notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [index("audit_log_created_idx").on(table.createdAt), index("audit_log_target_idx").on(table.targetType, table.targetId)]);

export const platformSetting = pgTable("platform_setting", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedBy: text("updated_by").references(() => user.id, { onDelete: "set null" }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const workspaceAccessRequest = pgTable("workspace_access_request", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  requestedRole: text("requested_role").$type<"employer" | "assessor">().notNull(),
  organization: text("organization"),
  reason: text("reason").notNull(),
  status: text("status").$type<"pending" | "approved" | "declined">().notNull().default("pending"),
  reviewedBy: text("reviewed_by").references(() => user.id, { onDelete: "set null" }),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("workspace_access_request_status_created_idx").on(table.status, table.createdAt),
  index("workspace_access_request_user_idx").on(table.userId),
  uniqueIndex("workspace_access_request_pending_user_role_unique").on(table.userId, table.requestedRole)
    .where(sql`${table.status} = 'pending'`),
  check("workspace_access_request_role_check", sql`${table.requestedRole} IN ('employer', 'assessor')`),
  check("workspace_access_request_status_check", sql`${table.status} IN ('pending', 'approved', 'declined')`),
]);

// Workspace approval grants product access; this separate case records legal
// organization or professional qualification evidence reviewed by an admin.
// Case rows are retained so review and suspension history is auditable.
export const professionalVerification = pgTable("professional_verification", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  kind: text("kind").$type<"organization" | "assessor">().notNull(),
  subjectName: text("subject_name").notNull(),
  country: text("country").notNull(),
  registrationNumber: text("registration_number"),
  website: text("website"),
  qualificationTitle: text("qualification_title"),
  issuerName: text("issuer_name"),
  evidenceUrl: text("evidence_url").notNull(),
  applicantNote: text("applicant_note").notNull(),
  status: text("status").$type<"pending" | "approved" | "rejected" | "suspended" | "revoked">().notNull().default("pending"),
  reviewNote: text("review_note"),
  reviewedBy: text("reviewed_by").references(() => user.id, { onDelete: "set null" }),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  submittedAt: timestamp("submitted_at", { withTimezone: true }).notNull().defaultNow(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("professional_verification_user_kind_created_idx").on(table.userId, table.kind, table.createdAt),
  index("professional_verification_status_created_idx").on(table.status, table.createdAt),
  uniqueIndex("professional_verification_active_user_kind_unique").on(table.userId, table.kind)
    .where(sql`${table.status} IN ('pending', 'approved')`),
  check("professional_verification_kind_check", sql`${table.kind} IN ('organization', 'assessor')`),
  check("professional_verification_status_check", sql`${table.status} IN ('pending', 'approved', 'rejected', 'suspended', 'revoked')`),
  check("professional_verification_note_check", sql`char_length(${table.applicantNote}) <= 1500`),
  check("professional_verification_subject_check", sql`char_length(${table.subjectName}) BETWEEN 2 AND 160`),
  check("professional_verification_country_check", sql`char_length(${table.country}) BETWEEN 2 AND 100`),
]);

export const employerTask = pgTable("employer_task", {
  id: text("id").primaryKey(),
  employerId: text("employer_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  learnerId: text("learner_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  skillArea: text("skill_area").notNull(),
  instructions: text("instructions").notNull(),
  criteria: text("criteria").notNull(),
  dueAt: timestamp("due_at", { withTimezone: true }),
  status: text("status").$type<"invited" | "accepted" | "declined" | "submitted" | "reviewed">().notNull().default("invited"),
  learnerResponse: text("learner_response"),
  evidenceUrl: text("evidence_url"),
  employerFeedback: text("employer_feedback"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("employer_task_employer_status_idx").on(table.employerId, table.status),
  index("employer_task_learner_status_idx").on(table.learnerId, table.status),
  check("employer_task_status_check", sql`${table.status} IN ('invited', 'accepted', 'declined', 'submitted', 'reviewed')`),
]);

// Direct conversations are limited to exactly two participants. Relationship
// authorization is re-checked by server actions; the participant table is the
// source of truth for every read and write.
export const conversation = pgTable("conversation", {
  id: text("id").primaryKey(),
  kind: text("kind").$type<"application" | "task" | "review" | "peer" | "learner_case">().notNull(),
  referenceId: text("reference_id"),
  pairKey: text("pair_key").notNull(),
  createdBy: text("created_by").notNull().references(() => user.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("conversation_pair_key_unique").on(table.pairKey),
  index("conversation_kind_reference_idx").on(table.kind, table.referenceId),
  check("conversation_kind_reference_check", sql`(
    (${table.kind} = 'peer' AND ${table.referenceId} IS NULL)
    OR (${table.kind} <> 'peer' AND ${table.referenceId} IS NOT NULL)
  )`),
]);

export const conversationParticipant = pgTable("conversation_participant", {
  id: text("id").primaryKey(),
  conversationId: text("conversation_id").notNull().references(() => conversation.id, { onDelete: "cascade" }),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  lastReadAt: timestamp("last_read_at", { withTimezone: true }),
  joinedAt: timestamp("joined_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("conversation_participant_unique").on(table.conversationId, table.userId),
  index("conversation_participant_user_idx").on(table.userId, table.conversationId),
]);

export const directMessage = pgTable("direct_message", {
  id: text("id").primaryKey(),
  conversationId: text("conversation_id").notNull().references(() => conversation.id, { onDelete: "cascade" }),
  senderId: text("sender_id").notNull().references(() => user.id, { onDelete: "restrict" }),
  body: text("body").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("direct_message_conversation_created_idx").on(table.conversationId, table.createdAt),
  index("direct_message_sender_created_idx").on(table.senderId, table.createdAt),
  check("direct_message_body_length_check", sql`char_length(${table.body}) BETWEEN 1 AND 4000`),
]);

export const userBlock = pgTable("user_block", {
  id: text("id").primaryKey(),
  blockerId: text("blocker_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  blockedId: text("blocked_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("user_block_pair_unique").on(table.blockerId, table.blockedId),
  index("user_block_blocked_idx").on(table.blockedId, table.blockerId),
  check("user_block_distinct_users_check", sql`${table.blockerId} <> ${table.blockedId}`),
]);

export const messageReport = pgTable("message_report", {
  id: text("id").primaryKey(),
  messageId: text("message_id").notNull().references(() => directMessage.id, { onDelete: "cascade" }),
  reporterId: text("reporter_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  reason: text("reason").notNull(),
  status: text("status").$type<"open" | "reviewed" | "resolved" | "dismissed">().notNull().default("open"),
  reviewedBy: text("reviewed_by").references(() => user.id, { onDelete: "set null" }),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("message_reporter_unique").on(table.messageId, table.reporterId),
  index("message_report_status_created_idx").on(table.status, table.createdAt),
  check("message_report_reason_length_check", sql`char_length(${table.reason}) BETWEEN 10 AND 1000`),
  check("message_report_status_check", sql`${table.status} IN ('open', 'reviewed', 'resolved', 'dismissed')`),
]);

export const aiAnalysisJob = pgTable("ai_analysis_job", {
  id: text("id").primaryKey(),
  requestId: text("request_id").notNull().references(() => verificationRequest.id, { onDelete: "cascade" }),
  status: text("status").$type<"queued" | "running" | "completed" | "failed">().notNull().default("queued"),
  attempts: integer("attempts").notNull().default(0),
  result: jsonb("result").$type<Record<string, unknown>>(),
  lastError: text("last_error"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [index("ai_analysis_job_status_created_idx").on(table.status, table.createdAt), uniqueIndex("ai_analysis_job_request_unique").on(table.requestId)]);

export const competencyRating = pgTable("competency_rating", {
  id: text("id").primaryKey(),
  reviewId: text("review_id").notNull().references(() => assessorReview.id, { onDelete: "cascade" }),
  criterionId: text("criterion_id").notNull().references(() => rubricCriterion.id, { onDelete: "restrict" }),
  rating: text("rating").$type<"not_yet_demonstrated" | "developing" | "meets_expectations" | "strong" | "insufficient_evidence">().notNull(),
  rationale: text("rationale").notNull(),
  evidenceReference: text("evidence_reference").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("competency_rating_review_criterion_unique").on(table.reviewId, table.criterionId),
  index("competency_rating_criterion_idx").on(table.criterionId),
]);

export const databaseSchema = {
  ...authSchema,
  learnerProfile,
  learnerSkill,
  taxonomyTerm,
  taxonomyOccupationSkill,
  opportunity,
  opportunityApplication,
  notification,
  notificationPreference,
  conversation,
  conversationParticipant,
  directMessage,
  userBlock,
  messageReport,
  workspaceAccessRequest,
  professionalVerification,
  employerTask,
  learnerProject,
  projectSubmission,
  submissionEvidence,
  uploadSession,
  assessmentRole,
  rubricVersion,
  rubricCriterion,
  roleChallenge,
  challengeSubmission,
  challengeEvidence,
  verificationRequest,
  assessorReview,
  assessorCalibration,
  competencyRating,
  verificationShare,
  auditLog,
  platformSetting,
  aiAnalysisJob,
};
