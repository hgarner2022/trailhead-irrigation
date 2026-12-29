/**
 * The pure derivations behind the job panel: one job's row, its customer, pass, visits in day order, the yard it is at, its
 * lines, its payments newest first, its open invoice, and what the manager may do (change lines, take a payment, send an invoice, add
 * a visit). Everything is read from `AdminData`; the same words as the grid (`jobs-model.ts`).
 */
import type { AdminData, AdminPayment, Client, JobLine, Pass, SoldJob, Visit, Yard } from "@/lib/admin/types"
import { collectAmount } from "./jobs-model"
import { jobTax } from "@/lib/jobs/tax"
import { METHOD_WORDS } from "@/lib/money/words"
import { seasonTiming, type SeasonKind } from "@/lib/settings/season-windows"
import { collectPlan, type CollectPlan } from "@/lib/money/collect"
import { billState, type BillState } from "./bill-model"
import { jobHeading, jobRows, type JobRow } from "./jobs-model"
import { propertiesOf } from "./customers-model"
import { dayOfVisit, ruleOfData } from "./visit-panel-model"

export interface JobFacts {
  job: SoldJob
  row: JobRow
  client?: Client
  pass?: Pass
  /** the job's visits in day order, the ones with no day first */
  visits: Visit[]
  yard?: Yard
  lines: JobLine[]
  /** the sales tax on the live lines, whole dollars (0 while nothing is collected): the panel shows a Tax line only above zero; `row.total` already includes it */
  tax: number
  /** newest first, refunds included */
  payments: AdminPayment[]
  bill: BillState
  /** "Season Pass TH-2027-0007 · 2027" or "Repair · sold Nov 3" */
  heading: string
  /** a manager may add, change and cancel lines: an open one-off job with something still unpaid or nothing paid yet */
  canEditLines: boolean
  /** money can be recorded: something is unpaid and the job is not canceled; on a Season Pass, once its money is due */
  canRecord: boolean
  /** a visit can be added: a one-off job that is not canceled */
  canAddVisit: boolean
  /** a one-off job still being worked (needs a quote, quote sent, open) can be canceled; a Season Pass has Cancel pass, and a Done job is Done */
  canCancel: boolean
  /** whole dollars the job holds: its succeeded payments with refunds taken off. Above zero the cancel says to refund first. */
  held: number
}

/**
 * The data as it reads once this visit is complete. Mark complete asks "How is this paid?" at once, and the refreshed data may arrive after the question
 * does: without this the question is answered from before the visit was done ("Other visits of this job are ahead"). The same data when it has arrived already.
 */
export function withVisitDone(data: AdminData, visitId: string, day: string): AdminData {
  return { ...data, visits: data.visits.map((v) => (v.id === visitId && v.status !== "completed" ? { ...v, status: "completed" as const, completedOn: day } : v)) }
}

/** The day a season next ends, counted from the sale: "11-15" for a pass sold on 2026-07-10 is 2026-11-15, "05-31" is 2027-05-31. */
const nextClose = (closes: string, soldOn: string | undefined): string => {
  const from = soldOn ?? ""
  const year = from.slice(0, 4)
  return `${year}-${closes}` < from ? `${Number(year) + 1}-${closes}` : `${year}-${closes}`
}

