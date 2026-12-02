import assert from "node:assert/strict";
import test from "node:test";
import { rankOpportunityMatches } from "../src/features/opportunities/matching.ts";

test("opportunity matching explains skill, project, industry, and occupation overlap", () => {
  const opportunities = [
    { id: "health", industry: "Healthcare", occupation: "Care assistant", requiredSkills: ["Communication", "Record keeping"] },
    { id: "design", industry: "Design", occupation: "Visual designer", requiredSkills: ["Illustration"] },
  ];
  const matches = rankOpportunityMatches(opportunities, {
    skills: [{ name: "Communication", industry: " healthcare ", occupation: "Care Assistant" }],
    submittedProjectAreas: ["Record-Keeping"],
  });

  assert.deepEqual(matches.map(({ opportunity }) => opportunity.id), ["health", "design"]);
  assert.deepEqual(matches[0].cues, [
    "Matches skills you listed: Communication",
    "Connects to submitted project work: Record keeping",
    "Matches an industry you added: Healthcare",
    "Matches an occupation you added: Care assistant",
  ]);
  assert.equal(matches[0].relevance, 4);
  assert.equal(matches[1].relevance, 0);
  assert.deepEqual(matches[1].cues, []);
});

test("matching is exact after normalization and always retains unmatched listings", () => {
  const opportunities = [
    { id: "match", industry: "Retail", occupation: "Sales assistant", requiredSkills: ["Customer service"] },
    { id: "unmatched", industry: "Finance", occupation: "Accountant", requiredSkills: ["Reconciliation"] },
  ];
  const matches = rankOpportunityMatches(opportunities, {
    skills: [{ name: " customer-SERVICE ", industry: null, occupation: null }],
    submittedProjectAreas: [],
  });

  assert.deepEqual(matches.map(({ opportunity }) => opportunity.id), ["match", "unmatched"]);
  assert.equal(matches[0].cues.length, 1);
  assert.deepEqual(matches[1].cues, []);
});
