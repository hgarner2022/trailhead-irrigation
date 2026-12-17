import type { AdminData } from "./types"

// Where the admin's links go. Every record opens on a page that is in the left column, with the record found there:
// a visit on the Schedule (its List view lists them all), a customer on Customers, a job's visits on the List filtered to that job, a day on Schedule.
// A job opens on its own page under Jobs (`/admin/jobs/<id>`): /admin/passes redirects there.

/** One job, on its own page (`/admin/jobs/<id>`); an old `?job=<id>` address anywhere in the admin lands here too. */
export const jobUrl = (jobId: string): string => `/admin/jobs/${encodeURIComponent(jobId)}`

/** One job's page with one of its visits open in place (the visit panel over it). */
export const jobVisitUrl = (jobId: string, visitId: string): string => `${jobUrl(jobId)}?visit=${encodeURIComponent(visitId)}`

/** One customer, on their own page (`/admin/customers/<id>`). An older `?customer=` address redirects here. */
export const customerUrl = (customerId: string): string => `/admin/customers/${encodeURIComponent(customerId)}`

/** The visits of one job, on the Schedule's List view with the job filter applied. */
export const visitsOfJob = (jobId: string): string => `/admin/schedule?view=list&forJob=${encodeURIComponent(jobId)}`

/** One visit, open in its panel on the Schedule (the week it is in). */
export const visitUrl = (visitId: string): string => `/admin/schedule?visit=${encodeURIComponent(visitId)}`

/** The job a pass is: the pass id is the job's id, and an old pass id (from a link or alert made before the move) is the job's `legacyPassId`. */
export function jobIdOfPass(data: Pick<AdminData, "jobs" | "visits">, passId: string): string | undefined {
  return data.jobs?.find((j) => j.passId === passId || j.legacyPassId === passId)?.id ?? data.visits.find((v) => v.passId === passId && v.jobId)?.jobId
}

/** The routes a link inside the admin may go to: the left column, and nowhere else (an invoice's own page, `/admin/invoices/<id>`, is under Invoices, and a report's, `/admin/reports/revenue`, under Reports). */
export const ADMIN_ROUTES = ["/admin", "/admin/schedule", "/admin/jobs", "/admin/customers", "/admin/invoices", "/admin/reports", "/admin/settings"] as const
