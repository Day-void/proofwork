import type { notification } from "@/lib/database/schema";

export type NotificationCategory = "application" | "opportunity" | "verification" | "assessment" | "account" | "message";

export function notificationValues(input: {
  userId: string;
  category: NotificationCategory;
  title: string;
  body: string;
  href: string;
  dedupeKey: string;
}) {
  if (!input.href.startsWith("/") || input.href.startsWith("//")) {
    throw new Error("Notification links must stay inside ProofWork.");
  }
  if (input.title.length < 1 || input.title.length > 160 || input.body.length < 1 || input.body.length > 500) {
    throw new Error("Notification content exceeds its allowed length.");
  }
  return { id: crypto.randomUUID(), ...input } satisfies typeof notification.$inferInsert;
}
