import { z } from "zod/v4";

const analysisSchema = z.object({
  summary: z.string().max(1200),
  evidenceGaps: z.array(z.string().max(300)).max(8),
  criterionObservations: z.array(z.object({
    criterionId: z.string(),
    observation: z.string().max(600),
    evidenceSignals: z.array(z.string().max(240)).max(4),
    questionsForAssessor: z.array(z.string().max(240)).max(4),
    confidence: z.enum(["low", "medium", "high"]),
  })).max(20),
  limitations: z.array(z.string().max(300)).max(8),
});

export function parseAssessmentAnalysisOutput(outputText: string, criterionIds: ReadonlySet<string>) {
  const result = analysisSchema.parse(JSON.parse(outputText));
  const observedIds = result.criterionObservations.map((item) => item.criterionId);
  if (observedIds.some((id) => !criterionIds.has(id)) || new Set(observedIds).size !== observedIds.length) {
    throw new Error("AI output referenced an unknown or duplicate rubric criterion.");
  }
  return result;
}
