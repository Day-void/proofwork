import type { NotificationCategory } from "@/features/notifications/service";

export const notificationPreferenceOptions: Array<{
  category: NotificationCategory;
  label: string;
  description: string;
}> = [
  { category: "application", label: "Applications", description: "New applications and changes to your application status." },
  { category: "opportunity", label: "Opportunities", description: "Updates about listings you submitted or follow." },
  { category: "verification", label: "Professional verification", description: "Decisions about organization or assessor verification." },
  { category: "assessment", label: "Assessments", description: "Updates about challenges, reviews, and assessment results." },
  { category: "account", label: "Account and platform", description: "Important account and service notices." },
  { category: "message", label: "Messages", description: "New messages from people you are connected with." },
];
