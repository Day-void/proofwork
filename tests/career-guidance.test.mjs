import test from "node:test";
import assert from "node:assert/strict";
import { buildCareerGuidance } from "../src/features/career-guidance/recommendations.mjs";

test("guidance cites evidence sources and only treats positive approved ratings as demonstrated", () => {
  const result = buildCareerGuidance({
    opportunities: [{ id: "role-1", title: "Junior analyst", occupation: "Analyst", industry: "Finance", requiredSkills: ["Excel", "Reporting", "Risk review"] }],
    skills: [{ name: "excel", occupation: "Analyst", industry: "Finance" }],
    submittedProjectAreas: ["Reporting"],
    assessedCompetencies: [
      { name: "Risk review", rating: "not_yet_demonstrated" },
      { name: "Excel", rating: "strong" },
    ],
  });

  assert.equal(result.paths[0].covered.length, 2);
  assert.deepEqual(result.paths[0].covered[0].sources.map(({ kind }) => kind), ["assessed", "claim"]);
  assert.deepEqual(result.paths[0].covered[1].sources.map(({ kind }) => kind), ["project"]);
  assert.deepEqual(result.paths[0].gaps, ["Risk review"]);
  assert.match(result.paths[0].practiceIdeas[0].project, /Risk review/);
  assert.equal(result.paths[0].relevance, 4);
});

test("guidance retains every opportunity and provides milestones for empty and populated records", () => {
  const result = buildCareerGuidance({
    opportunities: [
      { id: "b", title: "Second", occupation: "Other", industry: "Other", requiredSkills: [] },
      { id: "a", title: "First", occupation: "Other", industry: "Other", requiredSkills: ["Writing"] },
    ],
    skills: [],
    submittedProjectAreas: [],
    assessedCompetencies: [],
  });

  assert.equal(result.paths.length, 2);
  assert.equal(result.paths[0].opportunity.title, "First");
  assert.deepEqual(result.paths[0].gaps, ["Writing"]);
  assert.equal(result.milestones.length, 4);
  assert.equal(result.milestones[0].href, "/dashboard/opportunities");

  const empty = buildCareerGuidance({ opportunities: [], skills: [], submittedProjectAreas: [], assessedCompetencies: [] });
  assert.equal(empty.milestones[0].href, "/dashboard/passport");
});
