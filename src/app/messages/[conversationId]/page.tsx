import type { Metadata } from "next";
import Link from "next/link";
import { and, desc, eq, or } from "drizzle-orm";
import { ArrowLeft, Ban, MessageSquareText } from "lucide-react";
import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { WorkspaceHeader } from "@/components/dashboard/workspace-header";
import { blockConversationParticipant, reportDirectMessage, sendDirectMessage, unblockConversationParticipant } from "@/features/messaging/actions";
import { requireRole } from "@/lib/auth/guards";
import { db } from "@/lib/database";
import { conversation, conversationParticipant, directMessage, user, userBlock } from "@/lib/database/schema";

export const metadata: Metadata = { title: "Conversation" };
const workspaceKinds = { learner: "learner", assessor: "assessor", moderator: "assessor", admin: "admin", employer: "employer" } as const;

export default async function ConversationPage({ params }: { params: Promise<{ conversationId: string }> }) {
  const session = await requireRole(["learner", "employer", "assessor", "moderator", "admin"]);
  if (!db) throw new Error("Messages require a configured database.");
  const { conversationId } = await params;
  const [membership] = await db.select({ membership: conversationParticipant, item: conversation })
    .from(conversationParticipant).innerJoin(conversation, eq(conversationParticipant.conversationId, conversation.id))
    .where(and(eq(conversationParticipant.conversationId, conversationId), eq(conversationParticipant.userId, session.user.id))).limit(1);
  if (!membership) notFound();
  const participants = await db.select({ userId: conversationParticipant.userId }).from(conversationParticipant)
    .where(eq(conversationParticipant.conversationId, conversationId));
  if (participants.length !== 2) notFound();
  const counterpartId = participants.find((entry) => entry.userId !== session.user.id)?.userId;
  if (!counterpartId) notFound();
  const [other, history, account] = await Promise.all([
    db.select({ name: user.name }).from(user).where(eq(user.id, counterpartId)).limit(1),
    db.select({ message: directMessage, senderName: user.name }).from(directMessage).innerJoin(user, eq(directMessage.senderId, user.id))
      .where(eq(directMessage.conversationId, conversationId)).orderBy(desc(directMessage.createdAt)).limit(200),
    db.select({ role: user.role }).from(user).where(eq(user.id, session.user.id)).limit(1),
  ]);
  if (!other[0]) notFound();
  const [block] = await db.select({ id: userBlock.id, blockerId: userBlock.blockerId }).from(userBlock).where(or(
    and(eq(userBlock.blockerId, session.user.id), eq(userBlock.blockedId, counterpartId)),
    and(eq(userBlock.blockerId, counterpartId), eq(userBlock.blockedId, session.user.id)),
  )).limit(1);
  if (history.some(({ message }) => message.senderId !== session.user.id) && (!membership.membership.lastReadAt || history.some(({ message }) => message.senderId !== session.user.id && message.createdAt > membership.membership.lastReadAt!))) {
    await db.update(conversationParticipant).set({ lastReadAt: new Date() })
      .where(and(eq(conversationParticipant.conversationId, conversationId), eq(conversationParticipant.userId, session.user.id)));
  }
  const kind = account[0] && account[0].role in workspaceKinds ? workspaceKinds[account[0].role as keyof typeof workspaceKinds] : "learner";
  const paused = !!block;

  return <main className="min-h-screen bg-surface-50 text-navy-950"><WorkspaceHeader kind={kind} label="Messages" />
    <div className="mx-auto max-w-4xl px-5 py-8 sm:px-8"><Link href="/messages" className="inline-flex items-center gap-2 text-sm font-medium text-surface-600 hover:text-navy-900"><ArrowLeft size={16} aria-hidden="true" /> All messages</Link>
      <div className="mt-5 flex flex-wrap items-start justify-between gap-3"><div className="flex items-start gap-3"><span className="grid size-11 place-items-center rounded-full bg-accent-50 text-accent-800"><MessageSquareText size={20} aria-hidden="true" /></span><div><h1 className="text-2xl font-semibold tracking-tight">{other[0].name}</h1><p className="mt-1 text-sm text-surface-600">Private conversation</p></div></div><div className="flex items-center gap-2">{paused && <><Badge variant="outline">Messaging paused</Badge>{block?.blockerId === session.user.id ? <form action={unblockConversationParticipant}><input type="hidden" name="conversationId" value={conversationId} /><Button type="submit" size="sm" variant="outline">Unblock participant</Button></form> : <span className="text-xs text-surface-500">The other participant paused messages.</span>}</>}{!paused && <form action={blockConversationParticipant}><input type="hidden" name="conversationId" value={conversationId} /><Button type="submit" size="sm" variant="outline"><Ban size={14} className="mr-2" aria-hidden="true" />Block participant</Button></form>}</div></div>
      <section aria-label="Conversation messages" className="mt-6 space-y-3 rounded-2xl border border-surface-200 bg-white p-4 sm:p-6">{history.length ? [...history].reverse().map(({ message, senderName }) => <article key={message.id} className={`max-w-[90%] rounded-xl p-4 sm:max-w-[78%] ${message.senderId === session.user.id ? "ml-auto bg-navy-900 text-white" : "bg-surface-100 text-navy-950"}`}><div className="flex flex-wrap items-center justify-between gap-2 text-xs"><strong>{message.senderId === session.user.id ? "You" : senderName}</strong><time dateTime={message.createdAt.toISOString()} className={message.senderId === session.user.id ? "text-white/70" : "text-surface-500"}>{message.createdAt.toLocaleString()}</time></div><p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6">{message.body}</p>{message.senderId !== session.user.id && <details className="mt-3"><summary className="cursor-pointer text-xs underline underline-offset-2">Report this message</summary><form action={reportDirectMessage} className="mt-2 space-y-2"><input type="hidden" name="messageId" value={message.id} /><label className="block text-xs">Why are you reporting it?<textarea name="reason" required minLength={10} maxLength={1000} rows={3} className="mt-1 block w-full rounded-md border border-surface-300 bg-white px-3 py-2 text-sm text-navy-950" placeholder="Please include at least 10 characters." /></label><Button type="submit" size="sm" variant="outline">Send report</Button></form></details>}</article>) : <div className="rounded-xl border border-dashed border-surface-300 p-7 text-center"><p className="text-sm font-medium">Start the conversation when you’re ready.</p><p className="mt-1 text-xs text-surface-500">Keep personal contact details and sensitive assessment information private.</p></div>}</section>
      {paused ? <p role="status" className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">This conversation is paused because a participant blocked the other. Existing messages remain visible to the participants.</p> : <form action={sendDirectMessage} className="mt-4 rounded-xl border border-surface-200 bg-white p-4"><input type="hidden" name="conversationId" value={conversationId} /><label htmlFor="message-body" className="text-sm font-semibold">Write a message</label><textarea id="message-body" name="body" required minLength={1} maxLength={4000} rows={4} className="mt-2 block w-full rounded-lg border border-surface-300 px-3 py-2 text-sm leading-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-600" placeholder="Write a respectful, work-related message…" /><div className="mt-3 flex flex-wrap items-center justify-between gap-3"><p className="text-xs text-surface-500">Messages are private to this conversation. Maximum 4,000 characters.</p><Button type="submit" className="bg-navy-900 text-white hover:bg-navy-800">Send message</Button></div></form>}
    </div>
  </main>;
}
