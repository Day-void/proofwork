import Link from "next/link";
import { ArrowLeft, ExternalLink, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { WorkspaceHeader } from "@/components/dashboard/workspace-header";
import { submitProfessionalVerification } from "@/features/professional-verification/actions";
import type { professionalVerification } from "@/lib/database/schema";

type VerificationCase = typeof professionalVerification.$inferSelect;
type Kind = "organization" | "assessor";

export function ProfessionalVerificationPage({ kind, cases, submitted }: { kind: Kind; cases: VerificationCase[]; submitted?: boolean }) {
  const employer = kind === "organization";
  const active = cases.some((item) => item.status === "pending" || item.status === "approved");
  const title = employer ? "Organization verification" : "Assessor qualification";
  return <main className="min-h-screen bg-surface-50 text-navy-950">
    <WorkspaceHeader kind={employer ? "employer" : "assessor"} label={title} />
    <div className="mx-auto max-w-4xl px-5 py-8 sm:px-8">
      <Link href={employer ? "/employer" : "/assessor"} className="inline-flex items-center gap-2 text-sm text-surface-600 hover:text-navy-900"><ArrowLeft size={16} /> Back to workspace</Link>
      <header className="mt-5"><Badge variant="secondary" className="bg-accent-50 text-accent-800"><ShieldCheck className="mr-1 size-3" /> Manual review</Badge>
        <h1 className="mt-3 text-3xl font-semibold tracking-[-.04em]">{title}</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-surface-600">{employer
          ? "Provide information that lets an administrator verify the organization behind your opportunities. Workspace access approval is separate from legal identity verification."
          : "Provide your credential and its issuing body so an administrator can verify your professional qualification. Workspace access approval and rubric calibration are separate steps."}</p>
      </header>
      {submitted && <p role="status" className="mt-5 rounded-lg bg-accent-50 p-3 text-sm text-accent-900">Your request has been sent for manual review.</p>}
      <section className="mt-7 rounded-xl border border-surface-200 bg-white p-5 sm:p-7">
        {active ? <div className="rounded-lg border border-surface-200 bg-surface-50 p-4"><h2 className="font-semibold">An active request already exists</h2><p className="mt-1 text-sm leading-6 text-surface-600">You can submit another request after this one is declined, suspended, or revoked. An approved request remains active.</p></div> : <>
          <h2 className="text-lg font-semibold">Submit evidence</h2>
          <p className="mt-1 text-sm text-surface-600">Use links to public registries or documents the reviewer is authorized to access. ProofWork does not fetch links automatically.</p>
          <form action={submitProfessionalVerification} className="mt-5 grid gap-4 sm:grid-cols-2">
            <input type="hidden" name="kind" value={kind} />
            <label className="text-sm font-medium">{employer ? "Registered organization name" : "Professional name or practice"}<input name="subjectName" required minLength={2} maxLength={160} className="mt-1.5 min-h-11 w-full rounded-lg border border-surface-300 px-3" /></label>
            <label className="text-sm font-medium">Country or jurisdiction<input name="country" required minLength={2} maxLength={100} autoComplete="country-name" className="mt-1.5 min-h-11 w-full rounded-lg border border-surface-300 px-3" /></label>
            <label className="text-sm font-medium">Registration number <span className="font-normal text-surface-500">(optional)</span><input name="registrationNumber" maxLength={120} className="mt-1.5 min-h-11 w-full rounded-lg border border-surface-300 px-3" /></label>
            <label className="text-sm font-medium">Official website <span className="font-normal text-surface-500">(optional)</span><input name="website" type="url" placeholder="https://" className="mt-1.5 min-h-11 w-full rounded-lg border border-surface-300 px-3" /></label>
            {!employer && <>
              <label className="text-sm font-medium">Qualification or credential<input name="qualificationTitle" required minLength={2} maxLength={160} className="mt-1.5 min-h-11 w-full rounded-lg border border-surface-300 px-3" /></label>
              <label className="text-sm font-medium">Issuing organization<input name="issuerName" required minLength={2} maxLength={160} className="mt-1.5 min-h-11 w-full rounded-lg border border-surface-300 px-3" /></label>
            </>}
            {employer && <><input type="hidden" name="qualificationTitle" value="" /><input type="hidden" name="issuerName" value="" /></>}
            <label className="text-sm font-medium sm:col-span-2">Evidence link <span className="font-normal text-surface-500">(HTTPS only)</span><input name="evidenceUrl" required type="url" placeholder="https://" className="mt-1.5 min-h-11 w-full rounded-lg border border-surface-300 px-3" /></label>
            <label className="text-sm font-medium sm:col-span-2">Tell us what this evidence shows<textarea name="applicantNote" required minLength={20} maxLength={1500} rows={4} className="mt-1.5 w-full rounded-lg border border-surface-300 px-3 py-2" /></label>
            <div className="sm:col-span-2"><Button type="submit" className="bg-navy-900 text-white">Submit for review</Button></div>
          </form>
        </>}
      </section>
      <section className="mt-7"><h2 className="text-lg font-semibold">Request history</h2>
        {cases.length ? <div className="mt-3 space-y-3">{cases.map((item) => <article key={item.id} className="rounded-xl border border-surface-200 bg-white p-4"><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-medium">{item.subjectName}</h3><Badge variant={item.status === "approved" ? "secondary" : "outline"}>{item.status}</Badge></div>
          {item.qualificationTitle && <p className="mt-1 text-sm text-surface-600">{item.qualificationTitle} · {item.issuerName}</p>}
          <p className="mt-1 text-xs text-surface-500">Submitted {item.submittedAt.toLocaleDateString()} · {item.country}</p>
          {item.reviewNote && <p className="mt-3 rounded-lg bg-surface-50 p-3 text-sm leading-5"><span className="font-semibold">Reviewer note:</span> {item.reviewNote}</p>}
          <a href={item.evidenceUrl} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1 text-sm text-accent-800 underline">View submitted evidence <ExternalLink size={14} aria-hidden="true" /></a>
        </article>)}</div> : <p className="mt-2 text-sm text-surface-600">You have not submitted a request yet.</p>}
      </section>
    </div>
  </main>;
}
