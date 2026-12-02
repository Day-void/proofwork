import type { Metadata } from "next";
import Link from "next/link";
import { and, desc, eq, or, isNull, gt } from "drizzle-orm";
import { ArrowLeft, BriefcaseBusiness } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { WorkspaceHeader } from "@/components/dashboard/workspace-header";
import { applyToOpportunity, withdrawOpportunityApplication } from "@/features/opportunities/actions";
import { rankOpportunityMatches } from "@/features/opportunities/matching";
import { requireRole } from "@/lib/auth/guards";
import { db } from "@/lib/database";
import { learnerProject, learnerSkill, opportunity, opportunityApplication, projectSubmission, user } from "@/lib/database/schema";

export const metadata: Metadata = { title: "Discover opportunities" };

const typeLabels: Record<string, string> = { permanent: "Permanent", temporary: "Temporary", contract: "Contract", freelance: "Freelance", internship: "Internship", apprenticeship: "Apprenticeship", graduate_programme: "Graduate programme", project: "Project-based", seasonal: "Seasonal", volunteer: "Volunteer" };

export default async function CandidateOpportunitiesPage({ searchParams }: { searchParams: Promise<{ applied?: string; duplicate?: string; withdrawn?: string }> }) {
  const session = await requireRole(["learner"]);
  if (!db) throw new Error("The database is not configured.");
  const now = new Date();
  const [listings, applications, skills, submittedProjectAreas, query] = await Promise.all([
    db.select({ listing: opportunity, employerName: user.name }).from(opportunity)
      .innerJoin(user, eq(opportunity.employerId, user.id))
      .where(and(eq(opportunity.status, "published"), or(isNull(opportunity.applicationDeadline), gt(opportunity.applicationDeadline, now))))
      .orderBy(desc(opportunity.createdAt)),
    db.select().from(opportunityApplication).where(eq(opportunityApplication.candidateId, session.user.id)).orderBy(desc(opportunityApplication.createdAt)),
    db.select({ name: learnerSkill.name, industry: learnerSkill.industry, occupation: learnerSkill.occupation })
      .from(learnerSkill).where(eq(learnerSkill.learnerId, session.user.id)),
    db.select({ skillArea: learnerProject.skillArea }).from(projectSubmission)
      .innerJoin(learnerProject, eq(projectSubmission.projectId, learnerProject.id))
      .where(and(eq(learnerProject.learnerId, session.user.id), eq(projectSubmission.status, "submitted"))),
    searchParams,
  ]);
  const applicationByListing = new Map(applications.map((application) => [application.opportunityId, application]));
  const matches = rankOpportunityMatches(listings.map(({ listing }) => listing), {
    skills,
    submittedProjectAreas: submittedProjectAreas.map(({ skillArea }) => skillArea),
  });
  const listingById = new Map(listings.map((item) => [item.listing.id, item]));
  return <main className="min-h-screen bg-surface-50 text-navy-950"><WorkspaceHeader kind="learner" label="Opportunities"><Button asChild variant="ghost" size="sm"><Link href="/dashboard">My workspace</Link></Button></WorkspaceHeader><div className="mx-auto max-w-6xl px-5 py-8 sm:px-8">
    <Link href="/dashboard" className="inline-flex items-center gap-2 text-sm text-surface-600"><ArrowLeft size={16} /> Learner workspace</Link>
    <div className="mt-5 max-w-3xl"><Badge variant="secondary" className="bg-accent-50 text-accent-800">Candidate discovery</Badge><h1 className="mt-3 text-3xl font-semibold tracking-[-.04em]">Opportunities</h1><p className="mt-2 text-sm leading-6 text-surface-600">Explore listings approved by ProofWork. Relevant cues use only skills you added and areas from projects you submitted. They are a browsing aid, not an employability score or guarantee; every open listing remains available. Your application shares your name and statement with the employer, not private portfolio evidence.</p></div>
    {query.applied === "1" && <p role="status" className="mt-5 rounded-lg bg-accent-50 p-3 text-sm">Application submitted.</p>}{query.duplicate === "1" && <p role="status" className="mt-5 rounded-lg bg-amber-50 p-3 text-sm">You have already applied to this opportunity.</p>}{query.withdrawn === "1" && <p role="status" className="mt-5 rounded-lg bg-accent-50 p-3 text-sm">Application withdrawn.</p>}
    {applications.length > 0 && <section className="mt-7 rounded-xl border border-surface-200 bg-white p-5"><h2 className="font-semibold">Your applications</h2><ul className="mt-3 divide-y divide-surface-100">{applications.map((application) => { const listing = listings.find((item) => item.listing.id === application.opportunityId)?.listing; return <li key={application.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><p className="text-sm font-medium">{listing?.title ?? "Opportunity"}</p><p className="mt-1 text-xs capitalize text-surface-500">{application.status.replaceAll("_", " ")}</p></div>{["submitted", "under_review"].includes(application.status) && <form action={withdrawOpportunityApplication}><input type="hidden" name="applicationId" value={application.id} /><Button variant="outline" size="sm">Withdraw</Button></form>}</li>; })}</ul></section>}
    <section className="mt-8" aria-labelledby="listing-heading"><h2 id="listing-heading" className="text-xl font-semibold">Open opportunities <span className="text-sm font-normal text-surface-500">({listings.length})</span></h2>{listings.length ? <div className="mt-4 grid gap-4 md:grid-cols-2">{matches.map(({ opportunity: listing, cues }) => { const { employerName } = listingById.get(listing.id)!; const existing = applicationByListing.get(listing.id); return <article key={listing.id} className="rounded-2xl border border-surface-200 bg-white p-5 shadow-subtle"><div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="text-lg font-semibold">{listing.title}</h3><p className="mt-1 text-sm text-surface-600">{employerName} · {listing.industry} · {listing.occupation}</p></div><Badge variant="outline">{typeLabels[listing.type]}</Badge></div>{cues.length > 0 && <aside aria-label="Why this may be relevant" className="mt-3 rounded-lg border border-accent-100 bg-accent-50/60 p-3"><p className="text-xs font-semibold text-accent-900">Relevant to your work</p><ul className="mt-1 space-y-1">{cues.map((cue) => <li key={cue} className="text-xs leading-5 text-surface-700">{cue}</li>)}</ul></aside>}<div className="mt-3 flex flex-wrap gap-2 text-xs text-surface-600"><Badge variant="secondary">{listing.workMode}</Badge>{listing.location && <Badge variant="secondary">{listing.location}</Badge>}{listing.voluntary && <Badge variant="secondary" className="bg-amber-50 text-amber-900">Voluntary</Badge>}</div><p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-surface-700">{listing.description}</p><p className="mt-3 text-sm"><strong>Compensation:</strong> {listing.compensation}</p>{listing.requiredSkills.length > 0 && <div className="mt-4"><h4 className="text-xs font-semibold text-surface-600">Skills listed by employer</h4><div className="mt-2 flex flex-wrap gap-1.5">{listing.requiredSkills.map((skill) => <Badge key={skill} variant="secondary" className="bg-accent-50 text-accent-900">{skill}</Badge>)}</div></div>}{listing.mandatoryRequirements && <div className="mt-4 rounded-lg bg-amber-50 p-3"><h4 className="text-xs font-semibold text-amber-950">Mandatory requirements</h4><p className="mt-1 whitespace-pre-wrap text-sm leading-5 text-amber-950">{listing.mandatoryRequirements}</p></div>}<p className="mt-3 text-xs text-surface-500">{listing.applicationDeadline ? `Apply by ${listing.applicationDeadline.toLocaleDateString()}` : "No application deadline set"}</p>
        {existing ? <div className="mt-4 rounded-lg border border-surface-200 bg-surface-50 p-3 text-sm">You applied · <span className="capitalize">{existing.status.replaceAll("_", " ")}</span></div> : <details className="mt-4 rounded-lg border border-surface-200"><summary className="cursor-pointer px-4 py-3 text-sm font-semibold">Apply to this opportunity</summary><form action={applyToOpportunity} className="space-y-3 border-t border-surface-100 p-4"><input type="hidden" name="opportunityId" value={listing.id} /><label className="block text-sm font-medium">Tell the employer why this opportunity interests you<textarea name="statement" required minLength={30} maxLength={3000} rows={4} className="mt-1.5 w-full rounded-lg border border-surface-300 px-3 py-2 leading-6" /></label><p className="text-xs leading-5 text-surface-500">Your name and this statement will be shared with the employer. Your email and private evidence stay private here.</p><Button className="bg-navy-900 text-white">Submit application</Button></form></details>}
      </article>; })}</div> : <div className="mt-4 rounded-xl border border-dashed border-surface-300 bg-white p-10 text-center"><BriefcaseBusiness className="mx-auto text-surface-400" /><h3 className="mt-3 font-semibold">No open opportunities yet</h3><p className="mt-2 text-sm text-surface-600">Approved listings will show up here. Check back later.</p></div>}</section>
  </div></main>;
}
