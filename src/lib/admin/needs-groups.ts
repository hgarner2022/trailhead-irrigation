// Home's Needs action as a short list (docs/plans/2027-01-01-home-needs-action-research.md; Hannah, Jan 1 2027: "Sure. Sounds good."): one line per kind of work with its count, the most
// urgent first, and the news (a new pass, a customer's own booking, move or cancel, a quote's answer) apart as Updates. Pure: the rows are the ones Home already has, only sorted into places.
import type { Attention } from "./types"

type Kind = Attention["kind"]

/** The kinds of work, most urgent first, each with the words of its line. A kind that is not here and not an update is a row of its own under the lines (one cause, one row: texts paused, a task to retry). */
export const NEED_GROUPS: readonly { id: string; label: string; kinds: readonly Kind[] }[] = [
  { id: "texts", label: "Customer texts", kinds: ["text-reply"] },
  { id: "late", label: "Late jobs", kinds: ["not-closed"] },
  { id: "card-failed", label: "Card failed", kinds: ["charge-failed"] },
  { id: "past-due", label: "Invoice past due", kinds: ["overdue"] },
  { id: "not-charged", label: "Card not charged", kinds: ["charge-not-pressed"] },
  { id: "unpaid", label: "Complete, unpaid", kinds: ["owed"] },
  { id: "no-card", label: "No card", kinds: ["no-card"] },
  { id: "waiting", label: "Waiting on customer", kinds: ["waiting"] },
  { id: "requests", label: "Quote requests", kinds: ["quote-request"] },
  { id: "time-off", label: "Time off requests", kinds: ["time-off-request"] },
  { id: "unscheduled", label: "Unscheduled jobs", kinds: ["unplaced"] },
  { id: "not-paid", label: "Pass not paid", kinds: ["pending-pass"] },
  { id: "expiring", label: "Card expiring", kinds: ["card-expiring"] },
  { id: "text-problems", label: "Text problems", kinds: ["text-undelivered"] },
  { id: "deposits", label: "Deposits", kinds: ["quote-deposit"] },
]

/** News: it tells the office something happened and asks for nothing. */
export const UPDATE_KINDS: ReadonlySet<Kind> = new Set<Kind>(["new-pass", "customer-changed", "quote-decided", "pass-cancelled"])

/** The only work rows with a Dismiss: nothing a person does elsewhere takes them away. */
export const DISMISS_KINDS: ReadonlySet<Kind> = new Set<Kind>(["text-undelivered", "quote-deposit"])

/** How long an update stays on Home. */
export const UPDATE_DAYS = 14

export interface NeedGroup {
  id: string
  label: string
  /** the kind whose icon the line shows */
  kind: Kind
  /** the longest waiting first */
  rows: Attention[]
  /** whole dollars, when every row of the group says what it is about */
  total: number | null
}

export interface NeedsView {
  groups: NeedGroup[]
  /** rows that are one cause each, under the lines */
  single: Attention[]
  /** the last `UPDATE_DAYS` days of news, newest first */
  updates: Attention[]
  /** how many updates are newer than the last look */
  fresh: number
}

const DAY = 24 * 60 * 60 * 1000

export function needsView(items: readonly Attention[], now: string, seenAt?: string): NeedsView {
  const grouped = new Set(NEED_GROUPS.flatMap((g) => g.kinds))
  const groups = NEED_GROUPS.map((g): NeedGroup => {
    const rows = items.filter((r) => g.kinds.includes(r.kind)).sort((a, b) => a.since.localeCompare(b.since))
    const total = rows.length > 0 && rows.every((r) => typeof r.amount === "number") ? rows.reduce((sum, r) => sum + (r.amount ?? 0), 0) : null
    return { id: g.id, label: g.label, kind: g.kinds[0]!, rows, total }
  }).filter((g) => g.rows.length > 0)
  const from = Date.parse(now) - UPDATE_DAYS * DAY
  const updates = items.filter((r) => UPDATE_KINDS.has(r.kind) && Date.parse(r.since) >= from).sort((a, b) => b.since.localeCompare(a.since))
  return {
    groups,
    single: items.filter((r) => !grouped.has(r.kind) && !UPDATE_KINDS.has(r.kind)),
    updates,
    fresh: seenAt === undefined ? updates.length : updates.filter((r) => r.since > seenAt).length,
  }
}
