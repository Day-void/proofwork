import type { Metadata } from "next";
import { asc, eq } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { Tags } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { WorkspaceHeader } from "@/components/dashboard/workspace-header";
import { createTaxonomyTerm, deactivateOccupationSkillMapping, deactivateTaxonomyTerm, saveOccupationSkillMapping } from "@/features/taxonomy/actions";
import { requireRole } from "@/lib/auth/guards";
import { db } from "@/lib/database";
import { taxonomyOccupationSkill, taxonomyTerm } from "@/lib/database/schema";

export const metadata: Metadata = { title: "Industry and skills taxonomy" };

const kindLabels = { industry: "Industry", occupation: "Occupation", skill_category: "Skill category", skill: "Skill" } as const;

export default async function AdminTaxonomyPage({ searchParams }: { searchParams: Promise<{ created?: string; updated?: string; mapped?: string }> }) {
  await requireRole(["admin"]);
  const query = await searchParams;
  if (!db) return <main className="p-8">The database is not configured.</main>;
  const parentTerm = alias(taxonomyTerm, "parent_term");
  const occupationTerm = alias(taxonomyTerm, "occupation_term");
  const skillTerm = alias(taxonomyTerm, "skill_term");
  const [terms, mappings] = await Promise.all([
    db.select({ term: taxonomyTerm, parentLabel: parentTerm.label }).from(taxonomyTerm)
      .leftJoin(parentTerm, eq(parentTerm.id, taxonomyTerm.parentId)).orderBy(asc(taxonomyTerm.kind), asc(taxonomyTerm.label)),
    db.select({ mapping: taxonomyOccupationSkill, occupation: occupationTerm, skill: skillTerm })
      .from(taxonomyOccupationSkill)
      .innerJoin(occupationTerm, eq(taxonomyOccupationSkill.occupationId, occupationTerm.id))
      .innerJoin(skillTerm, eq(taxonomyOccupationSkill.skillId, skillTerm.id))
      .where(eq(taxonomyOccupationSkill.isActive, true)).orderBy(asc(occupationTerm.label), asc(skillTerm.label)),
  ]);
  const activeTerms = terms.filter(({ term }) => term.isActive);
  const industries = activeTerms.filter(({ term }) => term.kind === "industry");
  const categories = activeTerms.filter(({ term }) => term.kind === "skill_category");
  const occupations = activeTerms.filter(({ term }) => term.kind === "occupation");
  const skills = activeTerms.filter(({ term }) => term.kind === "skill");
  const updated = query.created === "1" ? "Taxonomy term added." : query.mapped === "1" ? "Occupation and skill linked." : query.updated === "1" ? "Taxonomy updated." : null;

  return <main className="min-h-screen bg-surface-50 text-navy-950">
    <WorkspaceHeader kind="admin" label="Industry and skills taxonomy" />
    <div className="mx-auto max-w-6xl px-5 py-8 sm:px-8">
      <div className="flex items-start gap-3"><span className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent-50 text-accent-800"><Tags aria-hidden="true" /></span><div><Badge variant="secondary" className="bg-accent-50 text-accent-800">Admin catalog</Badge><h1 className="mt-2 text-3xl font-semibold tracking-tight">Industries, occupations, and skills</h1><p className="mt-2 max-w-3xl text-sm leading-6 text-surface-600">Maintain ProofWork’s editable catalog and connect skills to occupations. This catalog is editorial and does not imply alignment with or approval by an external professional standard. Existing free-text opportunity and learner entries remain supported.</p></div></div>
      {updated && <p role="status" className="mt-5 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">{updated}</p>}

      <section aria-labelledby="add-term-title" className="mt-7 rounded-xl border border-surface-200 bg-white p-5 sm:p-6">
        <h2 id="add-term-title" className="text-xl font-semibold">Add a catalog term</h2>
        <p className="mt-1 text-sm text-surface-600">Occupations belong to an industry. Skills belong to a skill category. Labels can be changed later by deactivating the old entry and adding a replacement.</p>
        <form action={createTaxonomyTerm} className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-medium">Term type<select name="kind" required defaultValue="industry" className="mt-1.5 min-h-10 w-full rounded-lg border border-surface-300 bg-white px-3"><option value="industry">Industry</option><option value="occupation">Occupation</option><option value="skill_category">Skill category</option><option value="skill">Skill</option></select></label>
          <label className="text-sm font-medium">Parent term <select name="parentId" defaultValue="" className="mt-1.5 min-h-10 w-full rounded-lg border border-surface-300 bg-white px-3"><option value="">No parent</option><optgroup label="Industries">{industries.map(({ term }) => <option key={term.id} value={term.id}>{term.label}</option>)}</optgroup><optgroup label="Skill categories">{categories.map(({ term }) => <option key={term.id} value={term.id}>{term.label}</option>)}</optgroup></select><span className="mt-1 block text-xs font-normal text-surface-500">Required for occupations and skills.</span></label>
          <label className="text-sm font-medium sm:col-span-2">Label<input name="label" required minLength={2} maxLength={120} className="mt-1.5 min-h-10 w-full rounded-lg border border-surface-300 px-3" placeholder="e.g. Software development" /></label>
          <label className="text-sm font-medium sm:col-span-2">Description <span className="font-normal text-surface-500">(optional)</span><textarea name="description" rows={2} maxLength={1000} className="mt-1.5 w-full rounded-lg border border-surface-300 px-3 py-2" placeholder="A short editorial description" /></label>
          <label className="text-sm font-medium">External scheme <span className="font-normal text-surface-500">(optional)</span><input name="classificationScheme" maxLength={120} className="mt-1.5 min-h-10 w-full rounded-lg border border-surface-300 px-3" placeholder="Only if mapped and verified" /></label>
          <label className="text-sm font-medium">External code <span className="font-normal text-surface-500">(optional)</span><input name="externalCode" maxLength={120} className="mt-1.5 min-h-10 w-full rounded-lg border border-surface-300 px-3" placeholder="Code from that scheme" /></label>
          <div className="sm:col-span-2"><Button type="submit" className="bg-navy-900 text-white">Add term</Button></div>
        </form>
      </section>

      <section aria-labelledby="mapping-title" className="mt-6 rounded-xl border border-surface-200 bg-white p-5 sm:p-6">
        <h2 id="mapping-title" className="text-xl font-semibold">Connect a skill to an occupation</h2>
        <p className="mt-1 text-sm text-surface-600">Suggested proficiency is a starting point for discovery, not a score, requirement, or assessment result.</p>
        {occupations.length && skills.length ? <form action={saveOccupationSkillMapping} className="mt-4 grid items-end gap-3 sm:grid-cols-[1fr_1fr_1fr_auto]">
          <label className="text-sm font-medium">Occupation<select name="occupationId" required className="mt-1.5 min-h-10 w-full rounded-lg border border-surface-300 bg-white px-3">{occupations.map(({ term }) => <option key={term.id} value={term.id}>{term.label}</option>)}</select></label>
          <label className="text-sm font-medium">Skill<select name="skillId" required className="mt-1.5 min-h-10 w-full rounded-lg border border-surface-300 bg-white px-3">{skills.map(({ term, parentLabel }) => <option key={term.id} value={term.id}>{term.label}{parentLabel ? ` · ${parentLabel}` : ""}</option>)}</select></label>
          <label className="text-sm font-medium">Suggested level<select name="suggestedProficiency" defaultValue="" className="mt-1.5 min-h-10 w-full rounded-lg border border-surface-300 bg-white px-3"><option value="">No suggestion</option><option value="learning">Learning</option><option value="capable">Capable</option><option value="advanced">Advanced</option></select></label>
          <Button type="submit" className="bg-navy-900 text-white">Save link</Button>
        </form> : <p className="mt-4 rounded-lg bg-surface-50 p-3 text-sm text-surface-600">Add at least one occupation and one skill before creating a link.</p>}
        <div className="mt-5 divide-y divide-surface-100">{mappings.map(({ mapping, occupation, skill }) => <div key={mapping.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><p className="text-sm"><span className="font-medium">{occupation.label}</span><span className="px-2 text-surface-400" aria-hidden="true">→</span>{skill.label}<span className="ml-2 text-xs text-surface-500">{mapping.suggestedProficiency ? `Suggested: ${mapping.suggestedProficiency}` : "No suggested level"}</span></p><form action={deactivateOccupationSkillMapping}><input type="hidden" name="mappingId" value={mapping.id} /><Button type="submit" size="sm" variant="outline">Deactivate link</Button></form></div>)}{mappings.length === 0 && <p className="py-3 text-sm text-surface-500">No occupation-skill links yet.</p>}</div>
      </section>

      <section aria-labelledby="catalog-title" className="mt-6 rounded-xl border border-surface-200 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2"><div><h2 id="catalog-title" className="text-xl font-semibold">Catalog terms</h2><p className="mt-1 text-sm text-surface-600">{activeTerms.length} active · {terms.length - activeTerms.length} inactive. Inactive entries are retained for history.</p></div></div>
        <div className="mt-4 divide-y divide-surface-100">{terms.map(({ term, parentLabel }) => <article key={term.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><div className="flex flex-wrap items-center gap-2"><h3 className="font-medium">{term.label}</h3><Badge variant={term.isActive ? "secondary" : "outline"} className={term.isActive ? "bg-accent-50 text-accent-800" : ""}>{term.isActive ? "Active" : "Inactive"}</Badge><span className="text-xs text-surface-500">{kindLabels[term.kind]}{parentLabel ? ` · ${parentLabel}` : ""}</span></div>{term.description && <p className="mt-1 text-sm text-surface-600">{term.description}</p>}{term.classificationScheme && <p className="mt-1 text-xs text-surface-500">External reference: {term.classificationScheme} / {term.externalCode}</p>}</div>{term.isActive && <form action={deactivateTaxonomyTerm}><input type="hidden" name="termId" value={term.id} /><Button type="submit" size="sm" variant="outline">Deactivate</Button></form>}</article>)}{terms.length === 0 && <p className="py-6 text-sm text-surface-500">No terms have been added yet. Add a small, reviewed catalog before connecting it to learner or employer workflows.</p>}</div>
      </section>
    </div>
  </main>;
}
