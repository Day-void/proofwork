export const TAXONOMY_TERM_KINDS = ["industry", "occupation", "skill_category", "skill"];

export const TAXONOMY_PARENT_KIND = Object.freeze({
  industry: null,
  occupation: "industry",
  skill_category: null,
  skill: "skill_category",
});

export function normalizeTaxonomyLabel(value) {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
}

export function taxonomySlug(value) {
  return normalizeTaxonomyLabel(value)
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function isValidTaxonomyParent(kind, parentKind) {
  if (!TAXONOMY_TERM_KINDS.includes(kind)) return false;
  return TAXONOMY_PARENT_KIND[kind] === parentKind;
}
