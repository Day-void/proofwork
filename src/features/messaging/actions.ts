"use server";

import { and, eq, gte, inArray, ne, or } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod/v4";
import { notificationValues } from "@/features/notifications/service";
import { canAccessConversation, canStartPeerConversation, isMessageRateLimited, messagePairKey } from "@/features/messaging/policy.mjs";
import { requireRole } from "@/lib/auth/guards";
import { db } from "@/lib/database";
import { transactionalDb } from "@/lib/database/transaction";
import {
  assessorReview,
  conversation,
  conversationParticipant,
  directMessage,
  auditLog,
  employerTask,
  learnerProfile,
  messageReport,
  notification,
  notificationPreference,
  opportunity,
  opportunityApplication,
  professionalVerification,
  user,
  userBlock,
  verificationRequest,
  userRoles,
} from "@/lib/database/schema";

type ConversationKind = "application" | "task" | "review" | "peer" | "learner_case";

function requireTransactionDatabase() {
  if (!transactionalDb) throw new Error("Messaging needs a transaction-capable Neon connection. Configure DATABASE_URL_UNPOOLED.");
  return transactionalDb;
}

function requireDatabase() {
  if (!db) throw new Error("Messaging requires a configured database.");
  return db;
}

const conversationInput = z.object({
  kind: z.enum(["application", "task", "review", "peer", "learner_case"]),
  referenceId: z.string().max(100).nullable(),
  participantId: z.string().min(1).max(100),
});

