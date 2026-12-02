"use server";

import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod/v4";
import { requireRole } from "@/lib/auth/guards";
import { db } from "@/lib/database";
import { transactionalDb } from "@/lib/database/transaction";
import { auditLog, notification, notificationPreference, opportunity, opportunityApplication, professionalVerification, user } from "@/lib/database/schema";
import { allowedApplicationOrigins, opportunityInputSchema } from "@/features/opportunities/validation";
import { notificationValues } from "@/features/notifications/service";

function database() {
  if (!db) throw new Error("The database is not configured.");
  return db;
}

function transactionDatabase() {
  if (!transactionalDb) throw new Error("This opportunity change needs a transaction-capable Neon connection. Configure DATABASE_URL_UNPOOLED and try again.");
  return transactionalDb;
}

function revalidateMarketplace() {
  revalidatePath("/employer/opportunities");
  revalidatePath("/dashboard/opportunities");
  revalidatePath("/admin/opportunities");
}

export async function createOpportunity(formData: FormData) {
  const actor = await requireRole(["employer"]);
  const values = opportunityInputSchema.parse({
    title: formData.get("title"), description: formData.get("description"), industry: formData.get("industry"),
    occupation: formData.get("occupation"), type: formData.get("type"), workMode: formData.get("workMode"),
    location: formData.get("location") ?? "", compensation: formData.get("compensation"),
    voluntary: formData.get("voluntary") === "on",
    requiredSkills: String(formData.get("requiredSkills") ?? "").split(/\r?\n/).map((value) => value.trim()).filter(Boolean),
    mandatoryRequirements: formData.get("mandatoryRequirements"), applicationDeadline: formData.get("applicationDeadline") ?? "",
  });
  const deadline = values.applicationDeadline ? new Date(`${values.applicationDeadline}T23:59:59.999Z`) : null;
  if (deadline && deadline.getTime() <= Date.now()) throw new Error("The application deadline must be in the future.");
  const intent = z.enum(["draft", "review"]).parse(formData.get("intent"));
  const id = crypto.randomUUID();
  await transactionDatabase().transaction(async (tx) => {
    await tx.insert(opportunity).values({
      id, employerId: actor.user.id, title: values.title, description: values.description,
      industry: values.industry, occupation: values.occupation, type: values.type,
      workMode: values.workMode, location: values.location || null, compensation: values.compensation,
      voluntary: values.voluntary, requiredSkills: values.requiredSkills,
      mandatoryRequirements: values.mandatoryRequirements, applicationDeadline: deadline,
      status: intent === "review" ? "pending_review" : "draft",
    });
    await tx.insert(auditLog).values({
      id: crypto.randomUUID(), actorId: actor.user.id, action: intent === "review" ? "opportunity_submitted_for_review" : "opportunity_draft_created",
      targetType: "opportunity", targetId: id, details: { type: values.type, voluntary: values.voluntary },
    });
  });
  revalidateMarketplace();
  redirect(`/employer/opportunities?${intent === "review" ? "submitted=1" : "saved=1"}`);
}

