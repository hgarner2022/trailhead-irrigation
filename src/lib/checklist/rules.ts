/**
 * The checklist rules, pure (docs/DATA_MODEL.md `service.checklist_template` and `checklist_item`). One place for the template's limits and
 * the item's note limit, read by the API (`services.update`, `checklist.update`) and by Settings' own reducer, so the two never disagree.
 */
export const MAX_ITEMS = 30
export const MAX_LABEL = 80
export const MAX_NOTE = 500

/** Trim every label, drop blanks and duplicates, keep the order. Whether the result is within the limits is `templateProblem`. */
export function cleanTemplate(raw: readonly string[]): string[] {
  const out: string[] = []
  for (const r of raw) {
    const label = r.trim()
    if (label && !out.includes(label)) out.push(label)
  }
  return out
}

/** Why a cleaned template is refused, or null. */
export function templateProblem(items: readonly string[]): string | null {
  if (items.length > MAX_ITEMS) return `A checklist has at most ${MAX_ITEMS} items`
  if (items.some((l) => l.length > MAX_LABEL)) return `An item is at most ${MAX_LABEL} characters`
  return null
}

/** What a saved template is as a log line's value: the items in order, or None. */
export const templateWords = (items: readonly string[]) => (items.length ? items.join(" · ") : "None")
