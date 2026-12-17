// The ONE reader of the Season Pass report (`reports.seasonPass`). Pure: the pass jobs of this season and last, with their visits, lines and
// payment rows, come in. It defines nothing of its own:
//   - a pass is a job with a season; its status is `passStatus` (`src/lib/pass/facts.ts`), and a pass not sold yet (an unfinished checkout) is
//     not a pass here, as it is not a job on the Jobs list;
//   - committed is `jobTotal` of its lines (the Jobs list's Total: canceled lines left out, sales tax in); collected is `paidTotal` of its
//     payment rows (refunds counting against), what the Jobs list reads as paid;
//   - visits are counted as the Jobs list counts them: a canceled or skipped visit is not a visit of the pass, a complete one is done;
//   - card failed is a complete visit whose money word is Failed (`visitMoney`, the word every visit screen reads);
//   - a pass carried on when a pass job of a later season names it in `renews_job_id` (and it came "carried on" when it names one itself).
//     A pass of a season before this one that did not carry on was canceled, or still has a visit ahead (`carryPassesOn` waits for every visit
//     to be complete, skipped or canceled); one that is finished and not yet carried on says only where it came from.
import { jobTotal, linesOfVisit, visitPrice, type PricedLine } from "@/lib/jobs/lines"
import type { TaxRule } from "@/lib/jobs/tax"
import { allocateJobPayments, paidTotal, visitMoney, type MoneyPayment } from "@/lib/money/words"
import { passStatus } from "@/lib/pass/facts"
import { mountainDay } from "./revenue-facts"

export type PassFrom = "new" | "carried-on"
export type PassNext = "carried-on" | "waiting" | "canceled"

/** one Season Pass as the report draws it; `id` is the pass's job */
export interface PassReportRow {
  id: string
  number: string
  season: number
  customer: { name: string; street: string; town: string }
  soldOn: string
  /** the Mountain day it was canceled */
  canceledOn?: string
  /** a complete visit of it reads Failed */
  cardFailed?: boolean
  /** its season's year is over (`passStatus` lapsed) */
  expired?: boolean
  visitsDone: number
  visitsTotal: number
  /** whole dollars */
  committed: number
  collected: number
  from: PassFrom
  /** where a pass of a season before this one went; absent for this season's passes */
  next?: PassNext
}

export interface SeasonPassFacts {
  /** this season (`currentSeason`: it rolls on November 1) */
  season: number
  /** the passes of this season and last, this season's first, by number */
  passes: PassReportRow[]
}

export interface PassJobRow {
  id: string
  customerId: string
  season: number | null
  passNumber: string | null
  renewsJobId: string | null
  soldOn: string | null
  cancelledAt: Date | null
  firstName: string
  lastName: string | null
  cardFailedAt: Date | null
  address: string
  town: string
}
export interface PassVisitRow {
  id: string
  jobId: string
  status: string
  completedOn: string | null
}
export interface PassLineRow extends PricedLine {
  jobId: string
  visitId: string | null
}
export interface PassPaymentRow extends MoneyPayment {
  jobId: string | null
}

/** A visit is finished when it is complete, skipped or canceled: the words `carryPassesOn` waits for. */
const FINISHED = new Set(["completed", "skipped", "cancelled"])
const GONE = new Set(["cancelled", "skipped"])

function group<T>(rows: readonly T[], key: (row: T) => string | null): Map<string, T[]> {
  const out = new Map<string, T[]>()
  for (const row of rows) {
    const k = key(row)
    if (k) out.set(k, [...(out.get(k) ?? []), row])
  }
  return out
}

/** `jobs` are the organization's pass jobs of last season and later; `payments` are their rows oldest first. `today` is the Mountain day. */
export function seasonPassFacts(i: { season: number; today: string; jobs: readonly PassJobRow[]; visits: readonly PassVisitRow[]; lines: readonly PassLineRow[]; payments: readonly PassPaymentRow[]; rule: TaxRule }): SeasonPassFacts {
  const { season, today, rule } = i
  const visitsOf = group(i.visits, (v) => v.jobId)
  const linesOf = group(i.lines, (l) => l.jobId)
  const paymentsOf = group(i.payments, (p) => p.jobId)
  const sold = i.jobs.filter((j) => j.season !== null && j.soldOn)
  const carried = new Set(sold.filter((j) => j.renewsJobId).map((j) => j.renewsJobId!))
  const passes: PassReportRow[] = []
  for (const job of sold) {
    if (job.season! < season - 1) continue
    const visits = visitsOf.get(job.id) ?? []
    const lines = linesOf.get(job.id) ?? []
    const payments = paymentsOf.get(job.id) ?? []
    const live = visits.filter((v) => !GONE.has(v.status))
    const done = live.filter((v) => v.status === "completed")
    const priced = visits.map((v) => ({ id: v.id, done: v.status === "completed", cancelled: GONE.has(v.status), price: visitPrice(linesOfVisit(lines, v.id), rule), doneOn: v.completedOn }))
    const credit = allocateJobPayments(payments, priced)
    const failed = priced.some((v) => v.done && visitMoney({ ...v, cardFailed: Boolean(job.cardFailedAt) }, [...payments.filter((p) => p.visitId === v.id), ...(credit.get(v.id) ?? [])], undefined).state === "failed")
    const status = passStatus({ soldOn: job.soldOn, cancelledAt: job.cancelledAt, season: job.season }, today)
    const next: PassNext | undefined = job.season! >= season ? undefined : carried.has(job.id) ? "carried-on" : job.cancelledAt ? "canceled" : visits.some((v) => !FINISHED.has(v.status)) ? "waiting" : undefined
    passes.push({
      id: job.id,
      number: job.passNumber ?? "",
      season: job.season!,
      customer: { name: [job.firstName, job.lastName].filter(Boolean).join(" "), street: job.address, town: job.town },
      soldOn: job.soldOn!,
      ...(job.cancelledAt ? { canceledOn: mountainDay(job.cancelledAt) } : {}),
      ...(failed && !job.cancelledAt ? { cardFailed: true } : {}),
      ...(status === "lapsed" ? { expired: true } : {}),
      visitsDone: done.length,
      visitsTotal: live.length,
      committed: jobTotal(lines, rule),
      collected: paidTotal(payments),
      from: job.renewsJobId ? "carried-on" : "new",
      ...(next ? { next } : {}),
    })
  }
  passes.sort((a, b) => b.season - a.season || a.number.localeCompare(b.number) || a.id.localeCompare(b.id))
  return { season, passes }
}