/** Everything the panel shows about one job; undefined when the job is not in `data`. */
export function jobFacts(data: AdminData, jobId: string, today: string): JobFacts | undefined {
  const job = data.jobs?.find((j) => j.id === jobId)
  if (!job) return undefined
  const row = jobRows(data, today).find((r) => r.id === jobId)
  if (!row) return undefined
  const client = data.clients.find((c) => c.id === job.customerId)
  const pass = job.passId ? data.passes.find((p) => p.id === job.passId) : undefined
  // two visits with no day (a Season Pass just sold) go by the season dates that come next after the sale: the turn-on before the blowout, a July buyer's blowout before next spring's turn-on
  const timing = pass?.timing ?? seasonTiming({ services: data.services, windows: data.settings?.windows, seasonPass: data.settings?.seasonPass })
  const waitsUntil = (v: Visit) => (job.passId && v.kind in timing.windows ? nextClose(timing.windows[v.kind as SeasonKind].closes, job.soldOn) : "")
  const visits = data.visits.filter((v) => v.jobId === job.id || job.visitIds.includes(v.id)).sort((a, b) => (dayOfVisit(a) ?? "0").localeCompare(dayOfVisit(b) ?? "0") || waitsUntil(a).localeCompare(waitsUntil(b)))
  const mine = client ? propertiesOf(client, data.passes) : []
  const yard = visits.find((v) => v.property)?.property ?? (client ? ((mine.find((p) => p.id === job.propertyId) ?? mine[0]) as Yard | undefined) : undefined)
  const payments = [...(job.payments ?? visits.flatMap((v) => v.payments ?? []))].reverse()
  const failed = visits.some((v) => v.chargeFailed) || Boolean(pass?.cardFailedAt)
  const cancelled = row.stage === "cancelled"
  const isPass = job.kind === "pass"
  return {
    job, row, client, pass, visits, yard,
    lines: job.lines ?? [],
    tax: jobTax(job.lines ?? [], ruleOfData(data)),
    payments,
    // a job charged to the card on its pass is left to the card, unless that card failed
    bill: billState(job, visits, Boolean(pass?.cardLast4) && !failed),
    heading: jobHeading(job, row.season),
    canEditLines: !isPass && !cancelled && (row.balance > 0 || row.total === 0),
    // money can be taken on any priced one-off job that still owes (a deposit before the work is done); a pass is charged to its card, so only once its money is due
    canRecord: !cancelled && row.balance > 0 && (!isPass || ["owed", "bill-sent", "overdue", "failed"].includes(row.money)),
    canAddVisit: !isPass && !cancelled,
    canCancel: !isPass && ["needs-a-quote", "quoted", "open"].includes(row.stage),
    held: payments.filter((p) => p.status === "succeeded").reduce((sum, p) => sum + p.amount, 0),
  }
}

/** "Check 1042, Nov 10": how a payment came and its reference. A refund says so. */
export function paymentWords(p: Pick<AdminPayment, "method" | "reference" | "amount">): string {
  const how = METHOD_WORDS[p.method] ?? p.method
  const label = how.charAt(0).toUpperCase() + how.slice(1)
  return `${p.amount < 0 ? "Refund, " : ""}${label}${p.reference ? ` ${p.reference}` : ""}`
}

/** Priced work with no visit yet (an approved quote's lines): the first visit takes those lines and no price of its own (`visits.create`). */
export const waitsForVisit = (facts: Pick<JobFacts, "lines" | "visits">): boolean => !facts.visits.some((v) => v.status !== "cancelled") && facts.lines.some((l) => !l.cancelledAt && !l.visitId)

/**
 * What How is this paid? offers for a job (the same choices as a visit's, `collectPlan`). A card on file is offered only when exactly one done
 * visit is unpaid: that visit is the one charged (`visitId`); with several, each is charged from its own panel and neither the card nor Pay
 * later is offered here.
 */
export function jobCollect(facts: JobFacts, data: Pick<AdminData, "clients" | "settings">): { plan: CollectPlan; visitId?: string } {
  const { row, pass, bill, visits } = facts
  const client = data.clients.find((c) => c.id === row.customerId)
  const card = client?.card ?? (pass?.cardLast4 ? { last4: pass.cardLast4 } : undefined)
  const unpaid = visits.filter((v) => v.status === "completed" && !(v.payments ?? []).some((p) => p.status === "succeeded" && p.amount > 0 && !p.refundsPaymentId && p.amount >= (v.price ?? 0)))
  const single = unpaid.length === 1 ? unpaid[0] : undefined
  const plan = collectPlan({
    amount: collectAmount(row),
    ...(card ? { card: { brand: "brand" in card ? card.brand : undefined, last4: card.last4 } } : {}),
    // the card is charged the visit's own price, so it is offered only while that is what is unpaid: a line left on the job as a whole is not in it
    cardChargeable: Boolean(single) && (single!.price ?? 0) === collectAmount(row),
    isPass: Boolean(pass),
    invoiceOpen: Boolean(bill.invoice),
    canInvoice: bill.canSend,
    invoiceAhead: !bill.canSend && !bill.invoice && visits.some((v) => v.status === "scheduled" || v.status === "unscheduled"),
    declined: row.money === "failed",
    charging: facts.payments.some((p) => p.status === "pending"),
    dueDays: data.settings.billing?.dueDays,
  })
  return { plan, visitId: single?.id }
}