export async function reviewOpportunity(formData: FormData) {
  const actor = await requireRole(["admin"]);
  const values = z.object({ opportunityId: z.string().uuid(), decision: z.enum(["publish", "reject"]), note: z.string().trim().max(1000) })
    .parse({ opportunityId: formData.get("opportunityId"), decision: formData.get("decision"), note: formData.get("note") ?? "" });
  const nextStatus = values.decision === "publish" ? "published" : "rejected";
  await transactionDatabase().transaction(async (tx) => {
    const [candidate] = await tx.select({ id: opportunity.id, employerId: opportunity.employerId, title: opportunity.title }).from(opportunity)
      .where(eq(opportunity.id, values.opportunityId)).limit(1);
    if (!candidate) throw new Error("This opportunity is no longer awaiting review.");
    if (values.decision === "publish") {
      const [organization] = await tx.select({ id: professionalVerification.id }).from(professionalVerification)
        .where(and(eq(professionalVerification.userId, candidate.employerId),
          eq(professionalVerification.kind, "organization"), eq(professionalVerification.status, "approved")))
        .for("update").limit(1);
      if (!organization) throw new Error("Approve an organization verification before publishing this employer's listing.");
      const [employer] = await tx.select({ role: user.role, disabled: user.disabled }).from(user)
        .where(eq(user.id, candidate.employerId)).for("update").limit(1);
      if (employer?.role !== "employer" || employer.disabled) throw new Error("Only an active employer can publish an opportunity.");
    }
    const [target] = await tx.select({ id: opportunity.id, status: opportunity.status, employerId: opportunity.employerId }).from(opportunity)
      .where(eq(opportunity.id, candidate.id)).for("update").limit(1);
    if (!target || target.status !== "pending_review" || target.employerId !== candidate.employerId) throw new Error("This opportunity is no longer awaiting review.");
    await tx.update(opportunity).set({ status: nextStatus, reviewNote: values.note || null, reviewedBy: actor.user.id, reviewedAt: new Date(), updatedAt: new Date() })
      .where(and(eq(opportunity.id, target.id), eq(opportunity.status, "pending_review")));
    await tx.insert(auditLog).values({ id: crypto.randomUUID(), actorId: actor.user.id, action: `opportunity_${nextStatus}`, targetType: "opportunity", targetId: target.id, details: { note: values.note || null } });
    const [preference] = await tx.select({ enabled: notificationPreference.enabled }).from(notificationPreference)
      .where(and(eq(notificationPreference.userId, target.employerId), eq(notificationPreference.category, "opportunity"))).limit(1);
    if (preference?.enabled !== false) await tx.insert(notification).values(notificationValues({
        userId: target.employerId, category: "opportunity",
        title: values.decision === "publish" ? "Your opportunity is published" : "Your opportunity needs an update",
        body: values.decision === "publish" ? `“${candidate.title}” is now visible to learners.` : `“${candidate.title}” was not approved. Review the administrator’s note and update your listing.`,
        href: "/employer/opportunities", dedupeKey: `opportunity:${target.id}:${nextStatus}`,
      }));
  });
  revalidateMarketplace();
  redirect("/admin/opportunities?updated=1");
}

export async function closeOpportunity(formData: FormData) {
  const actor = await requireRole(["employer"]);
  const opportunityId = z.string().uuid().parse(formData.get("opportunityId"));
  database();
  await transactionDatabase().transaction(async (tx) => {
    const [listing] = await tx.select({ id: opportunity.id, status: opportunity.status }).from(opportunity)
      .where(and(eq(opportunity.id, opportunityId), eq(opportunity.employerId, actor.user.id))).for("update").limit(1);
    if (!listing || listing.status !== "published") throw new Error("Only your published opportunities can be closed.");
    await tx.update(opportunity).set({ status: "closed", updatedAt: new Date() }).where(and(eq(opportunity.id, listing.id), eq(opportunity.status, "published")));
    await tx.insert(auditLog).values({ id: crypto.randomUUID(), actorId: actor.user.id, action: "opportunity_closed", targetType: "opportunity", targetId: listing.id, details: {} });
  });
  revalidateMarketplace();
  redirect("/employer/opportunities?closed=1");
}

export async function applyToOpportunity(formData: FormData) {
  const actor = await requireRole(["learner"]);
  const values = z.object({ opportunityId: z.string().uuid(), statement: z.string().trim().min(30).max(3000) })
    .parse({ opportunityId: formData.get("opportunityId"), statement: formData.get("statement") });
  database();
  const created = await transactionDatabase().transaction(async (tx) => {
    const [listing] = await tx.select({ id: opportunity.id, employerId: opportunity.employerId, title: opportunity.title, deadline: opportunity.applicationDeadline })
      .from(opportunity).where(and(eq(opportunity.id, values.opportunityId), eq(opportunity.status, "published"))).for("update").limit(1);
    if (!listing) throw new Error("This opportunity is not available for applications.");
    if (listing.deadline && listing.deadline.getTime() <= Date.now()) throw new Error("The application deadline has passed.");
    const [application] = await tx.insert(opportunityApplication).values({
      id: crypto.randomUUID(), opportunityId: listing.id, candidateId: actor.user.id, statement: values.statement,
    }).onConflictDoNothing({ target: [opportunityApplication.opportunityId, opportunityApplication.candidateId] }).returning({ id: opportunityApplication.id });
    if (application) {
      await tx.insert(auditLog).values({ id: crypto.randomUUID(), actorId: actor.user.id, action: "opportunity_application_submitted", targetType: "opportunity", targetId: listing.id, details: {} });
      const [preference] = await tx.select({ enabled: notificationPreference.enabled }).from(notificationPreference)
        .where(and(eq(notificationPreference.userId, listing.employerId), eq(notificationPreference.category, "application"))).limit(1);
      if (preference?.enabled !== false) await tx.insert(notification).values(notificationValues({
        userId: listing.employerId, category: "application", title: "A learner applied",
        body: `A learner applied for “${listing.title}”. Review the application when you’re ready.`,
        href: "/employer/opportunities", dedupeKey: `application:${application.id}:submitted`,
      }));
    }
    return application;
  });
  revalidateMarketplace();
  redirect(created ? "/dashboard/opportunities?applied=1" : "/dashboard/opportunities?duplicate=1");
}

