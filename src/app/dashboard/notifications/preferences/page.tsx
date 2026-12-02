import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Bell } from "lucide-react";
import { eq } from "drizzle-orm";
import { Button } from "@/components/ui/button";
import { WorkspaceHeader } from "@/components/dashboard/workspace-header";
import { notificationPreferenceOptions } from "@/features/notifications/preferences";
import { updateNotificationPreference } from "@/features/notifications/actions";
import { requireRole } from "@/lib/auth/guards";
import { db } from "@/lib/database";
import { notificationPreference, user, userRoles } from "@/lib/database/schema";

export const metadata: Metadata = { title: "Notification preferences" };

const workspaceKinds = { learner: "learner", assessor: "assessor", moderator: "assessor", admin: "admin", employer: "employer" } as const;

export default async function NotificationPreferencesPage() {
  const session = await requireRole([...userRoles]);
  if (!db) throw new Error("Notification preferences require a configured database.");
  const [account, preferences] = await Promise.all([
    db.select({ role: user.role }).from(user).where(eq(user.id, session.user.id)).limit(1),
    db.select().from(notificationPreference).where(eq(notificationPreference.userId, session.user.id)),
  ]);
  const role = account[0]?.role;
  const kind = role && role in workspaceKinds ? workspaceKinds[role as keyof typeof workspaceKinds] : "learner";
  const saved = new Map(preferences.map((item) => [item.category, item.enabled]));

  return <main className="min-h-screen bg-surface-50 text-navy-950">
    <WorkspaceHeader kind={kind} label="Notification preferences" />
    <div className="mx-auto max-w-3xl px-5 py-8 sm:px-8">
      <Link href="/dashboard/notifications" className="inline-flex items-center gap-2 text-sm font-medium text-surface-600 hover:text-navy-900"><ArrowLeft size={16} aria-hidden="true" /> Notifications</Link>
      <div className="mt-5 flex items-start gap-3"><span className="grid size-10 place-items-center rounded-xl bg-accent-50 text-accent-800"><Bell size={18} aria-hidden="true" /></span><div><h1 className="text-2xl font-semibold tracking-tight">Notification preferences</h1><p className="mt-1 text-sm leading-6 text-surface-600">Choose which in-app updates appear in your inbox. Important account notices remain enabled.</p></div></div>
      <section aria-label="In-app notification categories" className="mt-6 divide-y divide-surface-200 rounded-xl border border-surface-200 bg-white px-5">
        {notificationPreferenceOptions.map((option) => {
          const enabled = option.category === "account" ? true : (saved.get(option.category) ?? true);
          return <article key={option.category} className="flex flex-wrap items-center justify-between gap-4 py-5">
            <div className="min-w-0"><h2 className="text-sm font-semibold">{option.label}</h2><p className="mt-1 text-sm leading-5 text-surface-600">{option.description}</p></div>
            {option.category === "account" ? <span className="rounded-full bg-accent-50 px-3 py-1 text-xs font-medium text-accent-900">Always on</span> : <form action={updateNotificationPreference}>
              <input type="hidden" name="category" value={option.category} />
              <input type="hidden" name="enabled" value={enabled ? "false" : "true"} />
              <Button type="submit" size="sm" variant={enabled ? "outline" : "default"} aria-label={`${enabled ? "Turn off" : "Turn on"} ${option.label} notifications`}>
                {enabled ? "Turn off" : "Turn on"}
              </Button>
            </form>}
          </article>;
        })}
      </section>
    </div>
  </main>;
}
