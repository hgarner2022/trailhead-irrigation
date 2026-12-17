// The quotes and requests of the Reports sample world (Storybook only). A quote is for an installation or a larger repair; `customer` is the
// index of the sample customer it is for. An approved quote becomes complete work in `report-world.ts` nine days after it was approved, so the
// dollars approved here are dollars of work there. Requests are held as counts by month: how many came in and what each became.

export type QuoteOutcome = "approved" | "declined" | "waiting"

export interface QuoteSpec {
  number: string
  customer: number
  service: "install" | "repair"
  total: number
  sentOn: string
  outcome: QuoteOutcome
  /** the day the customer approved or declined */
  decidedOn?: string
}

const q = (n: number, customer: number, service: QuoteSpec["service"], total: number, sentOn: string, outcome: QuoteOutcome, decidedOn?: string): QuoteSpec => ({ number: `Q-2026-${String(n).padStart(4, "0")}`, customer, service, total, sentOn, outcome, ...(decidedOn ? { decidedOn } : {}) })

export const QUOTE_SPECS: readonly QuoteSpec[] = [
  q(1, 40, "repair", 435, "2026-04-20", "approved", "2026-04-22"),
  q(2, 42, "install", 5200, "2026-04-27", "declined", "2026-05-06"),
  q(3, 43, "repair", 580, "2026-05-06", "approved", "2026-05-07"),
  q(4, 45, "repair", 1240, "2026-05-12", "approved", "2026-05-18"),
  q(5, 44, "install", 4800, "2026-05-19", "approved", "2026-06-01"),
  q(6, 46, "repair", 725, "2026-05-26", "declined", "2026-06-02"),
  q(7, 47, "repair", 890, "2026-06-03", "approved", "2026-06-05"),
  q(8, 48, "repair", 435, "2026-06-10", "approved", "2026-06-10"),
  q(9, 49, "install", 6100, "2026-06-17", "declined", "2026-07-01"),
  q(10, 50, "repair", 1160, "2026-06-24", "approved", "2026-06-29"),
  q(11, 51, "repair", 870, "2026-07-08", "approved", "2026-07-20"),
  q(12, 53, "repair", 580, "2026-07-15", "approved", "2026-07-16"),
  q(13, 57, "install", 5650, "2026-07-22", "approved", "2026-08-05"),
  q(14, 54, "repair", 870, "2026-08-05", "declined", "2026-08-12"),
  q(15, 55, "repair", 1450, "2026-08-19", "approved", "2026-08-24"),
  q(16, 56, "repair", 435, "2026-09-09", "approved", "2026-09-10"),
  q(17, 58, "install", 4350, "2026-09-23", "declined", "2026-10-07"),
  q(18, 59, "repair", 725, "2026-09-30", "approved", "2026-10-02"),
  q(19, 38, "repair", 1015, "2026-10-14", "approved", "2026-10-21"),
  q(20, 39, "install", 5400, "2026-10-21", "declined", "2026-11-03"),
  q(21, 37, "repair", 580, "2026-10-28", "approved", "2026-10-30"),
  q(22, 35, "install", 4950, "2026-11-04", "waiting"),
  q(23, 34, "repair", 435, "2026-11-09", "waiting"),
]

export type RequestOutcome = "quote" | "job" | "archived" | "new"
export interface RequestSpec { id: string; receivedOn: string; outcome: RequestOutcome }

/** month, then how many became a quote, became a job, were archived and are still new */
const REQUEST_MONTHS: readonly [string, number, number, number, number][] = [
  ["2026-04", 1, 3, 1, 0],
  ["2026-05", 2, 4, 1, 0],
  ["2026-06", 3, 1, 1, 0],
  ["2026-07", 2, 1, 1, 0],
  ["2026-08", 2, 2, 0, 0],
  ["2026-09", 2, 2, 1, 0],
  ["2026-10", 2, 3, 1, 0],
  ["2026-11", 1, 1, 0, 2],
]

const OUTCOMES: readonly RequestOutcome[] = ["quote", "job", "archived", "new"]
export const REQUEST_SPECS: readonly RequestSpec[] = REQUEST_MONTHS.flatMap(([month, ...counts]) => {
  const outcomes = counts.flatMap((n, i) => Array.from({ length: n }, () => OUTCOMES[i]!))
  // spread over the month's first weeks; November's stop before the 12th
  const step = month === "2026-11" ? 2 : 3
  return outcomes.map((outcome, i): RequestSpec => ({ id: `rq-${month}-${i}`, receivedOn: `${month}-${String(2 + i * step).padStart(2, "0")}`, outcome }))
})
