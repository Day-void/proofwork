/** @typedef {{ id: string, title: string, occupation: string, industry: string, workMode: string, requiredSkills: string[], employerName?: string }} GuidanceOpportunity */
/** @typedef {{ name: string, industry: string | null, occupation: string | null }} GuidanceSkill */
/** @typedef {{ name: string, rating: "not_yet_demonstrated" | "developing" | "meets_expectations" | "strong" | "insufficient_evidence" }} GuidanceCompetency */

function normalize(value) {
  return value.normalize("NFKC").trim().toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

/**
 * Builds transparent development ideas from a learner's existing records and
 * published opportunity requirements. This is guidance, not an employability
 * score, eligibility decision, or AI-generated assessment.
 * @param {{ opportunities: GuidanceOpportunity[], skills: GuidanceSkill[], submittedProjectAreas: string[], assessedCompetencies: GuidanceCompetency[] }} input
 * @returns {{ paths: Array<{ opportunity: GuidanceOpportunity, covered: Array<{ name: string, sources: Array<{ kind: "assessed" | "project" | "claim", label: string, rating?: string }> }>, gaps: string[], relevance: number, cues: string[], practiceIdeas: Array<{ skill: string, project: string, learning: string }> }>, milestones: Array<{ title: string, detail: string, href: string }> }}
 */
export function buildCareerGuidance({ opportunities, skills, submittedProjectAreas, assessedCompetencies }) {
  const claims = new Map(skills.map((skill) => [normalize(skill.name), skill.name]));
  const projects = new Map(submittedProjectAreas.map((area) => [normalize(area), area]));
  const assessed = new Map(
    assessedCompetencies
      .filter(({ rating }) => rating === "meets_expectations" || rating === "strong")
      .map(({ name, rating }) => [normalize(name), { name, rating }]),
  );

  const paths = opportunities.map((opportunity) => {
    const required = [...new Set(opportunity.requiredSkills.map((name) => name.trim()).filter(Boolean))];
    const covered = required.flatMap((name) => {
      const key = normalize(name);
      const sources = [];
      if (assessed.has(key)) {
        const { rating } = assessed.get(key);
        sources.push({ kind: "assessed", label: rating === "strong" ? "Rated strong in an approved assessment" : "Met expectations in an approved assessment", rating });
      }
      if (projects.has(key)) sources.push({ kind: "project", label: `Included in submitted work: ${projects.get(key)}` });
      if (claims.has(key)) sources.push({ kind: "claim", label: `Self-declared: ${claims.get(key)}` });
      return sources.length ? [{ name, sources }] : [];
    });
    const gaps = required.filter((name) => {
      const key = normalize(name);
      return !assessed.has(key) && !projects.has(key) && !claims.has(key);
    });
    const occupationMatch = skills.some((skill) => normalize(skill.occupation ?? "") === normalize(opportunity.occupation));
    const industryMatch = skills.some((skill) => normalize(skill.industry ?? "") === normalize(opportunity.industry));
    const relevance = covered.length + Number(occupationMatch) + Number(industryMatch);

    return {
      opportunity,
      covered,
      gaps,
      relevance,
      cues: [
        occupationMatch ? `Matches the occupation you listed: ${opportunity.occupation}` : null,
        industryMatch ? `Matches the industry you listed: ${opportunity.industry}` : null,
        covered.length ? `${covered.length} listed skill${covered.length === 1 ? "" : "s"} appear in your current records` : null,
      ].filter(Boolean),
      practiceIdeas: gaps.map((skill) => ({
        skill,
        project: `Create a small project that uses ${skill}, then submit it with a short note about your decisions.`,
        learning: `Practise ${skill} by following a beginner-friendly lesson or guide, then apply it in your project.`,
      })),
    };
  }).sort((a, b) => b.relevance - a.relevance || a.opportunity.title.localeCompare(b.opportunity.title));

  return {
    paths,
    milestones: [
      opportunities.length
        ? { title: "Choose a direction", detail: "Pick an open role or project opportunity that interests you.", href: "/dashboard/opportunities" }
        : { title: "Set an initial direction", detail: "Add a skill you want to practise, then look for project opportunities that fit.", href: "/dashboard/passport" },
      { title: "Build evidence", detail: "Practise one skill named in the listing and record the work as a project.", href: "/dashboard/projects/new" },
      { title: "Get a human review", detail: "Use an available role assessment to get feedback on demonstrated competencies.", href: "/dashboard/assessment" },
      { title: "Review your next step", detail: "Update your Passport and decide whether you want to apply.", href: "/dashboard/passport" },
    ],
  };
}
