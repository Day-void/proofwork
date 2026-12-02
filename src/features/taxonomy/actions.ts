"use server";

import { and, eq, or } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod/v4";
import { requireRole } from "@/lib/auth/guards";
import { db } from "@/lib/database";
import { transactionalDb } from "@/lib/database/transaction";
import { auditLog, taxonomyOccupationSkill, taxonomyTerm, taxonomyTermKinds } from "@/lib/database/schema";
import { isValidTaxonomyParent, normalizeTaxonomyLabel, taxonomySlug } from "@/lib/domain/taxonomy.mjs";

function transactionDatabase() {
  if (!db || !transactionalDb) {
    throw new Error("The database and transaction-capable DATABASE_URL_UNPOOLED connection must be configured.");
  }
  return transactionalDb;
}

const proficiencySchema = z.enum(["learning", "capable", "advanced"]);

export async function createTaxonomyTerm(formData: FormData) {
  const actor = await requireRole(["admin"]);
  const values = z.object({
    kind: z.enum(taxonomyTermKinds),
    label: z.string().trim().min(2).max(120),
    description: z.string().trim().max(1000).optional().default(""),
    parentId: z.string().max(100).optional().default(""),
    classificationScheme: z.string().trim().max(120).optional().default(""),
    externalCode: z.string().trim().max(120).optional().default(""),
  }).parse({
    kind: formData.get("kind"), label: formData.get("label"), description: formData.get("description") ?? "",
    parentId: formData.get("parentId") ?? "", classificationScheme: formData.get("classificationScheme") ?? "",
    externalCode: formData.get("externalCode") ?? "",
  });
  const label = normalizeTaxonomyLabel(values.label);
  const slug = taxonomySlug(label);
  if (!slug) throw new Error("Enter a label containing letters or numbers.");
  if (Boolean(values.classificationScheme) !== Boolean(values.externalCode)) {
    throw new Error("Enter both external classification fields, or leave both blank.");
  }
  const parentId = values.parentId || null;

  await transactionDatabase().transaction(async (tx) => {
    let parentKind: string | null = null;
    if (parentId) {
      const [parent] = await tx.select({ id: taxonomyTerm.id, kind: taxonomyTerm.kind, isActive: taxonomyTerm.isActive })
        .from(taxonomyTerm).where(eq(taxonomyTerm.id, parentId)).for("update").limit(1);
      if (!parent || !parent.isActive) throw new Error("Choose an active parent term.");
      parentKind = parent.kind;
    }
    if (!isValidTaxonomyParent(values.kind, parentKind)) {
      throw new Error(values.kind === "industry" || values.kind === "skill_category"
        ? "This term type cannot have a parent."
        : `Choose an active ${values.kind === "occupation" ? "industry" : "skill category"} parent.`);
    }
    const id = crypto.randomUUID();
    await tx.insert(taxonomyTerm).values({
      id, kind: values.kind, parentId, slug, label, description: values.description || null,
      classificationScheme: values.classificationScheme || null, externalCode: values.externalCode || null,
      createdBy: actor.user.id,
    });
    await tx.insert(auditLog).values({
      id: crypto.randomUUID(), actorId: actor.user.id, action: "taxonomy_term_created", targetType: "taxonomy_term", targetId: id,
      details: { kind: values.kind, label, parentId },
    });
  });
  revalidatePath("/admin/taxonomy");
  redirect("/admin/taxonomy?created=1");
}

export async function deactivateTaxonomyTerm(formData: FormData) {
  const actor = await requireRole(["admin"]);
  const id = z.string().min(1).max(100).parse(formData.get("termId"));
  await transactionDatabase().transaction(async (tx) => {
    const [term] = await tx.select().from(taxonomyTerm).where(eq(taxonomyTerm.id, id)).for("update").limit(1);
    if (!term) throw new Error("Taxonomy term not found.");
    if (!term.isActive) return;
    const [child] = await tx.select({ id: taxonomyTerm.id }).from(taxonomyTerm)
      .where(and(eq(taxonomyTerm.parentId, id), eq(taxonomyTerm.isActive, true))).limit(1);
    const [mapping] = await tx.select({ id: taxonomyOccupationSkill.id }).from(taxonomyOccupationSkill)
      .where(and(or(eq(taxonomyOccupationSkill.occupationId, id), eq(taxonomyOccupationSkill.skillId, id)), eq(taxonomyOccupationSkill.isActive, true))).limit(1);
    if (child || mapping) throw new Error("Deactivate the active child terms and occupation-skill mappings first.");
    await tx.update(taxonomyTerm).set({ isActive: false, updatedAt: new Date() }).where(eq(taxonomyTerm.id, id));
    await tx.insert(auditLog).values({
      id: crypto.randomUUID(), actorId: actor.user.id, action: "taxonomy_term_deactivated", targetType: "taxonomy_term", targetId: id,
      details: { kind: term.kind, label: term.label },
    });
  });
  revalidatePath("/admin/taxonomy");
  redirect("/admin/taxonomy?updated=1");
}

