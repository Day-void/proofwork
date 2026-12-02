"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod/v4";
import { requireRole } from "@/lib/auth/guards";
import { db } from "@/lib/database";
import { learnerSkill } from "@/lib/database/schema";
import { learnerSkillSchema, normalizeSkillName } from "@/features/passport/skills";

function database() {
  if (!db) throw new Error("The database is not configured.");
  return db;
}

function refreshPassport() {
  revalidatePath("/dashboard/passport");
  revalidatePath("/dashboard");
  revalidatePath("/employer");
}

export async function addLearnerSkill(formData: FormData) {
  const session = await requireRole(["learner"]);
  const parsed = learnerSkillSchema.parse({
    name: formData.get("name"),
    industry: formData.get("industry") ?? "",
    occupation: formData.get("occupation") ?? "",
    proficiency: formData.get("proficiency"),
  });
  const values = { ...parsed, name: normalizeSkillName(parsed.name), industry: parsed.industry || null, occupation: parsed.occupation || null };
  const [inserted] = await database().insert(learnerSkill).values({ id: crypto.randomUUID(), learnerId: session.user.id, ...values })
    .onConflictDoNothing({ target: [learnerSkill.learnerId, learnerSkill.name] }).returning({ id: learnerSkill.id });
  refreshPassport();
  redirect(inserted ? "/dashboard/passport?saved=1" : "/dashboard/passport?duplicate=1");
}

export async function removeLearnerSkill(formData: FormData) {
  const session = await requireRole(["learner"]);
  const skillId = z.string().uuid().parse(formData.get("skillId"));
  const [removed] = await database().delete(learnerSkill)
    .where(and(eq(learnerSkill.id, skillId), eq(learnerSkill.learnerId, session.user.id)))
    .returning({ id: learnerSkill.id });
  if (!removed) throw new Error("That skill could not be removed. Refresh the page and try again.");
  refreshPassport();
  redirect("/dashboard/passport?removed=1");
}
