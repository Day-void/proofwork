import { z } from "zod/v4";

const httpsUrl = z.string().trim().url().max(2048).refine((value) => {
  try { return new URL(value).protocol === "https:"; } catch { return false; }
}, "Use a secure HTTPS link.");

const optionalHttpsUrl = z.preprocess(
  (value) => typeof value === "string" && value.trim() === "" ? undefined : value,
  httpsUrl.optional(),
);

const sharedFields = {
  subjectName: z.string().trim().min(2).max(160),
  country: z.string().trim().min(2).max(100),
  registrationNumber: z.string().trim().max(120),
  website: optionalHttpsUrl,
  evidenceUrl: httpsUrl,
  applicantNote: z.string().trim().min(20).max(1500),
};

export const professionalVerificationSubmissionSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("organization"),
    ...sharedFields,
    qualificationTitle: z.literal("").optional(),
    issuerName: z.literal("").optional(),
  }),
  z.object({
    kind: z.literal("assessor"),
    ...sharedFields,
    qualificationTitle: z.string().trim().min(2).max(160),
    issuerName: z.string().trim().min(2).max(160),
  }),
]);

export const professionalVerificationReviewSchema = z.object({
  caseId: z.string().uuid(),
  decision: z.enum(["approved", "rejected", "suspended", "revoked"]),
  reviewNote: z.string().trim().max(1500),
}).refine((values) => values.decision === "approved" || values.reviewNote.length >= 10, {
  path: ["reviewNote"],
  message: "Explain a rejection, suspension, or revocation in at least 10 characters.",
});

export type ProfessionalVerificationSubmission = z.infer<typeof professionalVerificationSubmissionSchema>;
export type ProfessionalVerificationStatus = "pending" | "approved" | "rejected" | "suspended" | "revoked";
export type ProfessionalVerificationDecision = z.infer<typeof professionalVerificationReviewSchema>["decision"];

export function canReviewProfessionalVerification(status: ProfessionalVerificationStatus, decision: ProfessionalVerificationDecision) {
  if (status === "pending") return decision === "approved" || decision === "rejected";
  if (status === "approved") return decision === "suspended" || decision === "revoked";
  return false;
}

export function canSubmitVerification(status?: ProfessionalVerificationStatus) {
  return status === undefined || ["rejected", "suspended", "revoked"].includes(status);
}
