import type { Metadata } from "next";
import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { Bell, CheckCheck, Settings2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { WorkspaceHeader } from "@/components/dashboard/workspace-header";
import { markAllNotificationsRead, markNotificationRead } from "@/features/notifications/actions";
import { requireRole } from "@/lib/auth/guards";
import { db } from "@/lib/database";
import { notification, user, userRoles } from "@/lib/database/schema";

export const metadata: Metadata = { title: "Notifications" };

const workspaceKinds = { learner: "learner", assessor: "assessor", moderator: "assessor", admin: "admin", employer: "employer" } as const;

export default async function NotificationsPage() {
  const session = await requireRole([...userRoles]);
  if (!db) throw new Error("Notifications require a configured database.");
  const [account] = await db.select({ role: user.role }).from(user).where(eq(user.id, session.user.id)).limit(1);
  const items = await db.select().from(notification).where(eq(notification.userId, session.user.id))
    .orderBy(desc(notification.createdAt)).limit(100);
  const unreadCount = items.filter((item) => !item.readAt).length;
  const kind = account && account.role in workspaceKinds ? workspaceKinds[account.role as keyof typeof workspaceKinds] : "learner";

  return <main className="min-h-screen bg-surface-50 text-navy-950">
    <WorkspaceHeader kind={kind} label="Notifications" />
    <div className="mx-auto max-w-4xl px-5 py-8 sm:px-8 sm:py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><Badge variant="secondary" className="bg-accent-50 text-accent-800">Your account</Badge><h1 className="mt-3 text-3xl font-semibold tracking-[-.045em]">Notifications</h1><p className="mt-2 text-sm text-surface-600">Updates about applications, opportunities, reviews, and verification decisions.</p><Link href="/dashboard/notifications/preferences" className="mt-3 inline-flex items-center gap-2 text-sm font-medium text-accent-800 underline underline-offset-2"><Settings2 size={15} aria-hidden="true" /> Notification preferences</Link></div>
        {unreadCount > 0 && <form action={markAllNotificationsRead}><Button type="submit" variant="outline" size="sm"><CheckCheck className="mr-2 size-4" />Mark all read</Button></form>}
      </div>
      <p className="mt-5 text-xs font-medium text-surface-500" aria-live="polite">{unreadCount} unread</p>
      <section aria-label="Recent notifications" className="mt-3 space-y-3">
        {items.length ? items.map((item) => <article key={item.id} className={`rounded-xl border bg-white p-4 shadow-subtle ${item.readAt ? "border-surface-200" : "border-accent-200"}`}>
          <div className="flex items-start gap-3"><span className={`mt-0.5 grid size-9 shrink-0 place-items-center rounded-lg ${item.readAt ? "bg-surface-100 text-surface-500" : "bg-accent-50 text-accent-800"}`}><Bell className="size-4" aria-hidden="true" /></span><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold">{item.title}</h2><time className="text-xs text-surface-500" dateTime={item.createdAt.toISOString()}>{item.createdAt.toLocaleString()}</time></div><p className="mt-1 text-sm leading-6 text-surface-600">{item.body}</p><div className="mt-3 flex flex-wrap items-center gap-3"><Link href={item.href} className="text-sm font-semibold text-accent-800 underline underline-offset-2">View update</Link>{!item.readAt && <form action={markNotificationRead}><input type="hidden" name="notificationId" value={item.id} /><button className="text-sm text-surface-600 underline underline-offset-2" type="submit">Mark read</button></form>}</div></div></div>
        </article>) : <div className="rounded-2xl border border-dashed border-surface-300 bg-white px-6 py-12 text-center"><span className="mx-auto grid size-12 place-items-center rounded-2xl bg-accent-50 text-accent-700"><Bell className="size-5" /></span><h2 className="mt-3 font-semibold">You’re all caught up</h2><p className="mt-1 text-sm text-surface-600">When something needs your attention, you’ll find it here.</p></div>}
      </section>
    </div>
  </main>;
}
