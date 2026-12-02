"use server";

import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth/guards";
import { db } from "@/lib/database";
import { transactionalDb } from "@/lib/database/transaction";
import { auditLog, notification, notificationPreference, opportunity, professionalVerification, user } from "@/lib/database/schema";
import {
  canReviewProfessionalVerification,
  professionalVerificationReviewSchema,
  professionalVerificationSubmissionSchema,
} from "@/features/professional-verification/validation";
import { notificationValues } from "@/features/notifications/service";

function requireDatabase() {
  if (!db || !transactionalDb) throw new Error("Verification changes require the configured database and transaction connection.");
}

function formValues(formData: FormData) {
  return {
    kind: formData.get("kind"), subjectName: formData.get("subjectName"), country: formData.get("country"),
    registrationNumber: formData.get("registrationNumber") ?? "", website: formData.get("website") ?? "",
    qualificationTitle: formData.get("qualificationTitle") ?? "", issuerName: formData.get("issuerName") ?? "",
    evidenceUrl: formData.get("evidenceUrl"), applicantNote: formData.get("applicantNote"),
  };
}

export async function submitProfessionalVerification(formData: FormData) {
  const values = professionalVerificationSubmissionSchema.parse(formValues(formData));
  const actor = await requireRole(values.kind === "organization" ? ["employer"] : ["assessor"]);
  requireDatabase();
  const userId = actor.user.id;
  await transactionalDb!.transaction(async (tx) => {
    // Use the same case -> owner lock order as the reviewer to avoid deadlocks.
    const activeWhere = and(eq(professionalVerification.userId, userId), eq(professionalVerification.kind, values.kind),
      inArray(professionalVerification.status, ["pending", "approved"]));
    await tx.select({ id: professionalVerification.id }).from(professionalVerification).where(activeWhere).for("update").limit(1);
    const [owner] = await tx.select({ id: user.id }).from(user).where(eq(user.id, userId)).for("update").limit(1);
    if (!owner) throw new Error("Your account could not be found.");
    // Recheck after the owner lock so parallel first-time submissions serialize.
    const [active] = await tx.select({ id: professionalVerification.id }).from(professionalVerification).where(activeWhere).limit(1);
    if (active) throw new Error("You already have an active request for this verification type.");
    const id = crypto.randomUUID();
    await tx.insert(professionalVerification).values({
      id, userId, kind: values.kind, subjectName: values.subjectName, country: values.country,
      registrationNumber: values.registrationNumber || null, website: values.website || null,
      qualificationTitle: values.kind === "assessor" ? values.qualificationTitle : null,
      issuerName: values.kind === "assessor" ? values.issuerName : null,
      evidenceUrl: values.evidenceUrl, applicantNote: values.applicantNote,
    });
    await tx.insert(auditLog).values({ id: crypto.randomUUID(), actorId: userId,
      action: `${values.kind}_verification_submitted`, targetType: "professional_verification", targetId: id,
      details: { kind: values.kind } });
  });
  revalidatePath("/employer/verification");
  revalidatePath("/assessor/verification");
  revalidatePath("/admin/verifications");
  redirect(`/${values.kind === "organization" ? "employer" : "assessor"}/verification?submitted=1`);
}

export async function reviewProfessionalVerification(formData: FormData) {
  const actor = await requireRole(["admin"]);
  const values = professionalVerificationReviewSchema.parse({
    caseId: formData.get("caseId"), decision: formData.get("decision"), reviewNote: formData.get("reviewNote") ?? "",
  });
  requireDatabase();
  await transactionalDb!.transaction(async (tx) => {
    const [target] = await tx.select().from(professionalVerification)
      .where(eq(professionalVerification.id, values.caseId)).for("update").limit(1);
    if (!target || !canReviewProfessionalVerification(target.status, values.decision)) {
      throw new Error("This verification case has already changed or the requested decision is not allowed.");
    }
    if (target.userId === actor.user.id) throw new Error("Administrators cannot review their own verification case.");
    const expectedRole = target.kind === "organization" ? "employer" : "assessor";
    const [applicant] = await tx.select({ role: user.role, disabled: user.disabled }).from(user)
      .where(eq(user.id, target.userId)).for("update").limit(1);
    if (!applicant) throw new Error("The applicant account no longer exists.");
    if (values.decision === "approved" && (applicant.role !== expectedRole || applicant.disabled)) {
      throw new Error("Only an active account with the matching workspace role can be verified.");
    }
    const now = new Date();
    await tx.update(professionalVerification).set({ status: values.decision,
      reviewNote: values.reviewNote || null, reviewedBy: actor.user.id, reviewedAt: now, updatedAt: now,
    }).where(and(eq(professionalVerification.id, target.id), eq(professionalVerification.status, target.status)));
    if (target.kind === "organization" && (values.decision === "suspended" || values.decision === "revoked")) {
      const affectedListings = await tx.update(opportunity).set({ status: "closed", updatedAt: now })
        .where(and(eq(opportunity.employerId, target.userId), eq(opportunity.status, "published")))
        .returning({ id: opportunity.id });
      for (const listing of affectedListings) await tx.insert(auditLog).values({ id: crypto.randomUUID(),
        actorId: actor.user.id, action: `opportunity_closed_organization_${values.decision}`,
        targetType: "opportunity", targetId: listing.id, details: { verificationId: target.id } });
    }
    await tx.insert(auditLog).values({ id: crypto.randomUUID(), actorId: actor.user.id,
      action: `professional_verification_${values.decision}`, targetType: "professional_verification", targetId: target.id,
      details: { kind: target.kind, previousStatus: target.status, note: values.reviewNote || null } });
    const [preference] = await tx.select({ enabled: notificationPreference.enabled }).from(notificationPreference)
      .where(and(eq(notificationPreference.userId, target.userId), eq(notificationPreference.category, "verification"))).limit(1);
    if (preference?.enabled !== false) await tx.insert(notification).values(notificationValues({
      userId: target.userId, category: "verification",
      title: values.decision === "approved" ? "Your verification was approved" : `Your verification was ${values.decision}`,
      body: (values.reviewNote || (values.decision === "approved" ? "Your account can now use the verified workflow." : "Open your verification page to review the decision and next steps.")).slice(0, 500),
      href: target.kind === "organization" ? "/employer/verification" : "/assessor/verification",
      dedupeKey: `verification:${target.id}:${values.decision}`,
    }));
  });
  revalidatePath("/admin/verifications");
  revalidatePath("/admin/opportunities");
  revalidatePath("/employer/verification");
  revalidatePath("/assessor/verification");
  redirect("/admin/verifications?updated=1");
}
