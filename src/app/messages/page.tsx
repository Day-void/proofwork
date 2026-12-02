import type { Metadata } from "next";
import Link from "next/link";
import { and, desc, eq, inArray, ne, or } from "drizzle-orm";
import { ArrowRight, MessageSquareText } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { WorkspaceHeader } from "@/components/dashboard/workspace-header";
import { startConversation } from "@/features/messaging/actions";
import { requireRole } from "@/lib/auth/guards";
import { db } from "@/lib/database";
import { assessorReview, conversation, conversationParticipant, directMessage, employerTask, learnerProfile, opportunity, opportunityApplication, professionalVerification, user, userBlock, verificationRequest, userRoles } from "@/lib/database/schema";

export const metadata: Metadata = { title: "Messages" };
const workspaceKinds = { learner: "learner", assessor: "assessor", moderator: "assessor", admin: "admin", employer: "employer" } as const;

function StartForm({ kind, referenceId, participantId, label }: { kind: string; referenceId: string | null; participantId: string; label: string }) {
  return <form action={startConversation}><input type="hidden" name="kind" value={kind} /><input type="hidden" name="referenceId" value={referenceId ?? ""} /><input type="hidden" name="participantId" value={participantId} /><Button type="submit" size="sm" variant="outline">Message {label}</Button></form>;
}

