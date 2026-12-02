"use server";

import { and, eq, isNull, max } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod/v4";
import { db } from "@/lib/database";
import { transactionalDb } from "@/lib/database/transaction";
import { learnerProfile, learnerProject, projectSubmission, submissionEvidence, uploadSession } from "@/lib/database/schema";
import { requireRole } from "@/lib/auth/guards";

function requireDatabase() {
  if (!db) throw new Error("The database is not configured.");
  return db;
}

function requireTransactionDatabase() {
  if (!transactionalDb) {
    throw new Error("This submission change needs a transaction-capable Neon connection. Configure DATABASE_URL_UNPOOLED and try again.");
  }
  return transactionalDb;
}

const projectFields = z.object({
  title: z.string().trim().min(3).max(100),
  summary: z.string().trim().min(20).max(800),
  skillArea: z.string().trim().min(2).max(80),
});

export async function createProject(formData: FormData) {
  const session = await requireRole(["learner"]);
  const database = requireDatabase();
  const values = projectFields.parse({
    title: formData.get("title"),
    summary: formData.get("summary"),
    skillArea: formData.get("skillArea"),
  });
  const id = crypto.randomUUID();
  await database.insert(learnerProject).values({ id, learnerId: session.user.id, ...values });
  revalidatePath("/dashboard");
  redirect(`/dashboard/projects/${id}`);
}

export async function saveLearnerProfile(formData: FormData) {
  const session = await requireRole(["learner"]);
  const database = requireDatabase();
  const values = z.object({
    headline: z.string().trim().max(100),
    bio: z.string().trim().max(1000),
    portfolioUrl: z.union([z.literal(""), z.string().url().max(500)]),
    discoverable: z.boolean(),
    allowPeerMessages: z.boolean(),
  }).parse({
    headline: formData.get("headline"),
    bio: formData.get("bio"),
    portfolioUrl: formData.get("portfolioUrl"),
    discoverable: formData.get("discoverable") === "on",
    allowPeerMessages: formData.get("allowPeerMessages") === "on",
  });
  await database.insert(learnerProfile).values({ id: crypto.randomUUID(), userId: session.user.id, ...values })
    .onConflictDoUpdate({ target: learnerProfile.userId, set: { ...values, updatedAt: new Date() } });
  revalidatePath("/dashboard/profile");
  revalidatePath("/employer");
  redirect("/dashboard/profile?saved=1");
}

export async function startSubmission(formData: FormData) {
  const session = await requireRole(["learner"]);
  const projectId = z.string().uuid().parse(formData.get("projectId"));
  requireDatabase();
  await requireTransactionDatabase().transaction(async (tx) => {
    const [project] = await tx.select({ id: learnerProject.id }).from(learnerProject)
      .where(and(eq(learnerProject.id, projectId), eq(learnerProject.learnerId, session.user.id)))
      .for("update").limit(1);
    if (!project) throw new Error("Project not found.");
    const [existingDraft] = await tx.select({ id: projectSubmission.id }).from(projectSubmission)
      .where(and(eq(projectSubmission.projectId, projectId), eq(projectSubmission.status, "draft"))).limit(1);
    if (existingDraft) return;
    const [result] = await tx.select({ latest: max(projectSubmission.version) }).from(projectSubmission)
      .where(eq(projectSubmission.projectId, projectId));
    await tx.insert(projectSubmission).values({
      id: crypto.randomUUID(), projectId, version: (result?.latest ?? 0) + 1,
    });
  });
  revalidatePath(`/dashboard/projects/${projectId}`);
  redirect(`/dashboard/projects/${projectId}?versionStarted=1`);
}

const submissionFields = z.object({
  projectDescription: z.string().trim().min(30).max(5000),
  process: z.string().trim().min(30).max(5000),
  outcomes: z.string().trim().min(20).max(3000),
});

export async function saveSubmissionDraft(formData: FormData) {
  const session = await requireRole(["learner"]);
  const submissionId = z.string().uuid().parse(formData.get("submissionId"));
  const values = z.object({
    projectDescription: z.string().trim().max(5000),
    process: z.string().trim().max(5000),
    outcomes: z.string().trim().max(3000),
  }).parse({ projectDescription: formData.get("projectDescription"), process: formData.get("process"), outcomes: formData.get("outcomes") });
  requireDatabase();
  const projectId = await requireTransactionDatabase().transaction(async (tx) => {
    const [draft] = await tx.select({ submissionId: projectSubmission.id, projectId: learnerProject.id })
      .from(projectSubmission).innerJoin(learnerProject, eq(projectSubmission.projectId, learnerProject.id))
      .where(and(eq(projectSubmission.id, submissionId), eq(learnerProject.learnerId, session.user.id), eq(projectSubmission.status, "draft")))
      .for("update").limit(1);
    if (!draft) throw new Error("Draft not found or already submitted.");
    const [saved] = await tx.update(projectSubmission).set(values)
      .where(and(eq(projectSubmission.id, draft.submissionId), eq(projectSubmission.status, "draft")))
      .returning({ id: projectSubmission.id });
    if (!saved) throw new Error("This submission is no longer a draft.");
    return draft.projectId;
  });
  revalidatePath(`/dashboard/projects/${projectId}`);
  redirect(`/dashboard/projects/${projectId}?saved=1`);
}

