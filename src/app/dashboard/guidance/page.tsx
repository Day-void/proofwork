import type { Metadata } from "next";
import Link from "next/link";
import { and, asc, desc, eq, gt, inArray, isNull, or } from "drizzle-orm";
import { ArrowRight, BookOpenCheck, Compass, Lightbulb, Target } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { WorkspaceHeader } from "@/components/dashboard/workspace-header";
import { buildCareerGuidance } from "@/features/career-guidance/recommendations.mjs";
import { requireRole } from "@/lib/auth/guards";
import { db } from "@/lib/database";
import { assessorReview, assessmentRole, competencyRating, learnerProject, learnerSkill, opportunity, projectSubmission, rubricCriterion, rubricVersion, user, verificationRequest } from "@/lib/database/schema";

export const metadata: Metadata = { title: "Career guidance" };

export default async function CareerGuidancePage() {
  const session = await requireRole(["learner"]);
  if (!db) throw new Error("Career guidance requires a configured database.");
  const now = new Date();

  const [listings, skills, projectAreas, approvedRequests] = await Promise.all([
    db.select({ listing: opportunity, employerName: user.name }).from(opportunity)
      .innerJoin(user, eq(opportunity.employerId, user.id))
      .where(and(eq(opportunity.status, "published"), or(isNull(opportunity.applicationDeadline), gt(opportunity.applicationDeadline, now))))
      .orderBy(desc(opportunity.createdAt)),
    db.select({ name: learnerSkill.name, industry: learnerSkill.industry, occupation: learnerSkill.occupation })
      .from(learnerSkill).where(eq(learnerSkill.learnerId, session.user.id)),
    db.select({ skillArea: learnerProject.skillArea }).from(projectSubmission)
      .innerJoin(learnerProject, eq(projectSubmission.projectId, learnerProject.id))
      .where(and(eq(learnerProject.learnerId, session.user.id), eq(projectSubmission.status, "submitted"))),
    db.select({ requestId: verificationRequest.id }).from(verificationRequest)
      .innerJoin(assessmentRole, eq(verificationRequest.roleId, assessmentRole.id))
      .innerJoin(rubricVersion, eq(verificationRequest.rubricVersionId, rubricVersion.id))
      .where(and(eq(verificationRequest.learnerId, session.user.id), eq(verificationRequest.status, "approved"))),
  ]);

  const reviews = approvedRequests.length
    ? await db.select({ id: assessorReview.id }).from(assessorReview)
      .where(and(inArray(assessorReview.requestId, approvedRequests.map(({ requestId }) => requestId)), eq(assessorReview.status, "submitted")))
    : [];
  const ratings = reviews.length
    ? await db.select({ name: rubricCriterion.title, rating: competencyRating.rating })
      .from(competencyRating).innerJoin(rubricCriterion, eq(competencyRating.criterionId, rubricCriterion.id))
      .where(inArray(competencyRating.reviewId, reviews.map(({ id }) => id)))
      .orderBy(asc(rubricCriterion.sortOrder))
    : [];

  const guidance = buildCareerGuidance({
    opportunities: listings.map(({ listing, employerName }) => ({ ...listing, employerName, requiredSkills: Array.isArray(listing.requiredSkills) ? listing.requiredSkills : [] })),
    skills,
    submittedProjectAreas: projectAreas.map(({ skillArea }) => skillArea),
    assessedCompetencies: ratings,
  });

  return <main className="min-h-screen bg-surface-50 text-navy-950">
    <WorkspaceHeader kind="learner" label="Career guidance" />
    <div className="mx-auto max-w-6xl px-5 py-8 sm:px-8 sm:py-10">
      <Link href="/dashboard" className="inline-flex items-center gap-2 text-sm text-surface-600 hover:text-navy-900"><ArrowRight className="rotate-180" size={16} /> Back to workspace</Link>
      <div className="mt-5 max-w-3xl">
        <Badge variant="secondary" className="gap-1.5 bg-accent-50 text-accent-900"><Compass size={14} /> Your next steps</Badge>
        <h1 className="mt-3 text-3xl font-semibold tracking-[-.04em] sm:text-4xl">Career guidance</h1>
        <p className="mt-2 text-sm leading-6 text-surface-600">Explore open opportunities, see which listed skills appear in your records, and choose a practical next step. This guidance uses published role requirements and your ProofWork records; it is rule-based, not AI-generated, and does not predict hiring outcomes.</p>
      </div>

      <section aria-labelledby="pathways-heading" className="mt-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div><p className="text-xs font-semibold uppercase tracking-[.14em] text-accent-800">Explore directions</p><h2 id="pathways-heading" className="mt-1 text-xl font-semibold">Opportunities and skills to build</h2></div>
          <Button asChild variant="outline" size="sm"><Link href="/dashboard/opportunities">Browse all opportunities <ArrowRight size={15} /></Link></Button>
        </div>
        {guidance.paths.length ? <div className="mt-4 grid gap-4 lg:grid-cols-2">{guidance.paths.slice(0, 6).map(({ opportunity: item, covered, gaps, cues, practiceIdeas }) => <article key={item.id} className="rounded-2xl border border-surface-200 bg-white p-5 shadow-subtle sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="text-lg font-semibold">{item.title}</h3><p className="mt-1 text-sm text-surface-600">{item.employerName} · {item.occupation} · {item.industry}</p></div><Badge variant="outline">{item.workMode}</Badge></div>
          {cues.length > 0 && <p className="mt-3 rounded-lg bg-accent-50 p-3 text-xs leading-5 text-accent-950">{cues.join(" · ")}</p>}
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <section aria-label="Skills with evidence"><h4 className="flex items-center gap-2 text-sm font-semibold"><BookOpenCheck size={16} className="text-accent-800" /> Skills in your records</h4>{covered.length ? <ul className="mt-2 space-y-2">{covered.map(({ name, sources }) => <li key={name} className="rounded-lg bg-surface-50 p-2.5"><p className="text-sm font-medium">{name}</p>{sources.map((source) => <p key={source.kind} className="mt-1 text-xs leading-5 text-surface-600">{source.label}</p>)}</li>)}</ul> : <p className="mt-2 text-sm text-surface-500">No listed skills are represented in your current records yet.</p>}</section>
            <section aria-label="Skills to practise"><h4 className="flex items-center gap-2 text-sm font-semibold"><Target size={16} className="text-accent-800" /> Skills to explore</h4>{gaps.length ? <ul className="mt-2 space-y-2">{practiceIdeas.map(({ skill, project, learning }) => <li key={skill} className="rounded-lg border border-surface-100 p-2.5"><p className="text-sm font-medium">{skill}</p><p className="mt-1 text-xs leading-5 text-surface-600">{learning}</p><p className="mt-1 text-xs leading-5 text-surface-600">Project idea: {project}</p></li>)}</ul> : <p className="mt-2 text-sm text-surface-500">Your current records mention each skill listed here. Review the role requirements and decide what you want to deepen.</p>}</section>
          </div>
          <p className="mt-4 border-t border-surface-100 pt-3 text-xs leading-5 text-surface-500">“Skills to explore” means the opportunity listed these and they were not found in your submitted projects, self-declared skills, or positive approved assessment ratings. It is not a judgement about your ability or eligibility.</p>
          <div className="mt-4 flex flex-wrap gap-2"><Button asChild size="sm" className="bg-navy-900 text-white"><Link href="/dashboard/opportunities">Open opportunity list <ArrowRight size={15} /></Link></Button>{gaps.length > 0 && <Button asChild size="sm" variant="outline"><Link href="/dashboard/projects/new">Start a project <ArrowRight size={15} /></Link></Button>}</div>
        </article>)}</div> : <div className="mt-4 rounded-2xl border border-dashed border-surface-300 bg-white p-6 sm:p-8"><div className="flex items-start gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-50 text-accent-800"><Lightbulb size={20} /></span><div><h3 className="font-semibold">Start with the work you want to do</h3><p className="mt-1 max-w-2xl text-sm leading-6 text-surface-600">There are no open opportunities to compare yet. Add skills and submitted projects to your Passport; when a role is published, this page can connect its listed requirements to your records.</p><div className="mt-4 flex flex-wrap gap-2"><Button asChild size="sm" className="bg-navy-900 text-white"><Link href="/dashboard/passport">Open your Passport</Link></Button><Button asChild size="sm" variant="outline"><Link href="/dashboard/opportunities">See opportunities</Link></Button></div></div></div></div>}
      </section>

      <section aria-labelledby="milestones-heading" className="mt-10 rounded-2xl border border-surface-200 bg-white p-5 shadow-subtle sm:p-6">
        <p className="text-xs font-semibold uppercase tracking-[.14em] text-accent-800">A flexible plan</p><h2 id="milestones-heading" className="mt-1 text-xl font-semibold">Small steps, at your pace</h2><p className="mt-1 text-sm text-surface-600">Choose the steps that fit your goals. This is a guide, not a required sequence.</p>
        <ol className="mt-5 grid gap-3 sm:grid-cols-2">{guidance.milestones.map((milestone, index) => <li key={milestone.title} className="rounded-xl border border-surface-100 bg-surface-50 p-4"><span className="text-xs font-semibold text-accent-800">STEP {index + 1}</span><h3 className="mt-1 font-semibold">{milestone.title}</h3><p className="mt-1 text-sm leading-5 text-surface-600">{milestone.detail}</p><Link href={milestone.href} className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-accent-900 underline underline-offset-2">Open <ArrowRight size={14} /></Link></li>)}</ol>
      </section>
    </div>
  </main>;
}
