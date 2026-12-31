import { paidTotal, refundedInFull, type MoneyPayment } from "./words"

// What a job and a customer owe NOW, the one rule (Hannah, Dec 2026): "unpaid" is only what is complete and not paid, never the price of work not yet done. The Jobs list's Money cell, the
// job page's band and Billing, the customer page's tile and Billing, the Customers list's Unpaid column and Cmd+K all read it from here. Pure.
//   - a canceled job owes nothing;
//   - a job with an invoice out (sent or past due) owes what is still to pay, less any work added since that is not complete;
//   - a job whose live visits are all complete owes what is still to pay (a part payment and a deposit come off; a part refund puts its money back to owed);
//   - a complete visit whose money was refunded in full owes nothing: it reads Refunded, as the money words say (`refundedInFull`);
//   - a job with some visits complete owes those visits' unpaid price (a Season Pass is charged to its card after each visit, so this is a complete visit that is not paid), never more than the job owes;
//   - a job with nothing complete owes nothing.

export interface UnpaidJob {
  id: string
  status: string
  invoice?: unknown
  money?: { owed: number } | null
}
export interface UnpaidVisit {
  jobId?: string
  status: string
  skipped?: boolean
  price?: number
  payments?: readonly Pick<MoneyPayment, "amount" | "status">[]
}

const refunded = (v: UnpaidVisit) => refundedInFull(v.payments ?? [])
const dueOn = (v: UnpaidVisit) => (refunded(v) ? 0 : Math.max(0, (v.price ?? 0) - paidTotal(v.payments ?? [])))

export function jobUnpaid(job: UnpaidJob, visits: readonly UnpaidVisit[]): number {
  if (job.status === "cancelled" || !job.money || job.money.owed <= 0) return 0
  const mine = visits.filter((v) => v.jobId === job.id && v.status !== "cancelled" && !v.skipped)
  if (job.invoice) return Math.max(0, job.money.owed - mine.filter((v) => v.status !== "completed").reduce((t, v) => t + dueOn(v), 0))
  const done = mine.filter((v) => v.status === "completed")
  if (done.length === 0) return 0
  if (done.length === mine.length) return Math.max(0, job.money.owed - done.filter(refunded).reduce((t, v) => t + (v.price ?? 0), 0))
  const doneUnpaid = done.reduce((t, v) => t + dueOn(v), 0)
  return Math.min(doneUnpaid, job.money.owed)
}

/** What the customer owes now: the sum of what each of their jobs owes. */
export const unpaidOf = (jobs: readonly UnpaidJob[], visits: readonly UnpaidVisit[] = []): number => jobs.reduce((sum, j) => sum + jobUnpaid(j, visits), 0)
