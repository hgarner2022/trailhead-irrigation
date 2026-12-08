// Not complete, once, for both doors (the office's NotDoneDialog and the field's sheet; Hannah, Dec 1 2026). The visit STAYS on its job, marked Not complete with its reason (`visit.not-done` in the job's history; the stored state is
// unchanged, so no migration). Right after the reason comes ONE next step: "Pick a new day" (the Move dialog's calendar, `Move and text the customer` or `Move without texting`, the date-moved words), or a quiet "Later", which
// leaves it on the Schedule's Unscheduled list FIRST, labelled with the reason. A Season Pass visit not complete goes back to the pass's visit list with the same reason. Pure: no React, no I/O.
import { NOT_DONE_LABEL, NOT_DONE_REASONS, type NotDoneReason } from "./visit-defaults"

/** The words of the flow. The title and the primary are never the same words. "Why" and the reasons are the visit panel's own; the rest are NEW and flagged for Hannah. */
export const NOT_DONE_WORDS = {
  title: "Why",
  /** NEW: one short sentence saying what happens */
  line: "It stays on its job as Not complete, and the reason is kept.",
  primary: "Pick a new day",
  later: "Later",
  cancel: "Cancel",
  moveAndText: "Move and text the customer",
  moveQuiet: "Move without texting",
} as const

export interface NotDoneDraft {
  /** nothing is chosen until a person chooses */
  reason: NotDoneReason | ""
  note: string
}

export const EMPTY_NOT_DONE: NotDoneDraft = { reason: "", note: "" }

/** The reasons as rows, in the visit panel's order. */
export const notDoneRows = () => NOT_DONE_REASONS.map((value) => ({ value, label: NOT_DONE_LABEL[value] }))

/** The primary stays off until a reason is chosen, and "Something else" asks for what happened. */
export const notDoneReady = (d: NotDoneDraft): boolean => d.reason !== "" && (d.reason !== "other" || d.note.trim() !== "")

/** What the Unscheduled list shows beside the visit: "Not complete, Could not get in" (the admin's own `workLabel`). */
export const notDoneTag = (reason: NotDoneReason): string => `Not complete, ${NOT_DONE_LABEL[reason]}`

export type NotDoneChoice = { next: "pick-day" } | { next: "later" }
export type NotDoneEffect =
  | { kind: "mark"; reason: NotDoneReason; note?: string }
  | { kind: "move"; notify: boolean }
  | { kind: "unscheduled-first"; label: string }
  | { kind: "pass-list"; label: string }

/** The effects of the first step: the reason is always written; "Later" also puts the visit first on Unscheduled (a Season Pass visit returns to the pass's visit list instead). */
export function notDoneEffects(d: NotDoneDraft, choice: NotDoneChoice, isPass: boolean): NotDoneEffect[] {
  if (!notDoneReady(d)) return []
  const mark: NotDoneEffect = { kind: "mark", reason: d.reason as NotDoneReason, ...(d.note.trim() ? { note: d.note.trim() } : {}) }
  if (choice.next === "pick-day") return [mark]
  const label = notDoneTag(d.reason as NotDoneReason)
  return [mark, isPass ? { kind: "pass-list", label } : { kind: "unscheduled-first", label }]
}

/** The second step: the day is moved with the text or without it; the customer's text is the existing date-moved words. */
export const moveEffect = (notify: boolean): NotDoneEffect => ({ kind: "move", notify })

/** Unscheduled order: a visit that was not complete comes first, then the rest as they were. */
export function unscheduledOrder<T extends { id: string; notDone?: boolean }>(rows: readonly T[]): T[] {
  return [...rows.filter((r) => r.notDone), ...rows.filter((r) => !r.notDone)]
}
