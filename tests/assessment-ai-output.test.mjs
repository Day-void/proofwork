import assert from "node:assert/strict";
import test from "node:test";
import { parseAssessmentAnalysisOutput } from "../src/lib/ai/assessment-output.ts";

const allowed = new Set(["criterion-1", "criterion-2"]);
const output = (criterionObservations = []) => JSON.stringify({
  summary: "Evidence summary",
  evidenceGaps: [],
  criterionObservations,
  limitations: [],
});
const observation = (criterionId) => ({
  criterionId,
  observation: "The supplied work demonstrates this behavior.",
  evidenceSignals: ["Submission narrative"],
  questionsForAssessor: ["Can you verify this in the linked evidence?"],
  confidence: "medium",
});

test("AI analysis output accepts known rubric criterion ids", () => {
  assert.equal(parseAssessmentAnalysisOutput(output([observation("criterion-1")]), allowed).criterionObservations.length, 1);
});

test("AI analysis output rejects invented or duplicate criterion ids", () => {
  assert.throws(() => parseAssessmentAnalysisOutput(output([observation("invented")]), allowed));
  assert.throws(() => parseAssessmentAnalysisOutput(output([observation("criterion-1"), observation("criterion-1")]), allowed));
});

test("AI analysis output enforces bounded response fields", () => {
  assert.throws(() => parseAssessmentAnalysisOutput(output([{
    ...observation("criterion-1"), observation: "x".repeat(601),
  }]), allowed));
});
