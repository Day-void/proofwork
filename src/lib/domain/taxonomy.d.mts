export const TAXONOMY_TERM_KINDS: readonly ["industry", "occupation", "skill_category", "skill"];
export const TAXONOMY_PARENT_KIND: Readonly<Record<(typeof TAXONOMY_TERM_KINDS)[number], string | null>>;
export function normalizeTaxonomyLabel(value: unknown): string;
export function taxonomySlug(value: unknown): string;
export function isValidTaxonomyParent(kind: string, parentKind: string | null): boolean;