async function relationshipExists(
  tx: Parameters<Parameters<NonNullable<typeof transactionalDb>["transaction"]>[0]>[0],
  kind: ConversationKind,
  referenceId: string | null,
  firstId: string,
  secondId: string,
) {
  const members = new Set([firstId, secondId]);
  const [accounts] = await Promise.all([
    tx.select({ id: user.id, role: user.role, disabled: user.disabled }).from(user).where(inArray(user.id, [...members])),
  ]);
  if (accounts.length !== 2 || accounts.some((account) => account.disabled)) return false;
  const roleById = new Map(accounts.map((account) => [account.id, account.role]));

  if (kind === "application") {
    if (referenceId === null || !members.has(firstId) || new Set([roleById.get(firstId), roleById.get(secondId)]).size !== 2) return false;
    if (![roleById.get(firstId), roleById.get(secondId)].includes("learner") || ![roleById.get(firstId), roleById.get(secondId)].includes("employer")) return false;
    const [match] = await tx.select({ id: opportunityApplication.id }).from(opportunityApplication)
      .innerJoin(opportunity, eq(opportunityApplication.opportunityId, opportunity.id))
      .where(and(
        eq(opportunityApplication.id, referenceId),
        or(
          and(eq(opportunity.employerId, firstId), eq(opportunityApplication.candidateId, secondId)),
          and(eq(opportunity.employerId, secondId), eq(opportunityApplication.candidateId, firstId)),
        ),
        ne(opportunityApplication.status, "withdrawn"),
      )).limit(1);
    return !!match;
  }

  if (kind === "task") {
    if (referenceId === null || new Set([roleById.get(firstId), roleById.get(secondId)]).size !== 2) return false;
    if (![roleById.get(firstId), roleById.get(secondId)].includes("learner") || ![roleById.get(firstId), roleById.get(secondId)].includes("employer")) return false;
    const [match] = await tx.select({ id: employerTask.id }).from(employerTask)
      .where(and(
        eq(employerTask.id, referenceId),
        or(
          and(eq(employerTask.employerId, firstId), eq(employerTask.learnerId, secondId)),
          and(eq(employerTask.employerId, secondId), eq(employerTask.learnerId, firstId)),
        ),
        ne(employerTask.status, "declined"),
      )).limit(1);
    return !!match;
  }

  if (kind === "review") {
    if (referenceId === null || new Set([roleById.get(firstId), roleById.get(secondId)]).size !== 2) return false;
    if (![roleById.get(firstId), roleById.get(secondId)].includes("learner") || ![roleById.get(firstId), roleById.get(secondId)].includes("assessor")) return false;
    const [match] = await tx.select({ id: assessorReview.id }).from(assessorReview)
      .innerJoin(verificationRequest, eq(assessorReview.requestId, verificationRequest.id))
      .where(and(
        eq(assessorReview.id, referenceId),
        or(
          and(eq(assessorReview.assessorId, firstId), eq(verificationRequest.learnerId, secondId)),
          and(eq(assessorReview.assessorId, secondId), eq(verificationRequest.learnerId, firstId)),
        ),
        eq(assessorReview.conflictStatus, "cleared"),
        ne(assessorReview.status, "recused"),
      )).limit(1);
    return !!match;
  }

  if (kind === "peer") {
    if (referenceId !== null || roleById.get(firstId) !== "learner" || roleById.get(secondId) !== "learner") return false;
    const profiles = await tx.select({ userId: learnerProfile.userId }).from(learnerProfile)
      .where(and(inArray(learnerProfile.userId, [firstId, secondId]), eq(learnerProfile.allowPeerMessages, true)));
    return profiles.length === 2 && canStartPeerConversation(roleById.get(firstId), roleById.get(secondId), profiles.some((profile) => profile.userId === firstId), profiles.some((profile) => profile.userId === secondId));
  }

  if (kind === "learner_case") {
    if (referenceId === null || roleById.get(firstId) === roleById.get(secondId)) return false;
    const employerId = roleById.get(firstId) === "employer" ? firstId : secondId;
    const assessorId = employerId === firstId ? secondId : firstId;
    const learnerId = referenceId;
    if (roleById.get(employerId) !== "employer" || roleById.get(assessorId) !== "assessor") return false;
    const [[applicationMatch], [reviewMatch], [employerVerified], [assessorVerified]] = await Promise.all([
      tx.select({ id: opportunityApplication.id }).from(opportunityApplication)
        .innerJoin(opportunity, eq(opportunityApplication.opportunityId, opportunity.id))
        .where(and(eq(opportunity.employerId, employerId), eq(opportunityApplication.candidateId, learnerId), ne(opportunityApplication.status, "withdrawn"))).limit(1),
      tx.select({ id: assessorReview.id }).from(assessorReview)
        .innerJoin(verificationRequest, eq(assessorReview.requestId, verificationRequest.id))
        .where(and(eq(assessorReview.assessorId, assessorId), eq(verificationRequest.learnerId, learnerId), eq(assessorReview.conflictStatus, "cleared"), ne(assessorReview.status, "recused"))).limit(1),
      tx.select({ id: professionalVerification.id }).from(professionalVerification)
        .where(and(eq(professionalVerification.userId, employerId), eq(professionalVerification.kind, "organization"), eq(professionalVerification.status, "approved"))).limit(1),
      tx.select({ id: professionalVerification.id }).from(professionalVerification)
        .where(and(eq(professionalVerification.userId, assessorId), eq(professionalVerification.kind, "assessor"), eq(professionalVerification.status, "approved"))).limit(1),
    ]);
    return !!applicationMatch && !!reviewMatch && !!employerVerified && !!assessorVerified;
  }

  return false;
}

export async function startConversation(formData: FormData) {
  const session = await requireRole([...userRoles]);
  const values = conversationInput.parse({
    kind: formData.get("kind"),
    referenceId: formData.get("referenceId") || null,
    participantId: formData.get("participantId"),
  });
  if (values.participantId === session.user.id) throw new Error("You can’t start a conversation with yourself.");
  const txDb = requireTransactionDatabase();
  const key = messagePairKey(values.kind, values.referenceId, session.user.id, values.participantId);
  const id = await txDb.transaction(async (tx) => {
    if (!await relationshipExists(tx, values.kind, values.referenceId, session.user.id, values.participantId)) {
      throw new Error("This conversation is not available. Check your relationship or the other learner’s messaging preference.");
    }
    const [blocked] = await tx.select({ id: userBlock.id }).from(userBlock).where(or(
      and(eq(userBlock.blockerId, session.user.id), eq(userBlock.blockedId, values.participantId)),
      and(eq(userBlock.blockerId, values.participantId), eq(userBlock.blockedId, session.user.id)),
    )).limit(1);
    if (blocked) throw new Error("This conversation can’t be started because one participant has blocked the other.");
    await tx.insert(conversation).values({ id: crypto.randomUUID(), kind: values.kind, referenceId: values.referenceId, pairKey: key, createdBy: session.user.id })
      .onConflictDoNothing({ target: conversation.pairKey });
    const [item] = await tx.select({ id: conversation.id }).from(conversation).where(eq(conversation.pairKey, key)).limit(1);
    if (!item) throw new Error("Couldn’t start this conversation. Please try again.");
    await tx.insert(conversationParticipant).values([
      { id: crypto.randomUUID(), conversationId: item.id, userId: session.user.id, lastReadAt: new Date() },
      { id: crypto.randomUUID(), conversationId: item.id, userId: values.participantId },
    ]).onConflictDoNothing();
    return item.id;
  });
  revalidatePath("/messages");
  redirect(`/messages/${id}`);
}

