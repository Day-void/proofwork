import type { Metadata } from "next";
import Link from "next/link";
import { asc, desc, inArray } from "drizzle-orm";
import { ArrowLeft, ExternalLink, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { WorkspaceHeader } from "@/components/dashboard/workspace-header";
import { reviewProfessionalVerification } from "@/features/professional-verification/actions";
import { requireRole } from "@/lib/auth/guards";
import { db } from "@/lib/database";
import { professionalVerification, user } from "@/lib/database/schema";

export const metadata: Metadata = { title: "Professional verifications" };

export default async function AdminVerificationsPage({ searchParams }: { searchParams: Promise<{ updated?: string }> }) {
  await requireRole(["admin"]);
  if (!db) throw new Error("The database is not configured.");
  const [queue, query] = await Promise.all([
    db.select().from(professionalVerification).where(inArray(professionalVerification.status, ["pending", "approved"]))
      .orderBy(asc(professionalVerification.status), desc(professionalVerification.createdAt)),
    searchParams,
  ]);
  const applicants = queue.length ? await db.select({ id: user.id, name: user.name, email: user.email }).from(user)
    .where(inArray(user.id, [...new Set(queue.map(({ userId }) => userId))])) : [];
  const people = new Map(applicants.map((person) => [person.id, person]));
  return <main className="min-h-screen bg-surface-50 text-navy-950"><WorkspaceHeader kind="admin" label="Professional verifications" />
    <div className="mx-auto max-w-5xl px-5 py-8 sm:px-8"><Link href="/admin" className="inline-flex items-center gap-2 text-sm text-surface-600"><ArrowLeft size={16} /> Admin workspace</Link>
      <header className="mt-5"><Badge variant="secondary" className="bg-accent-50 text-accent-800"><ShieldCheck className="mr-1 size-3" /> Identity and credentials</Badge><h1 className="mt-3 text-3xl font-semibold">Professional verification</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-surface-600">Review organization registration evidence and assessor qualifications. Workspace access approval does not verify legal identity or credentials. Open evidence links only when ready; ProofWork does not fetch them automatically.</p></header>
      {query.updated === "1" && <p role="status" className="mt-5 rounded-lg bg-accent-50 p-3 text-sm">Verification decision saved.</p>}
      {queue.length ? <div className="mt-6 space-y-4">{queue.map((item) => { const applicant = people.get(item.userId); return <article key={item.id} className="rounded-xl border border-surface-200 bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-lg font-semibold">{item.subjectName}</h2><p className="mt-1 text-sm text-surface-600">{item.kind === "organization" ? "Organization" : "Assessor qualification"} · Submitted by {applicant?.name ?? "Unknown account"} ({applicant?.email ?? "no email"})</p></div><Badge variant={item.status === "approved" ? "secondary" : "outline"}>{item.status}</Badge></div>
        <dl className="mt-4 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2"><div><dt className="font-semibold">Country</dt><dd>{item.country}</dd></div><div><dt className="font-semibold">Registration number</dt><dd>{item.registrationNumber || "Not provided"}</dd></div>{item.qualificationTitle && <div><dt className="font-semibold">Credential</dt><dd>{item.qualificationTitle} · {item.issuerName}</dd></div>}{item.website && <div><dt className="font-semibold">Website</dt><dd><a className="underline" href={item.website} target="_blank" rel="noreferrer">{item.website}</a></dd></div>}</dl>
        <p className="mt-3 whitespace-pre-wrap rounded-lg bg-surface-50 p-3 text-sm leading-6">{item.applicantNote}</p><a href={item.evidenceUrl} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-accent-800 underline">Open submitted evidence <ExternalLink size={14} aria-hidden="true" /></a>
        {item.reviewNote && <p className="mt-3 text-sm text-surface-600"><span className="font-semibold">Previous decision note:</span> {item.reviewNote}</p>}
        <form action={reviewProfessionalVerification} className="mt-5 border-t border-surface-100 pt-4"><input type="hidden" name="caseId" value={item.id} /><label className="block text-sm font-medium">Reviewer note<textarea name="reviewNote" maxLength={1500} rows={2} className="mt-1.5 w-full rounded-lg border border-surface-300 px-3 py-2" placeholder="A clear reason is required for reject, suspend, or revoke." /></label><div className="mt-3 flex flex-wrap gap-2">{item.status === "pending" ? <><Button name="decision" value="approved" className="bg-navy-900 text-white">Approve verification</Button><Button name="decision" value="rejected" variant="outline">Reject request</Button></> : <><Button name="decision" value="suspended" variant="outline">Suspend approval</Button><Button name="decision" value="revoked" variant="outline">Revoke approval</Button></>}</div></form>
      </article>; })}</div> : <div className="mt-6 rounded-xl border border-dashed border-surface-300 bg-white p-10 text-center"><ShieldCheck className="mx-auto text-surface-400" /><h2 className="mt-3 font-semibold">No active verification cases</h2><p className="mt-2 text-sm text-surface-600">New employer and assessor evidence requests will appear here.</p></div>}
    </div>
  </main>;
}