export async function saveOccupationSkillMapping(formData: FormData) {
  const actor = await requireRole(["admin"]);
  const values = z.object({
    occupationId: z.string().min(1).max(100), skillId: z.string().min(1).max(100),
    suggestedProficiency: proficiencySchema.optional(),
  }).parse({
    occupationId: formData.get("occupationId"), skillId: formData.get("skillId"),
    suggestedProficiency: formData.get("suggestedProficiency") || undefined,
  });
  await transactionDatabase().transaction(async (tx) => {
    const lockedTerms = await tx.select({ id: taxonomyTerm.id, kind: taxonomyTerm.kind, isActive: taxonomyTerm.isActive })
      .from(taxonomyTerm).where(or(eq(taxonomyTerm.id, values.occupationId), eq(taxonomyTerm.id, values.skillId)))
      .orderBy(taxonomyTerm.id).for("update");
    const occupation = lockedTerms.find((term) => term.id === values.occupationId);
    const skill = lockedTerms.find((term) => term.id === values.skillId);
    if (!occupation?.isActive || occupation.kind !== "occupation") throw new Error("Choose an active occupation.");
    if (!skill?.isActive || skill.kind !== "skill") throw new Error("Choose an active skill.");
    const [existing] = await tx.select({ id: taxonomyOccupationSkill.id, isActive: taxonomyOccupationSkill.isActive })
      .from(taxonomyOccupationSkill).where(and(
        eq(taxonomyOccupationSkill.occupationId, values.occupationId), eq(taxonomyOccupationSkill.skillId, values.skillId),
      )).for("update").limit(1);
    if (existing?.isActive) throw new Error("This occupation already has that skill mapping.");
    const now = new Date();
    const mappingId = existing?.id ?? crypto.randomUUID();
    if (existing) {
      await tx.update(taxonomyOccupationSkill).set({ isActive: true, suggestedProficiency: values.suggestedProficiency ?? null, updatedAt: now })
        .where(eq(taxonomyOccupationSkill.id, mappingId));
    } else {
      await tx.insert(taxonomyOccupationSkill).values({
        id: mappingId, occupationId: values.occupationId, skillId: values.skillId,
        suggestedProficiency: values.suggestedProficiency ?? null, createdBy: actor.user.id,
      });
    }
    await tx.insert(auditLog).values({
      id: crypto.randomUUID(), actorId: actor.user.id, action: "taxonomy_occupation_skill_saved", targetType: "taxonomy_occupation_skill", targetId: mappingId,
      details: { occupationId: values.occupationId, skillId: values.skillId, suggestedProficiency: values.suggestedProficiency ?? null },
    });
  });
  revalidatePath("/admin/taxonomy");
  redirect("/admin/taxonomy?mapped=1");
}

export async function deactivateOccupationSkillMapping(formData: FormData) {
  const actor = await requireRole(["admin"]);
  const id = z.string().min(1).max(100).parse(formData.get("mappingId"));
  await transactionDatabase().transaction(async (tx) => {
    const [mapping] = await tx.select().from(taxonomyOccupationSkill)
      .where(eq(taxonomyOccupationSkill.id, id)).for("update").limit(1);
    if (!mapping) throw new Error("Occupation-skill mapping not found.");
    if (!mapping.isActive) return;
    await tx.update(taxonomyOccupationSkill).set({ isActive: false, updatedAt: new Date() })
      .where(eq(taxonomyOccupationSkill.id, id));
    await tx.insert(auditLog).values({
      id: crypto.randomUUID(), actorId: actor.user.id, action: "taxonomy_occupation_skill_deactivated", targetType: "taxonomy_occupation_skill", targetId: id,
      details: { occupationId: mapping.occupationId, skillId: mapping.skillId },
    });
  });
  revalidatePath("/admin/taxonomy");
  redirect("/admin/taxonomy?updated=1");
}