export async function sendDirectMessage(formData: FormData) {
  const session = await requireRole([...userRoles]);
  const values = z.object({ conversationId: z.string().uuid(), body: z.string().trim().min(1).max(4000) }).parse({
    conversationId: formData.get("conversationId"), body: formData.get("body"),
  });
  const txDb = requireTransactionDatabase();
  const messageId = crypto.randomUUID();
  await txDb.transaction(async (tx) => {
    const participants = await tx.select({ userId: conversationParticipant.userId }).from(conversationParticipant)
      .where(eq(conversationParticipant.conversationId, values.conversationId));
    if (!canAccessConversation(participants.map((item) => item.userId), session.user.id, false)) throw new Error("Conversation not found.");
    const recipientId = participants.find((item) => item.userId !== session.user.id)?.userId;
    if (!recipientId) throw new Error("Conversation recipient not found.");
    const [blocked] = await tx.select({ id: userBlock.id }).from(userBlock).where(or(
      and(eq(userBlock.blockerId, session.user.id), eq(userBlock.blockedId, recipientId)),
      and(eq(userBlock.blockerId, recipientId), eq(userBlock.blockedId, session.user.id)),
    )).limit(1);
    if (blocked) throw new Error("This conversation is paused because one participant has blocked the other.");
    // Serialize sends by account so concurrent requests cannot all pass the same count.
    const [sender] = await tx.select({ id: user.id }).from(user)
      .where(eq(user.id, session.user.id)).for("update").limit(1);
    if (!sender) throw new Error("Conversation sender is unavailable.");
    const recentMessages = await tx.select({ id: directMessage.id }).from(directMessage)
      .where(and(eq(directMessage.senderId, session.user.id), gte(directMessage.createdAt, new Date(Date.now() - 60_000))))
      .limit(61);
    if (isMessageRateLimited(recentMessages.length)) throw new Error("You’ve sent a lot of messages recently. Please wait a minute before sending more.");
    const now = new Date();
    await tx.insert(directMessage).values({ id: messageId, conversationId: values.conversationId, senderId: session.user.id, body: values.body });
    await tx.update(conversation).set({ updatedAt: now }).where(eq(conversation.id, values.conversationId));
    await tx.update(conversationParticipant).set({ lastReadAt: now }).where(and(eq(conversationParticipant.conversationId, values.conversationId), eq(conversationParticipant.userId, session.user.id)));
    const [preference] = await tx.select({ enabled: notificationPreference.enabled }).from(notificationPreference)
      .where(and(eq(notificationPreference.userId, recipientId), eq(notificationPreference.category, "message"))).limit(1);
    if (preference?.enabled !== false) {
      await tx.insert(notification).values(notificationValues({
        userId: recipientId, category: "message", title: "You have a new message",
        body: "Someone in your ProofWork network sent you a message.", href: `/messages/${values.conversationId}`,
        dedupeKey: `message:${messageId}`,
      })).onConflictDoNothing();
    }
  });
  revalidatePath(`/messages/${values.conversationId}`);
  revalidatePath("/messages");
  redirect(`/messages/${values.conversationId}`);
}

