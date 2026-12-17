import { dayOf } from "@/lib/admin/calendar"
import { TIME_ZONE } from "@/lib/admin/format"
import type { Pass, Visit } from "@/lib/admin/types"
import { customerStatusOf, type CustomerStatus, type CustomerStatusFacts, type StatusJob } from "@/lib/customers/status"
import type { JobRow } from "./jobs-model"
import { dayOfVisit } from "./visit-panel-model"

// The ONE place a live customer's status and next visit are read: the customer page and the Customers list both call it, so a row and the
// page it opens can never disagree. Pure; the status itself is `customerStatusOf` (src/lib/customers/status.ts), nobody types it.

export interface CustomerFactsInput {
  /** the customer's own job rows (`jobRows`, narrowed to them) */
  rows: JobRow[]
  /** the customer's own visits */
  visits: Visit[]
  /** the pass the customer is shown with: the active one, else the newest */
  pass?: Pass
  today: string
  /** when the office archived the customer, ISO; the one status nobody derives */
  archivedAt?: string
}

export interface CustomerFacts {
  status: CustomerStatus
  statusFacts: CustomerStatusFacts
  /** the soonest visit with a day, today or later, not done, not canceled, not skipped */
  nextVisit?: { v: Visit; d: string }
}

export function customerFactsOf({ rows, visits, pass, today, archivedAt }: CustomerFactsInput): CustomerFacts {
  const day = dayOf(today, TIME_ZONE)
  const nextVisit = visits
    .filter((v) => v.status !== "completed" && v.status !== "cancelled" && !v.skipped)
    .map((v) => ({ v, d: dayOfVisit(v) }))
    .filter((x): x is { v: Visit; d: string } => Boolean(x.d) && x.d! >= day)
    .sort((a, b) => a.d.localeCompare(b.d))[0]
  const statusJobs: StatusJob[] = rows.map((r) => {
    const doneDays = visits.filter((v) => v.jobId === r.id && v.status === "completed").map((v) => dayOfVisit(v) ?? "").sort()
    return { stage: r.stage === "quoted" ? "quote-sent" : r.stage === "cancelled" ? "canceled" : r.stage, on: doneDays[doneDays.length - 1] ?? r.soldOn ?? null }
  })
  const statusFacts: CustomerStatusFacts = {
    ...(archivedAt ? { archivedAt: dayOf(archivedAt, TIME_ZONE) } : {}),
    jobs: statusJobs,
    visitAhead: visits.some((v) => (v.status === "scheduled" || v.status === "unscheduled") && !v.skipped),
    passInForce: pass?.status === "active",
  }
  return { status: customerStatusOf(statusFacts, day), statusFacts, ...(nextVisit ? { nextVisit } : {}) }
}
