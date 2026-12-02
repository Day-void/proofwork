import { z } from "zod/v4";
import { opportunityTypes } from "../../lib/domain/opportunities.mjs";

export const opportunityInputSchema = z.object({
  title: z.string().trim().min(5).max(120),
  description: z.string().trim().min(50).max(6000),
  industry: z.string().trim().min(2).max(100),
  occupation: z.string().trim().min(2).max(120),
  type: z.enum(opportunityTypes),
  workMode: z.enum(["onsite", "hybrid", "remote"]),
  location: z.string().trim().max(120),
  compensation: z.string().trim().min(2).max(300),
  voluntary: z.boolean(),
  requiredSkills: z.array(z.string().trim().min(2).max(80)).max(20),
  mandatoryRequirements: z.string().trim().max(3000),
  applicationDeadline: z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => !Number.isNaN(new Date(`${value}T00:00:00.000Z`).getTime()))]),
});

export type OpportunityInput = z.infer<typeof opportunityInputSchema>;

export function allowedApplicationOrigins(next: "under_review" | "interview" | "offered" | "declined") {
  if (next === "under_review") return ["submitted"] as const;
  if (next === "interview") return ["under_review"] as const;
  if (next === "offered") return ["interview"] as const;
  return ["submitted", "under_review", "interview"] as const;
}
