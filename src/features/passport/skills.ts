import { z } from "zod/v4";

export const learnerSkillSchema = z.object({
  name: z.string().trim().min(2).max(80),
  industry: z.union([z.literal(""), z.string().trim().max(80)]),
  occupation: z.union([z.literal(""), z.string().trim().max(100)]),
  proficiency: z.enum(["learning", "capable", "advanced"]),
});

export type LearnerSkillInput = z.infer<typeof learnerSkillSchema>;

export function normalizeSkillName(name: string) {
  return name.trim().replace(/\s+/g, " ");
}
