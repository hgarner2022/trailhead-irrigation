/**
 * The live Jobs list is the prototype's grid (`design/JobsGridDesign.tsx`) over real rows: this is the one translator from the app's
 * `JobRow` (`jobs-model.ts`, read from `AdminData`) to the prototype's `GridJob`, and the filter entries the live data can fill.
 * Pure, no React. The words are the prototype's (Status, Billing) and `src/lib/money/words.ts`'s (the Billing cell); nothing is typed here.
 */
import { BILLING_WORDS, GRID_BILLING_OPTIONS, GRID_ORDER, GRID_WORDS, type BillingState, type GridJob, type GridStage } from "./design/job-grid-words"
import { NO_ONE, type JobMoneyState, type JobRow } from "./jobs-model"

/** The Billing filter's value of a money state: the same word, none while nothing is billed. */
const BILLING_OF: Record<JobMoneyState, BillingState | null> = { "not-yet": null, owed: "owed", "bill-sent": "bill-sent", overdue: "overdue", paid: "paid", failed: "failed" }

/** One row of the prototype's grid from one job. The id is the job's, so a row opens `/admin/jobs/<id>`. */
export function gridJobOf(r: JobRow): GridJob {
  return {
    id: r.id,
    name: r.name,
    service: r.service,
    title: r.title,
    property: r.property,
    stage: r.work as GridStage,
    who: r.who,
    season: String(r.season),
    visits: r.visitsText,
    total: r.total,
    billingState: BILLING_OF[r.money],
    billing: r.billing,
    next: r.nextText,
    // the phone and the pass number are searchable too, the way the old list's first column was
    search: [r.title, r.search].join(" "),
    nextSort: r.nextDay ?? (r.nextText === "Unscheduled" ? "9999" : ""),
  }
}

/**
 * The Status filter: the prototype's list in its order (Today, Active, Unscheduled, Scheduled, Late, Complete, Canceled), with a quote's two
 * stages added only when a job is in one. A job is Active while On my way has been pressed for its visit of today (`visit.started_at`).
 */
export function statusOptionsOf(rows: readonly Pick<GridJob, "stage">[]): { value: string; label: string }[] {
  const quote = (["needs-a-quote", "quoted"] as const).filter((s) => rows.some((r) => r.stage === s))
  return [...GRID_ORDER, ...quote].map((value) => ({ value, label: GRID_WORDS[value] }))
}

/** The Who filter: each person who has a job, then No one yet when a job has nobody. */
export function whoOptionsOf(rows: readonly Pick<GridJob, "who">[]): { value: string; label: string }[] {
  const names = [...new Set(rows.map((r) => r.who))].filter((w) => w !== NO_ONE).sort((a, b) => a.localeCompare(b))
  if (rows.some((r) => r.who === NO_ONE)) names.push(NO_ONE)
  return names.map((value) => ({ value, label: value }))
}

/** The Billing filter: the prototype's words for the states a job's payment rows can be in, Failed included, Refunded left out (no job reads it). */
export const BILLING_OPTIONS = [...GRID_BILLING_OPTIONS.filter((o) => o.value !== "refunded"), { value: "failed", label: BILLING_WORDS.failed }]

/** The Billing values the "invoices out" chip applies. */
export const INVOICES_OUT: BillingState[] = ["bill-sent", "overdue"]
