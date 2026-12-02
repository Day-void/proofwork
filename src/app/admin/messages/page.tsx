import type { Metadata } from "next";
import { asc, eq } from "drizzle-orm";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { WorkspaceHeader } from "@/components/dashboard/workspace-header";
import { reviewMessageReport } from "@/features/messaging/actions";
import { requireRole } from "@/lib/auth/guards";
import { db } from "@/lib/database";
import { directMessage, messageReport, user } from "@/lib/database/schema";

export const metadata: Metadata = { title: "Message reports" };

export default async function AdminMessageReportsPage() {
  await requireRole(["admin", "moderator"]);
  if (!db) throw new Error("Message moderation requires a configured database.");
  const reports = await db.select({ report: messageReport, message: directMessage, sender: user })
    .from(messageReport).innerJoin(directMessage, eq(messageReport.messageId, directMessage.id))
    .innerJoin(user, eq(directMessage.senderId, user.id))
    .orderBy(asc(messageReport.createdAt)).limit(100);
  return <main className="min-h-screen bg-surface-50 text-navy-950"><WorkspaceHeader kind="admin" label="Message reports" />
    <div className="mx-auto max-w-5xl px-5 py-8 sm:px-8"><Badge variant="secondary">Moderation</Badge><h1 className="mt-3 text-3xl font-semibold tracking-tight">Message reports</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-surface-600">Only messages explicitly reported by a participant appear here. Treat conversation content as private and review only what is needed to resolve the report.</p>
      <section aria-label="Reported messages" className="mt-6 space-y-4">{reports.length ? reports.map(({ report, message, sender }) => <article key={report.id} className="rounded-xl border border-surface-200 bg-white p-5 shadow-subtle"><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="font-semibold">Report {report.id.slice(0, 8)}</h2><Badge variant="outline" className="capitalize">{report.status}</Badge></div><p className="mt-3 text-xs text-surface-500">Sent by {sender.name} · {message.createdAt.toLocaleString()} · Reported {report.createdAt.toLocaleString()}</p><blockquote className="mt-3 whitespace-pre-wrap rounded-lg bg-surface-50 p-4 text-sm leading-6">{message.body}</blockquote><div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm"><strong>Reason for report</strong><p className="mt-1 whitespace-pre-wrap">{report.reason}</p></div>{report.status === "open" && <div className="mt-4 flex flex-wrap gap-2">{(["reviewed", "resolved", "dismissed"] as const).map((status) => <form action={reviewMessageReport} key={status}><input type="hidden" name="reportId" value={report.id} /><input type="hidden" name="status" value={status} /><Button type="submit" size="sm" variant={status === "resolved" ? "default" : "outline"} className={status === "resolved" ? "bg-navy-900 text-white" : ""}>{status === "reviewed" ? "Mark reviewed" : status === "resolved" ? "Resolve" : "Dismiss"}</Button></form>)}</div>}</article>) : <div className="rounded-xl border border-dashed border-surface-300 bg-white p-8 text-center text-sm text-surface-600">No message reports have been submitted.</div>}</section>
    </div>
  </main>;
}
