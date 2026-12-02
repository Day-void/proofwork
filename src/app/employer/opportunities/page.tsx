import type { Metadata } from "next";
import Link from "next/link";
import { desc, eq, inArray } from "drizzle-orm";
import { ArrowLeft, BriefcaseBusiness } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { WorkspaceHeader } from "@/components/dashboard/workspace-header";
import { closeOpportunity, createOpportunity, updateApplicationStatus } from "@/features/opportunities/actions";
import { requireRole } from "@/lib/auth/guards";
import { db } from "@/lib/database";
import { opportunity, opportunityApplication, user } from "@/lib/database/schema";
import { opportunityTypes } from "@/lib/domain/opportunities.mjs";

export const metadata: Metadata = { title: "Employer opportunities" };

const typeLabels: Record<string, string> = {
  permanent: "Permanent", temporary: "Temporary", contract: "Contract", freelance: "Freelance", internship: "Internship",
  apprenticeship: "Apprenticeship", graduate_programme: "Graduate programme", project: "Project-based", seasonal: "Seasonal", volunteer: "Volunteer",
};

export default async function EmployerOpportunitiesPage({ searchParams }: { searchParams: Promise<{ saved?: string; submitted?: string; applicationUpdated?: string; closed?: string }> }) {
  const session = await requireRole(["employer"]);
  if (!db) throw new Error("The database is not configured.");
  const [listings, query] = await Promise.all([
    db.select().from(opportunity).where(eq(opportunity.employerId, session.user.id)).orderBy(desc(opportunity.createdAt)),
    searchParams,
  ]);
  const applications = listings.length ? await db.select({ application: opportunityApplication, candidateName: user.name })
    .from(opportunityApplication).innerJoin(user, eq(opportunityApplication.candidateId, user.id))
    .where(inArray(opportunityApplication.opportunityId, listings.map(({ id }) => id))).orderBy(desc(opportunityApplication.createdAt)) : [];
  const applicationsByListing = new Map<string, typeof applications>();
  for (const item of applications) applicationsByListing.set(item.application.opportunityId, [...(applicationsByListing.get(item.application.opportunityId) ?? []), item]);

  return <main className="min-h-screen bg-surface-50 text-navy-950"><WorkspaceHeader kind="employer" label="Opportunities"><Button asChild variant="ghost" size="sm"><Link href="/employer">Talent discovery</Link></Button></WorkspaceHeader><div className="mx-auto max-w-6xl px-5 py-8 sm:px-8">
    <Link href="/employer" className="inline-flex items-center gap-2 text-sm text-surface-600"><ArrowLeft size={16} /> Employer workspace</Link>
    <div className="mt-5 max-w-3xl"><Badge variant="secondary" className="bg-accent-50 text-accent-800">Employer opportunities</Badge><h1 className="mt-3 text-3xl font-semibold tracking-[-.04em]">Create a clear opportunity</h1><p className="mt-2 text-sm leading-6 text-surface-600">Save a draft or send it to ProofWork for content review. Review checks the listing text; it does not verify your organisation. Only approved listings appear to candidates.</p></div>
    {query.saved === "1" && <p role="status" className="mt-5 rounded-lg bg-accent-50 p-3 text-sm">Draft saved.</p>}{query.submitted === "1" && <p role="status" className="mt-5 rounded-lg bg-accent-50 p-3 text-sm">Sent for review. Candidates cannot see it until an administrator approves it.</p>}{query.applicationUpdated === "1" && <p role="status" className="mt-5 rounded-lg bg-accent-50 p-3 text-sm">Application status updated.</p>}{query.closed === "1" && <p role="status" className="mt-5 rounded-lg bg-accent-50 p-3 text-sm">Opportunity closed. It is no longer available for applications.</p>}
    <section className="mt-7 grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <form action={createOpportunity} className="space-y-4 rounded-2xl border border-surface-200 bg-white p-5 shadow-subtle sm:p-6">
        <h2 className="text-lg font-semibold">Opportunity details</h2>
        <label className="block text-sm font-medium">Title<input required minLength={5} maxLength={120} name="title" placeholder="e.g. Junior accounts assistant" className="mt-1.5 h-10 w-full rounded-lg border border-surface-300 px-3" /></label>
        <div className="grid gap-4 sm:grid-cols-2"><label className="block text-sm font-medium">Industry<input required name="industry" maxLength={100} placeholder="e.g. Finance" className="mt-1.5 h-10 w-full rounded-lg border border-surface-300 px-3" /></label><label className="block text-sm font-medium">Occupation<input required name="occupation" maxLength={120} placeholder="e.g. Accounts assistant" className="mt-1.5 h-10 w-full rounded-lg border border-surface-300 px-3" /></label></div>
        <label className="block text-sm font-medium">Opportunity type<select name="type" required defaultValue="permanent" className="mt-1.5 h-10 w-full rounded-lg border border-surface-300 bg-white px-3">{opportunityTypes.map((type) => <option key={type} value={type}>{typeLabels[type]}</option>)}</select></label>
        <label className="block text-sm font-medium">Description<textarea required minLength={50} maxLength={6000} name="description" rows={5} placeholder="Describe the work, expectations, and what a typical week looks like." className="mt-1.5 w-full rounded-lg border border-surface-300 px-3 py-2 leading-6" /></label>
        <label className="block text-sm font-medium">Required skills<textarea name="requiredSkills" rows={3} placeholder="One skill per line" className="mt-1.5 w-full rounded-lg border border-surface-300 px-3 py-2" /><span className="mt-1 block text-xs font-normal text-surface-500">List requirements individually. Matching is not yet automated.</span></label>
        <label className="block text-sm font-medium">Mandatory requirements<textarea name="mandatoryRequirements" maxLength={3000} rows={3} placeholder="Required licences, location restrictions, or experience. Leave blank if none." className="mt-1.5 w-full rounded-lg border border-surface-300 px-3 py-2" /><span className="mt-1 block text-xs font-normal text-surface-500">These requirements will be shown separately from skills.</span></label>
        <div className="grid gap-4 sm:grid-cols-2"><label className="block text-sm font-medium">Work mode<select name="workMode" className="mt-1.5 h-10 w-full rounded-lg border border-surface-300 bg-white px-3"><option value="onsite">On-site</option><option value="hybrid">Hybrid</option><option value="remote">Remote</option></select></label><label className="block text-sm font-medium">Location (optional)<input name="location" maxLength={120} placeholder="City or region" className="mt-1.5 h-10 w-full rounded-lg border border-surface-300 px-3" /></label></div>
        <label className="block text-sm font-medium">Pay or compensation information<input required name="compensation" maxLength={300} placeholder="e.g. Salary range, project fee, or benefits" className="mt-1.5 h-10 w-full rounded-lg border border-surface-300 px-3" /></label>
        <label className="block text-sm font-medium">Apply by (optional)<input type="date" name="applicationDeadline" className="mt-1.5 h-10 w-full rounded-lg border border-surface-300 px-3" /><span className="mt-1 block text-xs font-normal text-surface-500">Deadline is interpreted as end of day UTC.</span></label>
        <label className="flex items-start gap-2 rounded-lg bg-surface-50 p-3 text-sm"><input type="checkbox" name="voluntary" className="mt-1 size-4" /><span>This is a voluntary opportunity. I have stated any compensation above clearly.</span></label>
        <div className="flex flex-wrap gap-3 border-t border-surface-100 pt-4"><Button name="intent" value="draft" className="bg-navy-900 text-white">Save draft</Button><Button name="intent" value="review" variant="outline">Submit for content review</Button></div>
      </form>
      <aside className="h-fit rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-950"><strong>Fair opportunity standard</strong><p className="mt-2">Do not disguise unpaid commercial work as an assessment. Clearly state pay, voluntary status, expectations, and any mandatory legal or professional requirements.</p><p className="mt-2 text-xs">Applications share the candidate’s name and statement with you. Candidate email and private portfolio evidence are not shown here.</p></aside>
    </section>
    <section className="mt-10" aria-labelledby="your-listings-heading"><h2 id="your-listings-heading" className="text-xl font-semibold">Your listings</h2><div className="mt-4 space-y-4">{listings.length ? listings.map((listing) => <article key={listing.id} className="rounded-xl border border-surface-200 bg-white p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-semibold">{listing.title}</h3><p className="mt-1 text-sm text-surface-600">{listing.industry} · {listing.occupation} · {typeLabels[listing.type]}</p></div><Badge variant="outline" className="capitalize">{listing.status.replaceAll("_", " ")}</Badge></div><p className="mt-3 text-sm leading-6 text-surface-600">{listing.description}</p><p className="mt-2 text-xs text-surface-500">Compensation: {listing.compensation}{listing.voluntary ? " · Voluntary" : ""}</p>
        {listing.reviewNote && <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm">Review note: {listing.reviewNote}</p>}{listing.status === "published" && <form action={closeOpportunity} className="mt-3"><input type="hidden" name="opportunityId" value={listing.id} /><Button variant="outline" size="sm">Close applications</Button></form>}
        {(applicationsByListing.get(listing.id)?.length ?? 0) > 0 && <div className="mt-5 border-t border-surface-100 pt-4"><h4 className="text-sm font-semibold">Applications ({applicationsByListing.get(listing.id)?.length})</h4><div className="mt-3 space-y-3">{applicationsByListing.get(listing.id)?.map(({ application }) => <div key={application.id} className="rounded-lg bg-surface-50 p-4"><div className="flex flex-wrap justify-between gap-2"><strong className="text-sm">{applications.find((x) => x.application.id === application.id)?.candidateName ?? "Candidate"}</strong><Badge variant="outline" className="capitalize">{application.status.replaceAll("_", " ")}</Badge></div><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-surface-700">{application.statement}</p>{application.status !== "declined" && application.status !== "offered" && application.status !== "withdrawn" && <form action={updateApplicationStatus} className="mt-3 flex flex-wrap gap-2"><input type="hidden" name="applicationId" value={application.id} />{application.status === "submitted" && <button name="status" value="under_review" className="rounded-md border border-surface-300 bg-white px-3 py-1.5 text-xs font-medium">Mark in review</button>}{application.status === "under_review" && <button name="status" value="interview" className="rounded-md border border-surface-300 bg-white px-3 py-1.5 text-xs font-medium">Invite to interview</button>}{application.status === "interview" && <button name="status" value="offered" className="rounded-md border border-surface-300 bg-white px-3 py-1.5 text-xs font-medium">Record offer</button>}<button name="status" value="declined" className="rounded-md border border-surface-300 bg-white px-3 py-1.5 text-xs font-medium">Decline</button></form>}</div>)}</div></div>}
      </article>) : <div className="rounded-xl border border-dashed border-surface-300 bg-white p-8 text-center"><BriefcaseBusiness className="mx-auto text-surface-400" /><p className="mt-3 text-sm text-surface-600">No listings yet. Start a draft above.</p></div>}</div></section>
  </div></main>;
}
