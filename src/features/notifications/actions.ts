"use server";

import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod/v4";
import { requireRole } from "@/lib/auth/guards";
import { db } from "@/lib/database";
import { notification, notificationPreference, userRoles } from "@/lib/database/schema";

function requireDatabase() {
  if (!db) throw new Error("Notifications require a configured database.");
  return db;
}

export async function markNotificationRead(formData: FormData) {
  const actor = await requireRole([...userRoles]);
  const id = z.string().uuid().parse(formData.get("notificationId"));
  await requireDatabase().update(notification).set({ readAt: new Date() })
    .where(and(eq(notification.id, id), eq(notification.userId, actor.user.id), isNull(notification.readAt)));
  revalidatePath("/dashboard/notifications");
}

export async function markAllNotificationsRead() {
  const actor = await requireRole([...userRoles]);
  await requireDatabase().update(notification).set({ readAt: new Date() })
    .where(and(eq(notification.userId, actor.user.id), isNull(notification.readAt)));
  revalidatePath("/dashboard/notifications");
}

export async function updateNotificationPreference(formData: FormData) {
  const actor = await requireRole([...userRoles]);
  const values = z.object({
    category: z.enum(["application", "opportunity", "verification", "assessment", "message"]),
    enabled: z.enum(["true", "false"]).transform((value) => value === "true"),
  }).parse({ category: formData.get("category"), enabled: formData.get("enabled") });
  await requireDatabase().insert(notificationPreference).values({
    id: crypto.randomUUID(), userId: actor.user.id, category: values.category, enabled: values.enabled,
  }).onConflictDoUpdate({
    target: [notificationPreference.userId, notificationPreference.category],
    set: { enabled: values.enabled, updatedAt: new Date() },
  });
  revalidatePath("/dashboard/notifications");
  revalidatePath("/dashboard/notifications/preferences");
}
