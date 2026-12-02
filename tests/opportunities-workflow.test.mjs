import assert from "node:assert/strict";
import test from "node:test";
import { allowedApplicationOrigins, opportunityInputSchema } from "../src/features/opportunities/validation.ts";

test("an opportunity requires fair-work details and accepts all supported sectors", () => {
  const opportunity = opportunityInputSchema.parse({
    title: "Junior care assistant", description: "Support residents with daily tasks, coordinate with the care team, and maintain clear records.",
    industry: "Healthcare", occupation: "Care assistant", type: "permanent", workMode: "onsite", location: "Harare",
    compensation: "Salary discussed during application", voluntary: false, requiredSkills: ["Communication", "Record keeping"],
    mandatoryRequirements: "Current registration required", applicationDeadline: "2030-02-28",
  });
  assert.equal(opportunity.industry, "Healthcare");
  assert.equal(opportunity.requiredSkills.length, 2);
});

test("opportunity validation rejects missing compensation, invalid dates, and excessive skill lists", () => {
  const base = {
    title: "Assistant role", description: "A role description long enough to describe work, expectations, hours, and the team.",
    industry: "Retail", occupation: "Sales assistant", type: "permanent", workMode: "onsite", location: "", compensation: "Pay range provided",
    voluntary: false, requiredSkills: [], mandatoryRequirements: "", applicationDeadline: "",
  };
  assert.throws(() => opportunityInputSchema.parse({ ...base, compensation: "" }));
  assert.throws(() => opportunityInputSchema.parse({ ...base, applicationDeadline: "2030-99-99" }));
  assert.throws(() => opportunityInputSchema.parse({ ...base, requiredSkills: Array.from({ length: 21 }, (_, i) => `Skill ${i}`) }));
});

test("employer application status transitions require the previous workflow stage", () => {
  assert.deepEqual(allowedApplicationOrigins("under_review"), ["submitted"]);
  assert.deepEqual(allowedApplicationOrigins("interview"), ["under_review"]);
  assert.deepEqual(allowedApplicationOrigins("offered"), ["interview"]);
  assert.deepEqual(allowedApplicationOrigins("declined"), ["submitted", "under_review", "interview"]);
});