export async function addEvidenceLink(formData: FormData) {
  const session = await requireRole(["learner"]);
  const submissionId = z.string().uuid().parse(formData.get("submissionId"));
  const values = z.object({ title: z.string().trim().min(2).max(100), url: z.string().url().max(2000) })
    .parse({ title: formData.get("title"), url: formData.get("url") });
  const parsedUrl = new URL(values.url);
  if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") throw new Error("Evidence links must use HTTP or HTTPS.");
  requireDatabase();
  const projectId = await requireTransactionDatabase().transaction(async (tx) => {
    const [draft] = await tx.select({ submissionId: projectSubmission.id, projectId: learnerProject.id })
      .from(projectSubmission).innerJoin(learnerProject, eq(projectSubmission.projectId, learnerProject.id))
      .where(and(eq(projectSubmission.id, submissionId), eq(learnerProject.learnerId, session.user.id), eq(projectSubmission.status, "draft")))
      .for("update").limit(1);
    if (!draft) throw new Error("Draft not found or already submitted.");
    await tx.insert(submissionEvidence).values({
      id: crypto.randomUUID(), submissionId: draft.submissionId, kind: "link", ...values,
    });
    return draft.projectId;
  });
  revalidatePath(`/dashboard/projects/${projectId}`);
  redirect(`/dashboard/projects/${projectId}`);
}

export async function attachEvidenceFile(formData: FormData) {
  const session = await requireRole(["learner"]);
  const uploadSessionId = z.string().uuid().parse(formData.get("uploadSessionId"));
  const title = z.string().trim().min(2).max(100).parse(formData.get("title"));
  requireDatabase();
  const projectId = await requireTransactionDatabase().transaction(async (tx) => {
    const [pending] = await tx.select().from(uploadSession)
      .where(and(eq(uploadSession.id, uploadSessionId), eq(uploadSession.userId, session.user.id)))
      .for("update").limit(1);
    if (!pending || pending.usedAt || pending.expiresAt <= new Date()) {
      throw new Error("This upload has expired. Please upload the file again.");
    }
    const [draft] = await tx.select({ submission: projectSubmission, project: learnerProject })
      .from(projectSubmission).innerJoin(learnerProject, eq(projectSubmission.projectId, learnerProject.id))
      .where(and(
        eq(projectSubmission.id, pending.submissionId),
        eq(learnerProject.learnerId, session.user.id),
        eq(projectSubmission.status, "draft"),
      )).for("update").limit(1);
    if (!draft) throw new Error("Draft not found or already submitted.");
    const [claimed] = await tx.update(uploadSession).set({ usedAt: new Date() })
      .where(and(eq(uploadSession.id, pending.id), isNull(uploadSession.usedAt)))
      .returning({ id: uploadSession.id });
    if (!claimed) throw new Error("This upload has already been attached.");
    await tx.insert(submissionEvidence).values({
      id: crypto.randomUUID(), submissionId: draft.submission.id, kind: "file", title,
      objectKey: pending.objectKey, contentType: pending.contentType, byteSize: pending.byteSize,
    });
    return draft.project.id;
  });
  revalidatePath(`/dashboard/projects/${projectId}`);
  redirect(`/dashboard/projects/${projectId}`);
}

export async function submitSubmission(formData: FormData) {
  const session = await requireRole(["learner"]);
  const submissionId = z.string().uuid().parse(formData.get("submissionId"));
  const values = submissionFields.parse({
    projectDescription: formData.get("projectDescription"),
    process: formData.get("process"),
    outcomes: formData.get("outcomes"),
  });
  const consentRecorded = formData.get("consentRecorded") === "on";
  const integrityConfirmed = formData.get("integrityConfirmed") === "on";
  if (!consentRecorded || !integrityConfirmed) throw new Error("Confirm the consent and integrity statements before submitting.");
  requireDatabase();
  const projectId = await requireTransactionDatabase().transaction(async (tx) => {
    const [draft] = await tx.select({ submissionId: projectSubmission.id, projectId: learnerProject.id })
      .from(projectSubmission).innerJoin(learnerProject, eq(projectSubmission.projectId, learnerProject.id))
      .where(and(eq(projectSubmission.id, submissionId), eq(learnerProject.learnerId, session.user.id), eq(projectSubmission.status, "draft")))
      .for("update").limit(1);
    if (!draft) throw new Error("Draft not found or already submitted.");
    const [evidence] = await tx.select({ id: submissionEvidence.id }).from(submissionEvidence)
      .where(eq(submissionEvidence.submissionId, draft.submissionId)).limit(1);
    if (!evidence) throw new Error("Add at least one evidence link before submitting.");
    const [submitted] = await tx.update(projectSubmission).set({
      ...values,
      consentRecorded,
      integrityConfirmed,
      status: "submitted",
      submittedAt: new Date(),
    }).where(and(eq(projectSubmission.id, draft.submissionId), eq(projectSubmission.status, "draft")))
      .returning({ id: projectSubmission.id });
    if (!submitted) throw new Error("This submission has already been sent. Refresh the page to see its status.");
    return draft.projectId;
  });
  revalidatePath("/dashboard");
  revalidatePath(`/dashboard/projects/${projectId}`);
  redirect(`/dashboard/projects/${projectId}?submitted=1`);
}
