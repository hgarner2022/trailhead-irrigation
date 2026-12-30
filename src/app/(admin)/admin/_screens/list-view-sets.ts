import type { ListView } from "@/components/blocks/ListViews"

// The views of every list, in one place so they can be read side by side (docs/plans/2026-12-29-list-views-research.md). The first view is what opens;
// finished, canceled and archived rows are one press away. A view with no `sort` keeps the order the list already has.

const all = () => true

/** Jobs: late first, then today, then the soonest, then Unscheduled, then a job with nothing ahead. */
const nextKey = (r: { nextSort?: string }) => r.nextSort || "99999"
const soonestJob = (a: { nextSort?: string }, b: { nextSort?: string }) => nextKey(a).localeCompare(nextKey(b))
const openJob = (r: { stage: string }) => r.stage !== "done" && r.stage !== "cancelled"
const unpaidJob = (r: { billingState: string | null }) => ["owed", "bill-sent", "overdue", "failed"].includes(r.billingState ?? "")

export const JOB_VIEWS: ListView<{ stage: string; billingState: string | null; nextSort?: string }>[] = [
  { id: "open", label: "Open", test: openJob, sort: soonestJob },
  { id: "unpaid", label: "Unpaid", test: unpaidJob },
  { id: "complete", label: "Complete", test: (r) => r.stage === "done" },
  { id: "canceled", label: "Canceled", test: (r) => r.stage === "cancelled" },
  { id: "all", label: "All", test: all },
]
export const JOB_COLUMN_ORDER = ["name", "customer", "stage", "next", "billing", "total", "visits"]

type ScheduleRow = { work: string; dayPassed: boolean; day?: string }
const soonest = (a: ScheduleRow, b: ScheduleRow) => (a.day ?? "9999").localeCompare(b.day ?? "9999")

export const SCHEDULE_VIEWS: ListView<ScheduleRow>[] = [
  { id: "upcoming", label: "Upcoming", test: (r) => r.work === "scheduled" && !r.dayPassed, sort: soonest },
  { id: "late", label: "Late", test: (r) => r.work === "scheduled" && r.dayPassed, sort: soonest },
  { id: "unscheduled", label: "Unscheduled", test: (r) => r.work === "needs-a-day" || r.work === "not-done" },
  { id: "complete", label: "Complete", test: (r) => r.work === "done", sort: (a, b) => soonest(b, a) },
  { id: "all", label: "All", test: all, sort: soonest },
]
export const SCHEDULE_COLUMN_ORDER = ["name", "day", "time", "kind", "town", "personId", "work", "money"]

export const INVOICE_VIEWS: ListView<{ status: string }>[] = [
  { id: "unpaid", label: "Unpaid", test: (r) => r.status === "sent" || r.status === "past-due" },
  { id: "past-due", label: "Past due", test: (r) => r.status === "past-due" },
  { id: "paid", label: "Paid", test: (r) => r.status === "paid" },
  { id: "all", label: "All", test: all },
]

const quoteIn = (...states: string[]) => (r: { state: string }) => states.includes(r.state)
export const QUOTE_VIEWS: ListView<{ state: string }>[] = [
  { id: "open", label: "Open", test: quoteIn("draft", "sent") },
  { id: "draft", label: "Draft", test: quoteIn("draft") },
  { id: "sent", label: "Sent", test: quoteIn("sent") },
  { id: "approved", label: "Approved", test: quoteIn("approved") },
  { id: "declined", label: "Declined", test: quoteIn("declined") },
  { id: "archived", label: "Archived", test: quoteIn("archived", "replaced") },
  { id: "all", label: "All", test: all },
]
export const QUOTE_COLUMN_ORDER = ["number", "customer", "service", "amount", "status", "sent", "deposit", "datesText", "next"]

export const REQUEST_VIEWS: ListView<{ state: string }>[] = [
  { id: "open", label: "Open", test: (r) => r.state !== "archived" },
  { id: "new", label: "New", test: (r) => r.state === "new" },
  { id: "archived", label: "Archived", test: (r) => r.state === "archived" },
]
export const REQUEST_COLUMN_ORDER = ["name", "service", "town", "came", "state", "match"]

type CustomerView = { status: string; name: string }
const byName = (a: CustomerView, b: CustomerView) => a.name.localeCompare(b.name)
const customersIn = (id: string, label: string, ...statuses: string[]): ListView<CustomerView> => ({ id, label, test: (r) => statuses.includes(r.status), sort: byName })
export const CUSTOMER_VIEWS: ListView<CustomerView>[] = [
  customersIn("current", "Current", "active", "new", "past"),
  customersIn("active", "Active", "active"),
  customersIn("new", "New", "new"),
  customersIn("past", "Past customer", "past"),
  customersIn("archived", "Archived", "archived"),
]