export default async function MessagesPage() {
  const session = await requireRole([...userRoles]);
  if (!db) throw new Error("Messages require a configured database.");
  const me = session.user.id;
  const [account] = await db.select({ role: user.role }).from(user).where(eq(user.id, me)).limit(1);
  const kind = account && account.role in workspaceKinds ? workspaceKinds[account.role as keyof typeof workspaceKinds] : "learner";
  const memberships = await db.select({ membership: conversationParticipant, item: conversation })
    .from(conversationParticipant).innerJoin(conversation, eq(conversationParticipant.conversationId, conversation.id))
    .where(eq(conversationParticipant.userId, me)).orderBy(desc(conversation.updatedAt)).limit(100);
  const conversationIds = memberships.map(({ item }) => item.id);
  const [otherMemberships, messages] = conversationIds.length ? await Promise.all([
    db.select({ conversationId: conversationParticipant.conversationId, userId: conversationParticipant.userId })
      .from(conversationParticipant).where(and(inArray(conversationParticipant.conversationId, conversationIds), ne(conversationParticipant.userId, me))),
    db.select().from(directMessage).where(inArray(directMessage.conversationId, conversationIds))
      .orderBy(desc(directMessage.createdAt)).limit(2000),
  ]) : [[], []];
  const otherIds = [...new Set(otherMemberships.map((entry) => entry.userId))];
  const others = otherIds.length ? await db.select({ id: user.id, name: user.name }).from(user).where(inArray(user.id, otherIds)) : [];
  const otherName = new Map(others.map((entry) => [entry.id, entry.name]));
  const counterpart = new Map(otherMemberships.map((entry) => [entry.conversationId, entry.userId]));
  const latestMessage = new Map<string, (typeof messages)[number]>();
  for (const message of messages) if (!latestMessage.has(message.conversationId)) latestMessage.set(message.conversationId, message);
  const blockedPairs = otherIds.length ? await db.select({ blockerId: userBlock.blockerId, blockedId: userBlock.blockedId }).from(userBlock)
    .where(or(and(eq(userBlock.blockerId, me), inArray(userBlock.blockedId, otherIds)), and(eq(userBlock.blockedId, me), inArray(userBlock.blockerId, otherIds)))) : [];
  const blockedSet = new Set(blockedPairs.map((row) => `${row.blockerId}:${row.blockedId}`));

  // Start options only come from an established application, task, review, or explicit peer opt-in.
  const [applications, tasks, reviews, peers] = await Promise.all([
    db.select({ application: opportunityApplication, opportunity, person: user }).from(opportunityApplication)
      .innerJoin(opportunity, eq(opportunityApplication.opportunityId, opportunity.id))
      .innerJoin(user, eq(account?.role === "employer" ? opportunityApplication.candidateId : opportunity.employerId, user.id))
      .where(account?.role === "employer" ? and(eq(opportunity.employerId, me), ne(opportunityApplication.status, "withdrawn")) : and(eq(opportunityApplication.candidateId, me), ne(opportunityApplication.status, "withdrawn"))).orderBy(desc(opportunityApplication.updatedAt)).limit(50),
    db.select({ task: employerTask, person: user }).from(employerTask)
      .innerJoin(user, eq(account?.role === "employer" ? employerTask.learnerId : employerTask.employerId, user.id))
      .where(and(account?.role === "employer" ? eq(employerTask.employerId, me) : eq(employerTask.learnerId, me), ne(employerTask.status, "declined"))).orderBy(desc(employerTask.updatedAt)).limit(50),
    db.select({ review: assessorReview, request: verificationRequest, person: user }).from(assessorReview)
      .innerJoin(verificationRequest, eq(assessorReview.requestId, verificationRequest.id))
      .innerJoin(user, eq(account?.role === "assessor" || account?.role === "moderator" ? verificationRequest.learnerId : assessorReview.assessorId, user.id))
      .where(and(account?.role === "assessor" || account?.role === "moderator" ? eq(assessorReview.assessorId, me) : eq(verificationRequest.learnerId, me), eq(assessorReview.conflictStatus, "cleared"), ne(assessorReview.status, "recused"))).orderBy(desc(assessorReview.createdAt)).limit(50),
    account?.role === "learner"
      ? db.select({ profile: learnerProfile, person: user }).from(learnerProfile).innerJoin(user, eq(learnerProfile.userId, user.id))
        .where(and(eq(learnerProfile.allowPeerMessages, true), eq(user.role, "learner"), eq(user.disabled, false), ne(user.id, me))).limit(30)
      : Promise.resolve([]),
  ]);
  const peerIds = peers.map(({ person }) => person.id);
  const peerBlocks = peerIds.length ? await db.select({ blockerId: userBlock.blockerId, blockedId: userBlock.blockedId }).from(userBlock)
    .where(or(and(eq(userBlock.blockerId, me), inArray(userBlock.blockedId, peerIds)), and(eq(userBlock.blockedId, me), inArray(userBlock.blockerId, peerIds)))) : [];
  const blockedPeerIds = new Set(peerBlocks.map((row) => row.blockerId === me ? row.blockedId : row.blockerId));
  const availablePeers = peers.filter(({ person }) => !blockedPeerIds.has(person.id));

  // Employers and assessors may coordinate about a learner only when both already have
  // an approved, independent relationship to that learner.
  const sharedLearnerIds = new Set<string>();
  if (account?.role === "employer" || account?.role === "assessor") {
    for (const row of applications) sharedLearnerIds.add(row.application.candidateId);
    for (const row of reviews) sharedLearnerIds.add(row.request.learnerId);
  }
  let caseStarts: Array<{ learnerId: string; person: { id: string; name: string } }> = [];
  const ids = [...sharedLearnerIds];
  if (ids.length && (account?.role === "employer" || account?.role === "assessor")) {
    const [appPairs, reviewPairs, verified] = await Promise.all([
      db.select({ learnerId: opportunityApplication.candidateId, otherId: opportunity.employerId }).from(opportunityApplication)
        .innerJoin(opportunity, eq(opportunityApplication.opportunityId, opportunity.id))
        .where(account.role === "employer" ? and(inArray(opportunityApplication.candidateId, ids), eq(opportunity.employerId, me), ne(opportunityApplication.status, "withdrawn")) : and(inArray(opportunityApplication.candidateId, ids), ne(opportunityApplication.status, "withdrawn"))),
      db.select({ learnerId: verificationRequest.learnerId, otherId: assessorReview.assessorId }).from(assessorReview)
        .innerJoin(verificationRequest, eq(assessorReview.requestId, verificationRequest.id))
        .where(account.role === "employer" ? and(inArray(verificationRequest.learnerId, ids), eq(assessorReview.conflictStatus, "cleared"), ne(assessorReview.status, "recused")) : and(inArray(verificationRequest.learnerId, ids), eq(assessorReview.assessorId, me), eq(assessorReview.conflictStatus, "cleared"), ne(assessorReview.status, "recused"))),
      db.select({ userId: professionalVerification.userId }).from(professionalVerification)
        .where(and(eq(professionalVerification.status, "approved"), account.role === "employer" ? eq(professionalVerification.kind, "assessor") : eq(professionalVerification.kind, "organization"))),
    ]);
    const allowed = new Set(verified.map((row) => row.userId));
    const pairs = account.role === "employer" ? appPairs.flatMap((a) => reviewPairs.filter((r) => r.learnerId === a.learnerId && allowed.has(r.otherId)).map((r) => ({ learnerId: a.learnerId, otherId: r.otherId })))
      : reviewPairs.flatMap((r) => appPairs.filter((a) => a.learnerId === r.learnerId && allowed.has(a.otherId)).map((a) => ({ learnerId: r.learnerId, otherId: a.otherId })));
    const peopleIds = [...new Set(pairs.map((pair) => pair.otherId))];
    const people = peopleIds.length ? await db.select({ id: user.id, name: user.name }).from(user).where(inArray(user.id, peopleIds)) : [];
    const peopleById = new Map(people.map((person) => [person.id, person]));
    caseStarts = pairs.flatMap((pair) => peopleById.has(pair.otherId) ? [{ learnerId: pair.learnerId, person: peopleById.get(pair.otherId)! }] : []);
  }

  return <main className="min-h-screen bg-surface-50 text-navy-950"><WorkspaceHeader kind={kind} label="Messages" />
    <div className="mx-auto max-w-5xl px-5 py-8 sm:px-8"><div className="flex flex-wrap items-end justify-between gap-4"><div><Badge variant="secondary" className="bg-accent-50 text-accent-800">Private conversations</Badge><h1 className="mt-3 text-3xl font-semibold tracking-tight">Messages</h1><p className="mt-2 text-sm leading-6 text-surface-600">Only the two participants can read a conversation. Start with a person connected to an application, task, assessment, or an explicit peer opt-in.</p></div><Badge variant="outline">{memberships.length} conversations</Badge></div>
      <section aria-label="Your conversations" className="mt-6 space-y-2">{memberships.map(({ membership, item }) => {
        const personId = counterpart.get(item.id);
        const latest = latestMessage.get(item.id);
        const unread = !!latest && latest.senderId !== me && (!membership.lastReadAt || latest.createdAt > membership.lastReadAt);
        const isBlocked = !!personId && (blockedSet.has(`${me}:${personId}`) || blockedSet.has(`${personId}:${me}`));
        return <Link key={item.id} href={`/messages/${item.id}`} className="flex items-center gap-4 rounded-xl border border-surface-200 bg-white p-4 shadow-subtle hover:border-accent-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-600"><span className={`grid size-11 shrink-0 place-items-center rounded-full ${unread ? "bg-accent-100 text-accent-900" : "bg-surface-100 text-surface-600"}`}><MessageSquareText size={19} aria-hidden="true" /></span><span className="min-w-0 flex-1"><span className="flex flex-wrap items-center gap-2 font-semibold">{otherName.get(personId ?? "") ?? "ProofWork member"}{unread && <span className="rounded-full bg-accent-100 px-2 py-0.5 text-xs text-accent-900">Unread</span>}{isBlocked && <span className="rounded-full bg-surface-100 px-2 py-0.5 text-xs text-surface-600">Paused</span>}</span><span className="mt-1 block truncate text-sm text-surface-600">{latest ? latest.senderId === me ? `You: ${latest.body}` : latest.body : "Conversation started — send a message when you’re ready."}</span></span><ArrowRight size={17} className="shrink-0 text-surface-400" aria-hidden="true" /></Link>;
      })}{memberships.length === 0 && <div className="rounded-xl border border-dashed border-surface-300 bg-white p-7 text-center text-sm text-surface-600">No conversations yet. You can start one below when there’s an established connection.</div>}</section>
      <section aria-labelledby="start-messaging-heading" className="mt-10"><h2 id="start-messaging-heading" className="text-xl font-semibold">Start a conversation</h2>
        {applications.length > 0 && <div className="mt-4 rounded-xl border border-surface-200 bg-white p-5"><h3 className="font-semibold">Applications</h3><ul className="mt-3 divide-y divide-surface-100">{applications.map(({ application, opportunity: listing, person }) => { const participant = account?.role === "employer" ? application.candidateId : listing.employerId; const label = account?.role === "employer" ? person.name : person.name; return <li key={application.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><span className="text-sm"><strong>{label}</strong><span className="block text-xs text-surface-500">{listing.title} · application</span></span><StartForm kind="application" referenceId={application.id} participantId={participant} label={label} /></li>; })}</ul></div>}
        {tasks.length > 0 && <div className="mt-4 rounded-xl border border-surface-200 bg-white p-5"><h3 className="font-semibold">Employer tasks</h3><ul className="mt-3 divide-y divide-surface-100">{tasks.map(({ task, person }) => <li key={task.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><span className="text-sm"><strong>{person.name}</strong><span className="block text-xs text-surface-500">{task.title} · task</span></span><StartForm kind="task" referenceId={task.id} participantId={person.id} label={person.name} /></li>)}</ul></div>}
        {reviews.length > 0 && <div className="mt-4 rounded-xl border border-surface-200 bg-white p-5"><h3 className="font-semibold">Assessments</h3><ul className="mt-3 divide-y divide-surface-100">{reviews.map(({ review, person }) => <li key={review.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><span className="text-sm"><strong>{person.name}</strong><span className="block text-xs text-surface-500">Assessment conversation</span></span><StartForm kind="review" referenceId={review.id} participantId={person.id} label={person.name} /></li>)}</ul></div>}
        {caseStarts.length > 0 && <div className="mt-4 rounded-xl border border-surface-200 bg-white p-5"><h3 className="font-semibold">Shared learner cases</h3><p className="mt-1 text-xs leading-5 text-surface-500">Only approved employers and assessors connected to the same learner can coordinate here. The conversation does not grant access to private assessment evidence.</p><ul className="mt-3 divide-y divide-surface-100">{caseStarts.map(({ learnerId, person }, index) => <li key={`${learnerId}:${person.id}:${index}`} className="flex flex-wrap items-center justify-between gap-3 py-3"><span className="text-sm"><strong>{person.name}</strong><span className="block text-xs text-surface-500">Shared learner case</span></span><StartForm kind="learner_case" referenceId={learnerId} participantId={person.id} label={person.name} /></li>)}</ul></div>}
        {availablePeers.length > 0 && <div className="mt-4 rounded-xl border border-surface-200 bg-white p-5"><h3 className="font-semibold">Learners open to peer messages</h3><p className="mt-1 text-xs text-surface-500">Only learners who enabled peer messages appear here.</p><ul className="mt-3 divide-y divide-surface-100">{availablePeers.map(({ profile, person }) => <li key={person.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><span className="text-sm"><strong>{person.name}</strong>{profile.headline && <span className="block text-xs text-surface-500">{profile.headline}</span>}</span><StartForm kind="peer" referenceId={null} participantId={person.id} label={person.name} /></li>)}</ul></div>}
        {applications.length + tasks.length + reviews.length + availablePeers.length + caseStarts.length === 0 && <p className="mt-3 rounded-xl bg-white p-5 text-sm text-surface-600">No eligible contacts are available yet. Conversations appear when you share an application, task, assessment, or peer messaging consent.</p>}
      </section>
    </div>
  </main>;
}
