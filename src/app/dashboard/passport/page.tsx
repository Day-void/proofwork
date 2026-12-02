import type { Metadata } from "next";
import Link from "next/link";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { ArrowLeft, BadgeCheck, BriefcaseBusiness, CircleHelp, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { WorkspaceHeader } from "@/components/dashboard/workspace-header";
import { addLearnerSkill, removeLearnerSkill } from "@/features/passport/actions";
import { requireRole } from "@/lib/auth/guards";
import { db } from "@/lib/database";
import { assessorReview, assessmentRole, competencyRating, learnerProfile, learnerProject, learnerSkill, projectSubmission, rubricCriterion, rubricVersion, verificationRequest } from "@/lib/database/schema";

export const metadata: Metadata = { title: "Skills Passport" };

export default async function SkillsPassportPage({ searchParams }: { searchParams: Promise<{ saved?: string; removed?: string; duplicate?: string }> }) {
  const session = await requireRole(["learner"]);
  if (!db) throw new Error("The Skills Passport requires a configured database.");
  const [profile, skills, projects, records] = await Promise.all([
    db.select().from(learnerProfile).where(eq(learnerProfile.userId, session.user.id)).limit(1),
    db.select().from(learnerSkill).where(eq(learnerSkill.learnerId, session.user.id)).orderBy(asc(learnerSkill.name)),
    db.select().from(learnerProject).where(eq(learnerProject.learnerId, session.user.id)).orderBy(desc(learnerProject.updatedAt)),
    db.select({ request: verificationRequest, role: assessmentRole, rubric: rubricVersion })
      .from(verificationRequest).innerJoin(assessmentRole, eq(verificationRequest.roleId, assessmentRole.id))
      .innerJoin(rubricVersion, eq(verificationRequest.rubricVersionId, rubricVersion.id))
      .where(and(eq(verificationRequest.learnerId, session.user.id), eq(verificationRequest.status, "approved")))
      .orderBy(desc(verificationRequest.completedAt)),
  ]);
  const query = await searchParams;
  const submissions = projects.length
    ? await db.select({ submission: projectSubmission, projectTitle: learnerProject.title, skillArea: learnerProject.skillArea })
      .from(projectSubmission).innerJoin(learnerProject, eq(projectSubmission.projectId, learnerProject.id))
      .where(and(inArray(projectSubmission.projectId, projects.map(({ id }) => id)), eq(projectSubmission.status, "submitted")))
      .orderBy(desc(projectSubmission.submittedAt))
    : [];
  const reviewIds = records.length
    ? await db.select({ id: assessorReview.id, requestId: assessorReview.requestId }).from(assessorReview)
      .where(and(inArray(assessorReview.requestId, records.map(({ request }) => request.id)), eq(assessorReview.status, "submitted")))
    : [];
  const ratings = reviewIds.length
    ? await db.select({ rating: competencyRating, criterion: rubricCriterion, reviewId: assessorReview.id })
      .from(competencyRating).innerJoin(rubricCriterion, eq(competencyRating.criterionId, rubricCriterion.id))
      .innerJoin(assessorReview, eq(competencyRating.reviewId, assessorReview.id))
      .where(inArray(competencyRating.reviewId, reviewIds.map(({ id }) => id))).orderBy(asc(rubricCriterion.sortOrder))
    : [];
  const reviewById = new Map(reviewIds.map(({ id, requestId }) => [id, requestId]));
  const feedback = query.saved === "1" ? "Skill added to your passport." : query.removed === "1" ? "Skill removed from your passport." : query.duplicate === "1" ? "That skill is already in your Passport." : null;

  return <main className="min-h-screen bg-surface-50 text-navy-950">
    <WorkspaceHeader kind="learner" label="Skills Passport" />
    <div className="mx-auto max-w-6xl px-5 py-8 sm:px-8 sm:py-10">
      <Link href="/dashboard" className="inline-flex items-center gap-2 text-sm text-surface-600 hover:text-navy-900"><ArrowLeft size={16} /> Back to workspace</Link>
      <div className="mt-5 flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl"><Badge variant="secondary" className="bg-accent-50 text-accent-800">Your record</Badge><h1 className="mt-3 text-3xl font-semibold tracking-[-.04em] sm:text-4xl">Skills Passport</h1><p className="mt-2 text-sm leading-6 text-surface-600">A private overview of the skills you claim, work you have submitted, and competencies approved through human review.</p></div>
        <Badge variant="outline" className="gap-1.5"><ShieldCheck size={14} /> Private to you</Badge>
      </div>
      {feedback && <p role="status" className="mt-5 rounded-lg bg-accent-50 p-3 text-sm text-accent-900">{feedback}</p>}
      <section className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-6">
          <section aria-labelledby="verified-skills-heading" className="rounded-2xl border border-surface-200 bg-white p-5 shadow-subtle sm:p-6">
            <div className="flex items-start gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-800"><BadgeCheck size={20} /></span><div><h2 id="verified-skills-heading" className="text-lg font-semibold">Human-reviewed competencies</h2><p className="mt-1 text-sm text-surface-600">These come from approved ProofWork assessments. They are different from self-declared skills.</p></div></div>
            {records.length ? <div className="mt-5 space-y-4">{records.map(({ request, role, rubric }) => {
              const items = ratings.filter(({ reviewId }) => reviewById.get(reviewId) === request.id);
              return <article key={request.id} className="rounded-xl border border-surface-200 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-semibold">{role.title}</h3><p className="mt-1 text-xs text-surface-500">{role.targetLevel} · {rubric.title} · Approved {request.completedAt?.toLocaleDateString() ?? "date unavailable"}</p></div><Badge variant="secondary" className="bg-emerald-50 text-emerald-800">Verified assessment</Badge></div>
                {items.length ? <ul className="mt-3 grid gap-2 sm:grid-cols-2">{items.map(({ rating, criterion }) => <li key={rating.id} className="flex items-center justify-between gap-3 rounded-lg bg-surface-50 px-3 py-2 text-sm"><span>{criterion.title}</span><span className="shrink-0 text-xs font-medium capitalize text-accent-800">{rating.rating.replaceAll("_", " ")}</span></li>)}</ul> : <p className="mt-3 text-sm text-surface-500">This approved record does not include criterion-level ratings.</p>}
                <Link href={`/dashboard/reports/${request.id}`} className="mt-3 inline-flex text-sm font-medium text-accent-800 underline underline-offset-2">Open assessment report</Link>
              </article>;
            })}</div> : <div className="mt-5 rounded-xl border border-dashed border-surface-300 bg-surface-50 p-5 text-sm text-surface-600">No approved assessment records yet. Your projects and skills can still be added below.</div>}
          </section>
          <section aria-labelledby="work-heading" className="rounded-2xl border border-surface-200 bg-white p-5 shadow-subtle sm:p-6">
            <div className="flex items-start gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-50 text-accent-800"><BriefcaseBusiness size={19} /></span><div><h2 id="work-heading" className="text-lg font-semibold">Submitted work</h2><p className="mt-1 text-sm text-surface-600">Project records show context for skills you have practised.</p></div></div>
            {submissions.length ? <ul className="mt-4 divide-y divide-surface-100">{submissions.map(({ submission, projectTitle, skillArea }) => <li key={submission.id} className="py-3"><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-medium">{projectTitle}</h3><Badge variant="outline">Version {submission.version}</Badge></div><p className="mt-1 text-sm text-accent-800">{skillArea}</p><p className="mt-1 text-xs text-surface-500">Submitted {submission.submittedAt?.toLocaleDateString() ?? "date unavailable"}</p></li>)}</ul> : <p className="mt-5 rounded-xl border border-dashed border-surface-300 bg-surface-50 p-5 text-sm text-surface-600">Submitted projects will appear here as a record of your work.</p>}
          </section>
        </div>
        <aside className="space-y-5">
          <section aria-labelledby="claimed-skills-heading" className="rounded-2xl border border-surface-200 bg-white p-5 shadow-subtle">
            <div className="flex items-center gap-2"><CircleHelp size={17} className="text-accent-800" /><h2 id="claimed-skills-heading" className="font-semibold">Skills you have added</h2></div>
            <p className="mt-2 text-xs leading-5 text-surface-600">These are your claims, not verified ratings. You can update them by removing and adding them again.</p>
            {skills.length ? <ul className="mt-4 space-y-2">{skills.map((skill) => <li key={skill.id} className="rounded-lg border border-surface-100 p-3"><div className="flex items-start justify-between gap-2"><div><p className="text-sm font-medium">{skill.name}</p><p className="mt-1 text-xs capitalize text-surface-600">{skill.proficiency.replaceAll("_", " ")} · self-declared</p>{(skill.industry || skill.occupation) && <p className="mt-1 text-xs text-surface-500">{[skill.occupation, skill.industry].filter(Boolean).join(" · ")}</p>}</div><form action={removeLearnerSkill}><input type="hidden" name="skillId" value={skill.id} /><button className="text-xs font-medium text-surface-500 underline hover:text-red-700" aria-label={`Remove ${skill.name}`}>Remove</button></form></div></li>)}</ul> : <p className="mt-4 text-sm text-surface-500">No skills added yet.</p>}
            <form action={addLearnerSkill} className="mt-5 space-y-3 border-t border-surface-100 pt-5">
              <div><Label htmlFor="skill-name">Skill</Label><Input id="skill-name" name="name" required minLength={2} maxLength={80} placeholder="e.g. Customer service" className="mt-1.5" /></div>
              <div><Label htmlFor="skill-industry">Industry (optional)</Label><Input id="skill-industry" name="industry" maxLength={80} placeholder="e.g. Healthcare" className="mt-1.5" /></div>
              <div><Label htmlFor="skill-occupation">Occupation (optional)</Label><Input id="skill-occupation" name="occupation" maxLength={100} placeholder="e.g. Registered nurse" className="mt-1.5" /></div>
              <div><Label htmlFor="skill-proficiency">How would you describe your experience?</Label><select id="skill-proficiency" name="proficiency" defaultValue="learning" className="mt-1.5 h-10 w-full rounded-md border border-surface-300 bg-white px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500"><option value="learning">I am learning</option><option value="capable">I can use this skill</option><option value="advanced">I have strong experience</option></select></div>
              <Button type="submit" className="w-full bg-navy-900 text-white hover:bg-navy-800">Add a skill</Button>
            </form>
          </section>
          <div className="rounded-xl border border-accent-100 bg-accent-50/70 p-4 text-xs leading-5 text-surface-700"><strong className="text-navy-900">Sharing stays in your control.</strong> Your Passport is private. The employer directory uses your existing opt-in and approved assessment sharing settings; self-declared skills are labeled as such.</div>
          {profile[0]?.discoverable && <p className="text-xs text-surface-500">Your profile is opted into employer discovery. Change this anytime in <Link className="underline" href="/dashboard/profile">profile settings</Link>.</p>}
        </aside>
      </section>
    </div>
  </main>;
}