export async function withdrawOpportunityApplication(formData: FormData) {
  const actor = await requireRole(["learner"]);
  const applicationId = z.string().uuid().parse(formData.get("applicationId"));
  database();
  await transactionDatabase().transaction(async (tx) => {
    const [application] = await tx.select({ id: opportunityApplication.id, status: opportunityApplication.status })
      .from(opportunityApplication).where(and(eq(opportunityApplication.id, applicationId), eq(opportunityApplication.candidateId, actor.user.id)))
      .for("update").limit(1);
    if (!application || !["submitted", "under_review"].includes(application.status)) throw new Error("This application can no longer be withdrawn.");
    await tx.update(opportunityApplication).set({ status: "withdrawn", updatedAt: new Date() }).where(eq(opportunityApplication.id, application.id));
    await tx.insert(auditLog).values({ id: crypto.randomUUID(), actorId: actor.user.id, action: "opportunity_application_withdrawn", targetType: "opportunity_application", targetId: application.id, details: {} });
  });
  revalidateMarketplace();
  redirect("/dashboard/opportunities?withdrawn=1");
}

export async function updateApplicationStatus(formData: FormData) {
  const actor = await requireRole(["employer"]);
  const values = z.object({ applicationId: z.string().uuid(), status: z.enum(["under_review", "interview", "offered", "declined"]) })
    .parse({ applicationId: formData.get("applicationId"), status: formData.get("status") });
  const from = allowedApplicationOrigins(values.status);
  database();
  await transactionDatabase().transaction(async (tx) => {
    const ownershipQuery = tx.select({ id: opportunity.id }).from(opportunity).where(eq(opportunity.employerId, actor.user.id));
    const [application] = await tx.select({ id: opportunityApplication.id, status: opportunityApplication.status, candidateId: opportunityApplication.candidateId })
      .from(opportunityApplication).where(and(eq(opportunityApplication.id, values.applicationId), inArray(opportunityApplication.opportunityId, ownershipQuery)))
      .for("update").limit(1);
    if (!application || !from.some((status) => status === application.status)) throw new Error("Application not found or the requested status change is not allowed.");
    await tx.update(opportunityApplication).set({ status: values.status, updatedAt: new Date() })
      .where(and(eq(opportunityApplication.id, application.id), eq(opportunityApplication.status, application.status)));
    await tx.insert(auditLog).values({ id: crypto.randomUUID(), actorId: actor.user.id, action: `opportunity_application_${values.status}`, targetType: "opportunity_application", targetId: application.id, details: { previousStatus: application.status } });
    const [preference] = await tx.select({ enabled: notificationPreference.enabled }).from(notificationPreference)
      .where(and(eq(notificationPreference.userId, application.candidateId), eq(notificationPreference.category, "application"))).limit(1);
    if (preference?.enabled !== false) await tx.insert(notification).values(notificationValues({
      userId: application.candidateId, category: "application", title: "Your application has an update",
      body: `The employer moved your application to ${values.status.replaceAll("_", " ")}.`,
      href: "/dashboard/opportunities", dedupeKey: `application:${application.id}:${values.status}`,
    }));
  });
  revalidateMarketplace();
  redirect("/employer/opportunities?applicationUpdated=1");
}
