import type { Metadata } from "next";
import Link from "next/link";
import { and, asc, eq, inArray } from "drizzle-orm";
import { ArrowLeft, ClipboardCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { WorkspaceHeader } from "@/components/dashboard/workspace-header";
import { reviewOpportunity } from "@/features/opportunities/actions";
import { requireRole } from "@/lib/auth/guards";
import { db } from "@/lib/database";
import { opportunity, professionalVerification, user } from "@/lib/database/schema";

export const metadata: Metadata = { title: "Opportunity review" };

export default async function AdminOpportunitiesPage({ searchParams }: { searchParams: Promise<{ updated?: string }> }) {
  await requireRole(["admin"]);
  if (!db) throw new Error("The database is not configured.");
  const [queue, query] = await Promise.all([
    db.select({ listing: opportunity, employerName: user.name }).from(opportunity)
      .innerJoin(user, eq(opportunity.employerId, user.id)).where(eq(opportunity.status, "pending_review")).orderBy(asc(opportunity.createdAt)),
    searchParams,
  ]);
  const organizationApprovals = queue.length ? await db.select({ userId: professionalVerification.userId }).from(professionalVerification)
    .where(and(inArray(professionalVerification.userId, [...new Set(queue.map(({ listing }) => listing.employerId))]),
      eq(professionalVerification.kind, "organization"), eq(professionalVerification.status, "approved"))) : [];
  const verifiedEmployers = new Set(organizationApprovals.map(({ userId }) => userId));
  return <main className="min-h-screen bg-surface-50 text-navy-950"><WorkspaceHeader kind="admin" label="Opportunity review" /><div className="mx-auto max-w-5xl px-5 py-8 sm:px-8"><Link href="/admin" className="inline-flex items-center gap-2 text-sm text-surface-600"><ArrowLeft size={16} /> Admin workspace</Link><div className="mt-5"><Badge variant="secondary" className="bg-accent-50 text-accent-800">Admin review</Badge><h1 className="mt-3 text-3xl font-semibold">Opportunity listings</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-surface-600">Review listing content, compensation clarity, and fair-work expectations. Organization identity is reviewed separately and is required before publishing.</p></div>{query.updated === "1" && <p role="status" className="mt-5 rounded-lg bg-accent-50 p-3 text-sm">Listing decision saved.</p>}
    {queue.length ? <div className="mt-6 space-y-4">{queue.map(({ listing, employerName }) => { const verified = verifiedEmployers.has(listing.employerId); return <article key={listing.id} className="rounded-xl border border-surface-200 bg-white p-5"><div className="flex flex-wrap justify-between gap-3"><div><h2 className="text-lg font-semibold">{listing.title}</h2><p className="mt-1 text-sm text-surface-600">Submitted by {employerName} · {listing.industry} · {listing.occupation}</p></div><div className="flex flex-wrap gap-2"><Badge variant="outline">Pending content review</Badge><Badge variant={verified ? "secondary" : "outline"}>{verified ? "Organization verified" : "Organization not verified"}</Badge></div></div>{!verified && <p className="mt-3 text-sm text-amber-900">Publishing is blocked until the organization is verified. <Link href="/admin/verifications" className="font-medium underline">Review verification requests</Link>.</p>}<p className="mt-4 whitespace-pre-wrap text-sm leading-6">{listing.description}</p><dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2"><div><dt className="font-semibold">Compensation</dt><dd>{listing.compensation}{listing.voluntary ? " · Voluntary" : ""}</dd></div><div><dt className="font-semibold">Mandatory requirements</dt><dd>{listing.mandatoryRequirements || "None listed"}</dd></div><div><dt className="font-semibold">Skills</dt><dd>{listing.requiredSkills.join(", ") || "None listed"}</dd></div><div><dt className="font-semibold">Type and mode</dt><dd>{listing.type.replaceAll("_", " ")} · {listing.workMode}</dd></div></dl><form action={reviewOpportunity} className="mt-5 border-t border-surface-100 pt-4"><input type="hidden" name="opportunityId" value={listing.id} /><label className="block text-sm font-medium">Review note (optional)<textarea name="note" maxLength={1000} rows={2} placeholder="For a rejection, explain what needs to change." className="mt-1.5 w-full rounded-lg border border-surface-300 px-3 py-2" /></label><div className="mt-3 flex flex-wrap gap-2"><Button name="decision" value="publish" disabled={!verified} className="bg-navy-900 text-white"><ClipboardCheck className="mr-2 size-4" />Approve listing</Button><Button name="decision" value="reject" variant="outline">Reject and return note</Button></div></form></article>; })}</div> : <div className="mt-6 rounded-xl border border-dashed border-surface-300 bg-white p-10 text-center"><ClipboardCheck className="mx-auto text-surface-400" /><h2 className="mt-3 font-semibold">No listings awaiting review</h2><p className="mt-2 text-sm text-surface-600">Employer-submitted opportunities will appear here.</p></div>}</div></main>;
}
