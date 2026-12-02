import assert from "node:assert/strict";
import test from "node:test";
import { learnerSkillSchema, normalizeSkillName } from "../src/features/passport/skills.ts";

test("learner skill claims accept varied industries and clearly bounded proficiency", () => {
  const parsed = learnerSkillSchema.parse({ name: "  Customer service  ", industry: "Healthcare", occupation: "Care assistant", proficiency: "capable" });
  assert.equal(normalizeSkillName(parsed.name), "Customer service");
  assert.equal(parsed.proficiency, "capable");
});

test("learner skill claims reject empty names, oversized labels, and invalid proficiency", () => {
  assert.throws(() => learnerSkillSchema.parse({ name: " ", industry: "", occupation: "", proficiency: "learning" }));
  assert.throws(() => learnerSkillSchema.parse({ name: "A".repeat(81), industry: "", occupation: "", proficiency: "learning" }));
  assert.throws(() => learnerSkillSchema.parse({ name: "Welding", industry: "", occupation: "", proficiency: "verified" }));
});
