export type OpportunityMatchEvidence = {
  skills: Array<{ name: string; industry: string | null; occupation: string | null }>;
  submittedProjectAreas: string[];
};

export type MatchableOpportunity = {
  industry: string;
  occupation: string;
  requiredSkills: string[];
};

export type OpportunityMatch<T extends MatchableOpportunity> = {
  opportunity: T;
  cues: string[];
  relevance: number;
};

function normalize(value: string) {
  return value.normalize("NFKC").trim().toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

/**
 * Produces explainable relevance cues from learner-controlled skill claims and
 * submitted project areas. This is a discovery aid, never an employability or
 * eligibility score. Unmatched opportunities remain visible with relevance 0.
 */
export function rankOpportunityMatches<T extends MatchableOpportunity>(
  opportunities: T[],
  evidence: OpportunityMatchEvidence,
): OpportunityMatch<T>[] {
  const claimedSkills = new Map<string, string[]>();
  for (const skill of evidence.skills) {
    const key = normalize(skill.name);
    if (!key) continue;
    const labels = claimedSkills.get(key) ?? [];
    labels.push(skill.name);
    claimedSkills.set(key, labels);
  }

  const submittedAreas = new Map<string, string[]>();
  for (const area of evidence.submittedProjectAreas) {
    const key = normalize(area);
    if (!key) continue;
    const labels = submittedAreas.get(key) ?? [];
    labels.push(area);
    submittedAreas.set(key, labels);
  }

  return opportunities.map((opportunity) => {
    const cues: string[] = [];
    const claimedMatches = opportunity.requiredSkills.filter((skill) => claimedSkills.has(normalize(skill)));
    const projectMatches = opportunity.requiredSkills.filter((skill) => submittedAreas.has(normalize(skill)));
    if (claimedMatches.length) cues.push(`Matches skills you listed: ${[...new Set(claimedMatches)].join(", ")}`);
    if (projectMatches.length) cues.push(`Connects to submitted project work: ${[...new Set(projectMatches)].join(", ")}`);

    const industryMatch = evidence.skills.some((skill) => normalize(skill.industry ?? "") === normalize(opportunity.industry));
    if (industryMatch) cues.push(`Matches an industry you added: ${opportunity.industry}`);

    const occupationMatch = evidence.skills.some((skill) => normalize(skill.occupation ?? "") === normalize(opportunity.occupation));
    if (occupationMatch) cues.push(`Matches an occupation you added: ${opportunity.occupation}`);

    return { opportunity, cues, relevance: cues.length };
  }).sort((left, right) => right.relevance - left.relevance);
}
