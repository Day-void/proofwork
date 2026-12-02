import test from "node:test";
import assert from "node:assert/strict";
import { canReviewProfessionalVerification, canSubmitVerification, professionalVerificationSubmissionSchema } from "../src/features/professional-verification/validation.ts";

const validOrganization = {
  kind: "organization",
  subjectName: "Proofwork Test Cooperative",
  country: "Zimbabwe",
  registrationNumber: "REG-123",
  website: "https://example.org",
  qualificationTitle: "",
  issuerName: "",
  evidenceUrl: "https://example.org/registry-record",
  applicantNote: "This is a synthetic organization verification request for a test.",
};

test("organization requests accept a secure evidence link and optional registry fields", () => {
  assert.equal(professionalVerificationSubmissionSchema.safeParse(validOrganization).success, true);
  assert.equal(professionalVerificationSubmissionSchema.safeParse({ ...validOrganization, website: "" }).success, true);
});

test("assessor qualification requests require qualification and issuer provenance", () => {
  const assessor = { ...validOrganization, kind: "assessor", qualificationTitle: "Registered Assessor", issuerName: "Professional Council" };
  assert.equal(professionalVerificationSubmissionSchema.safeParse(assessor).success, true);
  assert.equal(professionalVerificationSubmissionSchema.safeParse({ ...assessor, issuerName: "" }).success, false);
});

test("verification evidence and websites reject insecure HTTP links", () => {
  assert.equal(professionalVerificationSubmissionSchema.safeParse({ ...validOrganization, evidenceUrl: "http://example.org/evidence" }).success, false);
  assert.equal(professionalVerificationSubmissionSchema.safeParse({ ...validOrganization, website: "http://example.org" }).success, false);
});

test("only one active case is allowed and decisions follow the verification lifecycle", () => {
  assert.equal(canSubmitVerification(undefined), true);
  assert.equal(canSubmitVerification("rejected"), true);
  assert.equal(canSubmitVerification("pending"), false);
  assert.equal(canSubmitVerification("approved"), false);
  assert.equal(canReviewProfessionalVerification("pending", "approved"), true);
  assert.equal(canReviewProfessionalVerification("pending", "suspended"), false);
  assert.equal(canReviewProfessionalVerification("approved", "suspended"), true);
  assert.equal(canReviewProfessionalVerification("rejected", "approved"), false);
});
