import test from "node:test";
import assert from "node:assert/strict";
import { isValidTaxonomyParent, normalizeTaxonomyLabel, taxonomySlug } from "../src/lib/domain/taxonomy.mjs";

test("taxonomy labels normalize surrounding and repeated whitespace", () => {
  assert.equal(normalizeTaxonomyLabel("  Frontend   Developer "), "Frontend Developer");
  assert.equal(normalizeTaxonomyLabel(null), "");
});

test("taxonomy slugs are stable, readable, and ASCII", () => {
  assert.equal(taxonomySlug("  Café & Data  "), "cafe-data");
  assert.equal(taxonomySlug("---"), "");
});

test("taxonomy hierarchy only permits the documented parent kind", () => {
  assert.equal(isValidTaxonomyParent("industry", null), true);
  assert.equal(isValidTaxonomyParent("occupation", "industry"), true);
  assert.equal(isValidTaxonomyParent("skill", "skill_category"), true);
  assert.equal(isValidTaxonomyParent("skill", "occupation"), false);
  assert.equal(isValidTaxonomyParent("unknown", null), false);
});
