import type { PillStatus } from "@/components/blocks/StatusPill"

// The Jobs grid's words and row shape (docs/DESIGN.md "Job status"): no React and no "use client", so the live Jobs page, a server
// component, reads the filter entries from here. `JobsGridDesign.tsx` draws the grid and re-exports all of this.

export type BillingState = "owed" | "bill-sent" | "overdue" | "paid" | "refunded" | "failed"
export const BILLING_WORDS: Record<BillingState, string> = { owed: "Unpaid", "bill-sent": "Invoice sent", overdue: "Past due", paid: "Paid", refunded: "Refunded", failed: "Failed" }
/** The Billing filter the prototype lists; the live list lists the states its payment rows can be in (no Refunded, which no job reads yet; Failed, which one can). */
export const PROTOTYPE_BILLING: BillingState[] = ["owed", "bill-sent", "overdue", "paid", "refunded"]

// The Jobs list holds only real work (Hannah, Nov 22 2026: a quote is its own record and a job is made when it is approved), so every job has a price (work that waits on a price is a Draft on Quotes) and Needs a quote and Quote sent are not job statuses: they are the quote's Draft and Sent, on the Quotes list
export type GridStatus = "today" | "active" | "unscheduled" | "scheduled" | "late" | "done" | "cancelled"
/** The two stages of a job whose work waits on a price: the live list can still hold one (the prototype's list never does). */
export type QuoteStage = "needs-a-quote" | "quoted"
export type GridStage = GridStatus | QuoteStage
export const GRID_WORDS: Record<GridStage, string> = { today: "Today", active: "Active", unscheduled: "Unscheduled", scheduled: "Scheduled", late: "Late", done: "Complete", cancelled: "Canceled", "needs-a-quote": "Needs a quote", quoted: "Quote sent" }
export const GRID_TONE: Record<GridStage, PillStatus> = { today: "today", active: "job-active", unscheduled: "needs-a-day", scheduled: "scheduled", late: "overdue", done: "done", cancelled: "cancelled", "needs-a-quote": "needs-a-day", quoted: "pending" }
/** The Status filter, in the order the design gives (docs/DESIGN.md "Job status"). */
export const GRID_ORDER: GridStatus[] = ["today", "active", "unscheduled", "scheduled", "late", "done", "cancelled"]
export const WHO_OPTIONS = ["Ryan Garner", "Aaron Lee", "No one yet"].map((w) => ({ value: w, label: w }))

export interface GridJob {
  id: string
  name: string
  /** the service the Job filter lists */
  service: string
  title: string
  property: string
  /** where the job stands today: Today (a visit is today) comes first */
  stage: GridStage
  /** the person on the job's next visit: Ryan Garner, Aaron Lee or No one yet */
  who: string
  /** the Season Pass season, empty for a one-off */
  season: string
  visits: string
  total: number
  billingState: BillingState | null
  billing: string
  next: string
  /** what the search box matches, when it is more than the job, the customer and the street (the live list adds the phone and the pass number) */
  search?: string
  /** what the Next column sorts by (a day), when the words do not sort by themselves */
  nextSort?: string
}



/** The Status filter's and the Billing filter's entries, in the design's order. */
export const GRID_STATUS_OPTIONS = GRID_ORDER.map((value) => ({ value, label: GRID_WORDS[value] }))
export const GRID_BILLING_OPTIONS = PROTOTYPE_BILLING.map((value) => ({ value, label: BILLING_WORDS[value] }))
export const SERVICE_OPTIONS = ["Season Pass", "Spring turn-on", "Fall blowout", "Sprinkler repair", "Larger sprinkler repair", "New sprinkler system installation", "Core aeration", "Christmas lights"].map((s) => ({ value: s, label: s }))
