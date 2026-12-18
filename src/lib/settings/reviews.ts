import { DEFAULT_REVIEW_COUNT } from "./defaults"

// The Google review count (Dec 18 2026, the owner: anything that can change is backend data): the number the review schema states as `aggregateRating.reviewCount` (src/lib/seo.ts).
// The saved `settings.reviewCount` (a key in the organization's settings JSON, no migration) over the seed (`DEFAULT_REVIEW_COUNT`); a row that never saved it, or a value that is not
// a whole number from 0 up, reads the seed. Pure, no I/O: the server loader is `loadReviewCount` (src/lib/settings/server/service-area.ts). On no Settings screen yet.

export { DEFAULT_REVIEW_COUNT }

/** Why a review count cannot be saved; null when it can. */
export const reviewCountProblem = (value: unknown): string | null => (typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 100_000 ? null : "That value is not valid")

/** The saved review count over the seed. */
export function reviewCountOf(settings?: { reviewCount?: unknown } | null): number {
  const saved = settings?.reviewCount
  return reviewCountProblem(saved) ? DEFAULT_REVIEW_COUNT : (saved as number)
}
