"use server";

import { and, count, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod/v4";
import { requireRole } from "@/lib/auth/guards";
import { db } from "@/lib/database";
import { transactionalDb } from "@/lib/database/transaction";
import { assessmentRole, auditLog, roleChallenge, rubricCriterion, rubricVersion } from "@/lib/database/schema";

function requireDatabase() {
  if (!db) throw new Error("The database is not configured.");
  return db;
}

function requireTransactionDatabase() {
  if (!transactionalDb) {
    throw new Error("This role setup needs a transaction-capable Neon connection. Configure DATABASE_URL_UNPOOLED and try again.");
  }
  return transactionalDb;
}

function invalidate() {
  revalidatePath("/admin");
  revalidatePath("/admin/roles");
}

export async function saveRoleDraft(formData: FormData) {
  const actor = await requireRole(["admin"]);
  requireDatabase();
  const { roleId, title, targetLevel, description, challengeId, brief, acceptanceCriteria } = z.object({
    roleId: z.string().min(1).max(100),
    title: z.string().trim().min(3).max(100),
    targetLevel: z.string().trim().min(2).max(80),
    description: z.string().trim().min(20).max(1500),
    challengeId: z.string().min(1).max(100),
    brief: z.string().trim().min(50).max(5000),
    acceptanceCriteria: z.string().trim().min(50).max(5000),
  }).parse({
    roleId: formData.get("roleId"), title: formData.get("title"), targetLevel: formData.get("targetLevel"),
    description: formData.get("description"), challengeId: formData.get("challengeId"),
    brief: formData.get("brief"), acceptanceCriteria: formData.get("acceptanceCriteria"),
  });
  await requireTransactionDatabase().transaction(async (tx) => {
    const [role] = await tx.select().from(assessmentRole).where(eq(assessmentRole.id, roleId)).for("update").limit(1);
    const [challenge] = await tx.select().from(roleChallenge)
      .where(and(eq(roleChallenge.id, challengeId), eq(roleChallenge.roleId, roleId), eq(roleChallenge.status, "draft")))
      .for("update").limit(1);
    if (!role || role.active || !challenge) throw new Error("Only an unpublished role and its draft challenge can be edited.");
    await tx.update(assessmentRole).set({ title, targetLevel, description }).where(eq(assessmentRole.id, roleId));
    await tx.update(roleChallenge).set({ title: `${title} · Role Challenge`, brief, acceptanceCriteria })
      .where(eq(roleChallenge.id, challengeId));
    await tx.insert(auditLog).values({ id: crypto.randomUUID(), actorId: actor.user.id, action: "assessment_role_draft_updated", targetType: "assessment_role", targetId: roleId, details: { challengeId } });
  });
  invalidate();
  redirect("/admin/roles?saved=1");
}

export async function saveRubricDraft(formData: FormData) {
  const actor = await requireRole(["admin"]);
  requireDatabase();
  const values = z.object({
    criterionId: z.string().min(1).max(100),
    title: z.string().trim().min(3).max(140),
    description: z.string().trim().min(20).max(1500),
    evidenceGuidance: z.string().trim().min(20).max(1500),
    developingAnchor: z.string().trim().min(10).max(1000),
    meetsAnchor: z.string().trim().min(10).max(1000),
    strongAnchor: z.string().trim().min(10).max(1000),
  }).parse({
    criterionId: formData.get("criterionId"), title: formData.get("title"), description: formData.get("description"),
    evidenceGuidance: formData.get("evidenceGuidance"), developingAnchor: formData.get("developingAnchor"),
    meetsAnchor: formData.get("meetsAnchor"), strongAnchor: formData.get("strongAnchor"),
  });
  const [candidate] = await requireDatabase().select({ roleId: rubricVersion.roleId })
    .from(rubricCriterion).innerJoin(rubricVersion, eq(rubricCriterion.rubricVersionId, rubricVersion.id))
    .where(eq(rubricCriterion.id, values.criterionId)).limit(1);
  if (!candidate) throw new Error("Rubric criterion not found.");
  await requireTransactionDatabase().transaction(async (tx) => {
    // Match publication's role -> rubric lock order so a criterion cannot be
    // edited after its rubric changes from draft to published.
    const [role] = await tx.select({ id: assessmentRole.id }).from(assessmentRole)
      .where(eq(assessmentRole.id, candidate.roleId)).for("update").limit(1);
    const [criterion] = await tx.select({ id: rubricCriterion.id, versionStatus: rubricVersion.status })
      .from(rubricCriterion).innerJoin(rubricVersion, eq(rubricCriterion.rubricVersionId, rubricVersion.id))
      .where(and(eq(rubricCriterion.id, values.criterionId), eq(rubricVersion.status, "draft")))
      .for("update", { of: rubricVersion }).limit(1);
    if (!role || !criterion) throw new Error("Only criteria in an unpublished rubric can be edited.");
    await tx.update(rubricCriterion).set({
      title: values.title,
      description: values.description,
      evidenceGuidance: values.evidenceGuidance,
      developingAnchor: values.developingAnchor,
      meetsAnchor: values.meetsAnchor,
      strongAnchor: values.strongAnchor,
    }).where(eq(rubricCriterion.id, values.criterionId));
    await tx.insert(auditLog).values({ id: crypto.randomUUID(), actorId: actor.user.id, action: "rubric_criterion_draft_updated", targetType: "rubric_criterion", targetId: values.criterionId, details: {} });
  });
  invalidate();
  redirect("/admin/roles?saved=1");
}

export async function publishRubricDraft(formData: FormData) {
  const actor = await requireRole(["admin"]);
  requireDatabase();
  const rubricVersionId = z.string().min(1).max(100).parse(formData.get("rubricVersionId"));
  await requireTransactionDatabase().transaction(async (tx) => {
    const [candidate] = await tx.select({ roleId: rubricVersion.roleId }).from(rubricVersion)
      .where(eq(rubricVersion.id, rubricVersionId)).limit(1);
    if (!candidate) throw new Error("Draft rubric not found.");
    const [role] = await tx.select({ id: assessmentRole.id }).from(assessmentRole)
      .where(eq(assessmentRole.id, candidate.roleId)).for("update").limit(1);
    const [rubric] = await tx.select().from(rubricVersion).where(and(
      eq(rubricVersion.id, rubricVersionId), eq(rubricVersion.status, "draft"),
    )).for("update").limit(1);
    if (!role || !rubric) throw new Error("Draft rubric not found.");
    const [criteriaCount] = await tx.select({ value: count() }).from(rubricCriterion)
      .where(eq(rubricCriterion.rubricVersionId, rubricVersionId));
    if ((criteriaCount?.value ?? 0) < 5) throw new Error("A rubric needs at least five criteria before it can be published.");
    const [existing] = await tx.select({ id: rubricVersion.id }).from(rubricVersion)
      .where(and(eq(rubricVersion.roleId, rubric.roleId), eq(rubricVersion.status, "published"))).limit(1);
    if (existing) throw new Error("Create a new rubric version before replacing a published rubric.");
    const [published] = await tx.update(rubricVersion).set({ status: "published", publishedAt: new Date() })
      .where(and(eq(rubricVersion.id, rubricVersionId), eq(rubricVersion.status, "draft")))
      .returning({ id: rubricVersion.id });
    if (!published) throw new Error("This rubric changed before it could be published.");
    await tx.insert(auditLog).values({ id: crypto.randomUUID(), actorId: actor.user.id, action: "rubric_published", targetType: "rubric_version", targetId: rubricVersionId, details: {} });
  });
  invalidate();
  redirect("/admin/roles?rubricPublished=1");
}

export async function publishChallengeDraft(formData: FormData) {
  const actor = await requireRole(["admin"]);
  requireDatabase();
  const challengeId = z.string().min(1).max(100).parse(formData.get("challengeId"));
  await requireTransactionDatabase().transaction(async (tx) => {
    const [candidate] = await tx.select().from(roleChallenge).where(eq(roleChallenge.id, challengeId)).limit(1);
    if (!candidate) throw new Error("Draft challenge not found.");
    const [role] = await tx.select({ id: assessmentRole.id }).from(assessmentRole)
      .where(eq(assessmentRole.id, candidate.roleId)).for("update").limit(1);
    const [challenge] = await tx.select().from(roleChallenge).where(and(
      eq(roleChallenge.id, challengeId), eq(roleChallenge.status, "draft"),
    )).for("update").limit(1);
    if (!role || !challenge) throw new Error("Draft challenge not found.");
    const [rubric] = await tx.select({ id: rubricVersion.id }).from(rubricVersion)
      .where(and(eq(rubricVersion.roleId, challenge.roleId), eq(rubricVersion.status, "published"))).limit(1);
    if (!rubric) throw new Error("Publish the role rubric before publishing its challenge.");
    const [published] = await tx.update(roleChallenge).set({ status: "published", publishedAt: new Date() })
      .where(and(eq(roleChallenge.id, challengeId), eq(roleChallenge.status, "draft")))
      .returning({ id: roleChallenge.id });
    if (!published) throw new Error("This challenge changed before it could be published.");
    await tx.insert(auditLog).values({ id: crypto.randomUUID(), actorId: actor.user.id, action: "role_challenge_published", targetType: "role_challenge", targetId: challengeId, details: {} });
  });
  invalidate();
  redirect("/admin/roles?challengePublished=1");
}

export async function activateAssessmentRole(formData: FormData) {
  const actor = await requireRole(["admin"]);
  requireDatabase();
  const roleId = z.string().min(1).max(100).parse(formData.get("roleId"));
  await requireTransactionDatabase().transaction(async (tx) => {
    const [role] = await tx.select({ id: assessmentRole.id }).from(assessmentRole)
      .where(eq(assessmentRole.id, roleId)).for("update").limit(1);
    if (!role) throw new Error("Role not found.");
    const [publishedRubric] = await tx.select({ id: rubricVersion.id }).from(rubricVersion)
      .where(and(eq(rubricVersion.roleId, roleId), eq(rubricVersion.status, "published"))).limit(1);
    const [publishedChallenge] = await tx.select({ id: roleChallenge.id }).from(roleChallenge)
      .where(and(eq(roleChallenge.roleId, roleId), eq(roleChallenge.status, "published"))).limit(1);
    if (!publishedRubric || !publishedChallenge) throw new Error("A published rubric and role challenge are required to activate this role.");
    await tx.update(assessmentRole).set({ active: true }).where(eq(assessmentRole.id, roleId));
    await tx.insert(auditLog).values({ id: crypto.randomUUID(), actorId: actor.user.id, action: "assessment_role_activated", targetType: "assessment_role", targetId: roleId, details: {} });
  });
  invalidate();
  redirect("/admin/roles?roleActivated=1");
}