export async function markConversationRead(formData: FormData) {
  const session = await requireRole([...userRoles]);
  const id = z.string().uuid().parse(formData.get("conversationId"));
  const now = new Date();
  await requireDatabase().update(conversationParticipant).set({ lastReadAt: now })
    .where(and(eq(conversationParticipant.conversationId, id), eq(conversationParticipant.userId, session.user.id)));
  revalidatePath("/messages");
  revalidatePath(`/messages/${id}`);
}

export async function blockConversationParticipant(formData: FormData) {
  const session = await requireRole([...userRoles]);
  const id = z.string().uuid().parse(formData.get("conversationId"));
  const database = requireDatabase();
  const participants = await database.select({ userId: conversationParticipant.userId }).from(conversationParticipant)
    .where(eq(conversationParticipant.conversationId, id));
  if (participants.length !== 2 || !participants.some((item) => item.userId === session.user.id)) throw new Error("Conversation not found.");
  const blockedId = participants.find((item) => item.userId !== session.user.id)?.userId;
  if (!blockedId) throw new Error("Conversation recipient not found.");
  await database.insert(userBlock).values({ id: crypto.randomUUID(), blockerId: session.user.id, blockedId }).onConflictDoNothing();
  revalidatePath("/messages");
  revalidatePath(`/messages/${id}`);
}

export async function unblockConversationParticipant(formData: FormData) {
  const session = await requireRole([...userRoles]);
  const id = z.string().uuid().parse(formData.get("conversationId"));
  const database = requireDatabase();
  const participants = await database.select({ userId: conversationParticipant.userId }).from(conversationParticipant)
    .where(eq(conversationParticipant.conversationId, id));
  if (participants.length !== 2 || !participants.some((item) => item.userId === session.user.id)) throw new Error("Conversation not found.");
  const blockedId = participants.find((item) => item.userId !== session.user.id)?.userId;
  if (!blockedId) throw new Error("Conversation recipient not found.");
  await database.delete(userBlock).where(and(eq(userBlock.blockerId, session.user.id), eq(userBlock.blockedId, blockedId)));
  revalidatePath("/messages");
  revalidatePath(`/messages/${id}`);
}

export async function reportDirectMessage(formData: FormData) {
  const session = await requireRole([...userRoles]);
  const values = z.object({ messageId: z.string().uuid(), reason: z.string().trim().min(10).max(1000) }).parse({
    messageId: formData.get("messageId"), reason: formData.get("reason"),
  });
  const database = requireDatabase();
  const [item] = await database.select({ message: directMessage, participantId: conversationParticipant.userId })
    .from(directMessage).innerJoin(conversationParticipant, eq(directMessage.conversationId, conversationParticipant.conversationId))
    .where(and(eq(directMessage.id, values.messageId), eq(conversationParticipant.userId, session.user.id))).limit(1);
  if (!item || item.message.senderId === session.user.id) throw new Error("You can only report another participant’s message.");
  await database.insert(messageReport).values({ id: crypto.randomUUID(), messageId: item.message.id, reporterId: session.user.id, reason: values.reason }).onConflictDoNothing();
  revalidatePath("/messages");
  revalidatePath(`/messages/${item.message.conversationId}`);
}

export async function reviewMessageReport(formData: FormData) {
  const session = await requireRole(["admin", "moderator"]);
  const values = z.object({ reportId: z.string().uuid(), status: z.enum(["reviewed", "resolved", "dismissed"]) }).parse({
    reportId: formData.get("reportId"), status: formData.get("status"),
  });
  const txDb = requireTransactionDatabase();
  await txDb.transaction(async (tx) => {
    const [report] = await tx.select({ id: messageReport.id, status: messageReport.status }).from(messageReport)
      .where(eq(messageReport.id, values.reportId)).for("update").limit(1);
    if (!report || report.status !== "open") throw new Error("This report has already been reviewed or is unavailable.");
    await tx.update(messageReport).set({ status: values.status, reviewedBy: session.user.id, reviewedAt: new Date() })
      .where(eq(messageReport.id, report.id));
    await tx.insert(auditLog).values({
      id: crypto.randomUUID(), actorId: session.user.id, action: `message_report_${values.status}`,
      targetType: "message_report", targetId: report.id, details: {},
    });
  });
  revalidatePath("/admin/messages");
}
