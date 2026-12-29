import { jobUnpaid } from "@/lib/money/unpaid"
/**
 * The pure derivations behind JobsScreen: one row per job (a Season Pass, or a one-off: repair, installation, other)
 * with who it is for, where, when it was sold and how, how far its visits have got, what it comes to, its stage
 * (`src/lib/jobs/stage.ts`) and its money in the words of `src/lib/money/words.ts`: Paid, "$115 unpaid", Invoice sent, Past due
 * and Failed. Everything is read from `AdminData`; an invoice reads "$145 · Invoice sent, due Dec 1" and, once the due day has
 * gone, "$145 · Past due since Dec 1". The rows are ordered with the invoices that are out first, the oldest due day on top.
 */
import { money, shortDate, TIME_ZONE } from "@/lib/admin/format"
import { dayOf } from "@/lib/admin/calendar"
import { placeLine } from "@/lib/admin/properties"
import { visitJob } from "@/lib/admin/jobs"
import type { AdminData, AdminInvoice, Client, ServiceItem, SoldJob, SoldJobMoney, Visit } from "@/lib/admin/types"
import { jobMoney as moneyOfJob, METHOD_WORDS, refundedInFull } from "@/lib/money/words"
import { LINE_NAMES, withoutBand } from "@/lib/jobs/lines"
import { SERVICE_LIST, type ServiceKind } from "@/lib/services"
import { serviceGroups, type ServiceGroup } from "./new-job-model"
import { STAGE_WORDS, type JobStage } from "@/lib/jobs/stage"
import type { TaxRule } from "@/lib/jobs/tax"
import { dayLabel, dayOfVisit, ruleOfData } from "./visit-panel-model"

/** `refunded`: every payment came back (`refundedInFull`; Hannah, Nov 19 2026: a refunded job reads Refunded, never Unpaid); a part refund stays Paid */
export type JobMoneyState = "not-yet" | "paid" | "owed" | "bill-sent" | "overdue" | "failed" | "refunded"
export type JobKind = SoldJob["kind"]

export interface JobRow {
  id: string
  /** the customer's full name: the first column, and what opens the job panel */
  name: string
  /** name, street, town, phone and pass number together: what the search box matches */
  search: string
  customerId: string
  kind: JobKind
  kindLabel: string
  /** the Job filter's value: "pass", a catalogue service's group key ("repair", "turn-on", "blowout"), or "other" for a custom job */
  service: string
  /** "Season Pass TH-2027-0007", "Repair", "Installation", or the first line's name for other work */
  title: string
  passId?: string
  passNumber?: string
  /** the pass's season, else the calendar year the job was sold */
  season: number
  /** "Erie" or "12 Elm St, Erie" for a manager */
  property: string
  /** the day it was sold, "2026-11-03"; absent when the data has none */
  soldOn?: string
  source: SoldJob["source"]
  /** "Nov 3, website" */
  soldText: string
  visitsDone: number
  visitsLive: number
  /** "2 of 3 complete", "No visits" */
  visitsText: string
  /** whole dollars, cancelled lines left out */
  total: number
  stage: JobStage
  stageLabel: string
  money: JobMoneyState
  /** the one Money cell */
  moneyText: string
  owed: number
  /** what is still to pay on the whole job, work ahead included: what Collect payment takes (a prepayment); `owed` is only what is complete and unpaid */
  balance: number
  /** the due day of the open invoice, "2026-12-01", when one is out */
  billDue?: string
  /** the day the next visit has ("2026-11-19"), when one does */
  nextDay?: string
  /** "Thu, Nov 19", "Today", "Unscheduled" or "None" */
  nextText: string
  /** where the work stands today, read from the visits ahead: Today, Active (On my way was pressed for a visit of today), Late, Scheduled, Unscheduled, else the stage's own word */
  work: JobWork
  /** the person on the job's next visit (the last one's for a finished job), "No one yet" when nobody has it */
  who: string
  /** the Billing column: the money word alone ("Paid, card", "Invoice sent, due Nov 19", "Past due since Nov 6", "$145 unpaid"), empty while nothing is billed */
  billing: string
}

export type JobWork = "today" | "active" | "unscheduled" | "scheduled" | "late" | "done" | "cancelled" | "needs-a-quote" | "quoted"
export const NO_ONE = "No one yet"

/** The Billing column's words (no amount in front of an invoice: the Total column has it). Paid says how when one way paid it all. */
export function billingWords(state: JobMoneyState, m: Pick<SoldJobMoney, "total" | "owed" | "words" | "paid">, invoice: Pick<AdminInvoice, "dueOn"> | undefined, payments: readonly { amount: number; method: string; status: string }[]): string {
  switch (state) {
    case "paid": {
      const ways = new Set(payments.filter((p) => p.status === "succeeded" && p.amount > 0).map((p) => METHOD_WORDS[p.method] ?? ""))
      const how = ways.size === 1 ? [...ways][0] : ""
      return how ? `Paid, ${how}` : "Paid"
    }
    case "owed":
      return m.words
    case "bill-sent":
      return `Invoice sent${invoice ? `, due ${shortDate(invoice.dueOn)}` : ""}`
    case "overdue":
      return `Past due since ${invoice ? shortDate(invoice.dueOn) : "its due day"}`
    case "failed":
      return "Failed"
    case "refunded":
      return "Refunded"
    default:
      // nothing is due yet: what arrived beforehand (a deposit), else nothing
      return m.paid ? `${money(m.paid)} paid` : ""
  }
}

export const SOURCE_WORDS: Record<SoldJob["source"], string> = { checkout: "website", office: "office", site: "site", renewal: "renewal" }
export const KIND_WORDS_JOB: Record<JobKind, string> = { pass: "Season Pass", repair: "Repair", install: "Installation", other: "Other" }

/** The line a job takes its name from: its first live line, else (every line canceled with the job) its first line, so a canceled job keeps its name. */
const namingLine = (job: Pick<SoldJob, "lines">) => job.lines?.find((l) => !l.cancelledAt) ?? job.lines?.[0]

/** What a job is called wherever it is named: its pass number, or the work it is. */
export function jobTitle(job: Pick<SoldJob, "kind" | "passNumber" | "lines">): string {
  if (job.kind === "pass") return `Season Pass ${job.passNumber ?? ""}`.trim()
  if (job.kind === "other") return namingLine(job)?.name ?? KIND_WORDS_JOB.other
  return KIND_WORDS_JOB[job.kind]
}

const norm = (s: string) => s.trim().toLowerCase()

/** The names a service's lines go by: its catalogue name, each band's name, and the short line name the sales write ("Repair", "Spring turn-on"). */
function namesOf(group: ServiceGroup): string[] {
  const first = group.bands[0]
  const own = first && group.id === first.kind ? LINE_NAMES[first.kind as ServiceKind] : undefined
  return [group.name, ...group.bands.flatMap((b) => [b.name, withoutBand(b.name)]), ...(own ? [own] : [])].map(norm)
}

/**
 * The service a job is: a Season Pass, else the service its first live line was sold from (the row's id, which a rename in Settings does not
 * change), else the catalogue service that line names (a line typed by hand; a banded service matches any of its bands), else, for repair or installation work whose lines are custom (Ryan priced it after the walk), the kind the job already
 * has, else "other". `groups` is the catalogue's one-entry-per-service list.
 */
export function jobService(job: Pick<SoldJob, "kind" | "lines">, groups: readonly ServiceGroup[]): string {
  if (job.kind === "pass") return "pass"
  const line = namingLine(job)
  const hit = line ? ((line.serviceId ? groups.find((g) => g.bands.some((b) => b.id === line.serviceId)) : undefined) ?? groups.find((g) => namesOf(g).includes(norm(line.name)))) : undefined
  if (hit) return hit.id
  if (job.kind === "repair" || job.kind === "install") return job.kind
  return "other"
}

/** The Job filter's entries: Season Pass, every active catalogue service by its name, then Other only when a job names none. */
export function serviceOptions(services: readonly ServiceItem[] | undefined, rows: readonly Pick<JobRow, "service">[]): { value: string; label: string }[] {
  const groups = serviceGroups((services ?? (SERVICE_LIST as readonly ServiceItem[])).filter((s) => s.active !== false)).filter((g) => g.id !== "pass")
  const options = [{ value: "pass", label: "Season Pass" }, ...groups.map((g) => ({ value: g.id, label: g.name }))]
  return rows.some((r) => r.service === "other") ? [...options, { value: "other", label: "Other" }] : options
}

/** The job's panel line under the customer's name: "Season Pass TH-2027-0007 · 2027" or "Repair · sold Nov 3". */
export function jobHeading(job: Pick<SoldJob, "kind" | "passNumber" | "lines" | "soldOn">, season: number): string {
  if (job.kind === "pass") return `${jobTitle(job)} · ${season}`
  return `${jobTitle(job)}${job.soldOn ? ` · sold ${shortDate(job.soldOn)}` : ""}`
}

/** The job's money as the data carries it, else worked out the same way from its lines and payments (the fixtures carry neither). */
function moneyOf(job: SoldJob, visits: Visit[], rule: TaxRule): SoldJobMoney {
  if (job.money) return job.money
  const lines = job.lines?.length ? job.lines.map((l) => ({ quantity: l.quantity, unitPrice: l.unitPrice, taxable: l.taxable, cancelledAt: l.cancelledAt ? new Date(l.cancelledAt) : null })) : visits.filter((v) => v.status !== "cancelled").map((v) => ({ quantity: 1, unitPrice: v.price ?? 0, taxable: false, cancelledAt: null }))
  const payments = job.payments ?? visits.flatMap((v) => v.payments ?? [])
  return moneyOfJob(lines, payments, visits.map((v) => ({ id: v.id, cancelled: v.status === "cancelled", price: v.price })), rule, job.invoice ? {} : undefined)
}

/** The Money cell for a state: "$145 · Invoice sent, due Dec 1", "$145 · Past due since Dec 1", "$115 unpaid", "Paid", "Failed". */
export function moneyCell(state: JobMoneyState, m: Pick<SoldJobMoney, "total" | "owed" | "words"> & { paid?: number }, invoice?: Pick<AdminInvoice, "total" | "sentOn" | "dueOn" | "status">): string {
  switch (state) {
    case "paid":
      return `${money(m.total)} · Paid`
    case "owed":
      return m.words
    case "bill-sent":
      return `${money(invoice?.total ?? m.owed)} · Invoice sent${invoice ? `, due ${shortDate(invoice.dueOn)}` : ""}`
    case "overdue":
      return `${money(invoice?.total ?? m.owed)} · Past due since ${invoice ? shortDate(invoice.dueOn) : "its due day"}`
    case "failed":
      return `${money(m.owed)} · Failed`
    case "refunded":
      return `${money(m.total)} · Refunded`
    default:
      // nothing is due yet: the price, with what arrived beforehand (a deposit) after it
      return m.total > 0 ? `${money(m.total)}${m.paid ? ` · ${money(m.paid)} paid` : ""}` : "$0"
  }
}

/** The money state of a job: Paid, an open invoice, Failed, Unpaid once a done visit is unpaid, else nothing is due yet. */
function stateOf(m: SoldJobMoney, invoice: AdminInvoice | undefined, visitMoneys: string[], cancelled: boolean): JobMoneyState {
  if (m.total > 0 && m.owed === 0) return "paid"
  if (cancelled) return m.paid > 0 ? "paid" : "not-yet"
  if (m.total === 0 && m.paid === 0) return "not-yet"
  if (invoice) return invoice.status === "overdue" ? "overdue" : "bill-sent"
  if (visitMoneys.includes("failed")) return "failed"
  if (visitMoneys.includes("owed")) return "owed"
  if (m.paid > 0 && visitMoneys.includes("refunded") && !visitMoneys.includes("not-yet")) return "paid" // every visit settled, one by a refund: Paid, as a part refund
  return "not-yet"
}

const digits = (s: string | undefined) => (s ?? "").replace(/\D/g, "")

/** One row per job the app owns. A pass nobody paid for (Pending) is an unfinished checkout, not a job. */
export function jobRows(data: AdminData, today: string): JobRow[] {
  const day = dayOf(today, TIME_ZONE)
  const clients = new Map(data.clients.map((c) => [c.id, c]))
  const passes = new Map(data.passes.map((p) => [p.id, p]))
  const groups = serviceGroups(data.services ?? (SERVICE_LIST as readonly ServiceItem[]))
  const rows = (data.jobs ?? [])
    // a pass that is not sold yet (the checkout's card step is not finished) is an unfinished checkout, not a job
    .filter((j) => !(j.kind === "pass" && !j.soldOn))
    .map((job): JobRow => {
      const client = clients.get(job.customerId)
      const pass = job.passId ? passes.get(job.passId) : undefined
      const visits = data.visits.filter((v) => v.jobId === job.id || job.visitIds.includes(v.id))
      const live = visits.filter((v) => v.status !== "cancelled" && !v.skipped)
      const done = live.filter((v) => v.status === "completed")
      const states = live.map((v) => visitJob(v, day, TIME_ZONE, pass?.cardFailedAt))
      // the job's stage is read from its facts where the data is shaped (`stageOf`): there is no typed status
      const stage = job.status
      const m = moneyOf(job, visits, ruleOfData(data))
      // what is unpaid is only what is complete and not paid (`jobUnpaid`, the one rule), never the price of work still ahead
      const owed = jobUnpaid(job, visits)
      // a job whose payments all came back reads Refunded (`refundedInFull`, the one money-words rule), unless a complete visit still waits for its first payment
      const state: JobMoneyState = owed === 0 && refundedInFull(job.payments ?? visits.flatMap((v) => v.payments ?? []), job.invoice && {}) ? "refunded" : stateOf(m, job.invoice, states.map((s) => s.money), stage === "cancelled")
      const ahead = live.filter((v) => v.status !== "completed")
      // every day still ahead of the work, a passed one included (a Late visit's day is its Next)
      const days = ahead.map(dayOfVisit).filter((d): d is string => Boolean(d)).sort()
      const lead = ahead.length ? ahead.reduce((a, b) => ((dayOfVisit(b) ?? "9999") < (dayOfVisit(a) ?? "9999") ? b : a)) : live[live.length - 1]
      const work: JobWork = stage === "open" ? (days.length === 0 ? "unscheduled" : days[0]! < day ? "late" : days[0] === day ? (states.some((s) => s.active) ? "active" : "today") : "scheduled") : stage
      const season = pass?.season ?? (job.soldOn ? Number(job.soldOn.slice(0, 4)) : Number(day.slice(0, 4)))
      // the job's own property (a job has one before it has a visit), else its visits', else the customer's first
      const street = placeLine(client, job.propertyId ?? visits.find((v) => v.propertyId)?.propertyId)
      return {
        id: job.id,
        name: client ? [client.firstName, client.lastName].filter(Boolean).join(" ") : (visits[0]?.clientName ?? "Customer"),
        search: [client?.firstName, client?.lastName, street, client?.phone, digits(client?.phone), job.passNumber, pass?.number].filter(Boolean).join(" "),
        customerId: job.customerId,
        kind: job.kind,
        kindLabel: KIND_WORDS_JOB[job.kind],
        service: jobService(job, groups),
        title: jobTitle(job),
        ...(job.passId ? { passId: job.passId } : {}),
        ...(job.passNumber ? { passNumber: job.passNumber } : {}),
        season,
        property: street,
        ...(job.soldOn ? { soldOn: job.soldOn } : {}),
        source: job.source,
        // "Nov 3, website"; "Not sold yet" while a quote is waiting (`sold_on` is empty)
        soldText: job.soldOn ? [shortDate(job.soldOn), SOURCE_WORDS[job.source]].join(", ") : "Not sold yet",
        visitsDone: done.length,
        visitsLive: live.length,
        visitsText: live.length ? `${done.length} of ${live.length} complete` : "No visits",
        total: m.total,
        stage,
        stageLabel: STAGE_WORDS[stage],
        money: state,
        // a canceled job with nothing held has no money to say
        moneyText: stage === "cancelled" && state === "not-yet" ? "" : moneyCell(state, { ...m, owed, words: owed !== m.owed ? `${money(owed)} unpaid` : m.words }, job.invoice),
        owed,
        balance: m.owed,
        ...(job.invoice ? { billDue: job.invoice.dueOn } : {}),
        ...(days[0] ? { nextDay: days[0] } : {}),
        nextText: days[0] ? (days[0] === day ? "Today" : dayLabel(days[0])) : ahead.length ? "Unscheduled" : "None",
        work,
        who: lead?.personName ?? NO_ONE,
        billing: stage === "cancelled" && state === "not-yet" ? "" : billingWords(state, { ...m, owed, words: owed !== m.owed ? `${money(owed)} unpaid` : m.words }, job.invoice, job.payments ?? visits.flatMap((v) => v.payments ?? [])),
      }
    })
  // The invoices that are out come first, the oldest due day on top; then the newest sale.
  return rows.sort((a, b) => Number(Boolean(b.billDue)) - Number(Boolean(a.billDue)) || (a.billDue ?? "").localeCompare(b.billDue ?? "") || (b.soldOn ?? "").localeCompare(a.soldOn ?? "") || a.name.localeCompare(b.name))
}

/** What Collect payment asks for: the work complete and unpaid, else (a deposit before the work) what is still to pay on the whole job. */
export const collectAmount = (row: Pick<JobRow, "owed" | "balance">): number => (row.owed > 0 ? row.owed : row.balance)

export const MONEY_STATE_WORDS: Record<Exclude<JobMoneyState, "not-yet">, string> = { owed: "Unpaid", "bill-sent": "Invoice sent", overdue: "Past due", paid: "Paid", failed: "Failed", refunded: "Refunded" }

/** The Money values the "invoices out" chip applies: a invoice sent and an invoice past its due day. */
export const BILLS_OUT: JobMoneyState[] = ["bill-sent", "overdue"]
export const billsOut = (rows: JobRow[]): number => rows.filter((r) => BILLS_OUT.includes(r.money)).length
export const owedJobs = (rows: JobRow[]): number => rows.filter((r) => r.money === "owed").length

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/**
 * The header line: "12 jobs this season. 3 unpaid. 1 needs a quote."; the invoices out are the chip beside it. This season is the
 * calendar year `today` is in and any season after it (a pass sold in November for the next year is already this season's work).
 */
export function jobsContext(rows: JobRow[], today: string): string {
  if (rows.length === 0) return "No jobs yet."
  const year = Number(dayOf(today, TIME_ZONE).slice(0, 4))
  const parts = [`${plural(rows.filter((r) => r.season >= year).length, "job", "jobs")} this season.`]
  const owed = owedJobs(rows)
  if (owed) parts.push(`${owed} unpaid.`)
  const quotes = rows.filter((r) => r.stage === "needs-a-quote").length
  if (quotes) parts.push(`${quotes} ${quotes === 1 ? "needs a quote" : "need a quote"}.`)
  return parts.join(" ")
}

/** The chip's words: "2 invoices out". */
export const billsChip = (n: number): string => `${n} ${n === 1 ? "invoice" : "invoices"} out`

/** A link's `?money=bill-sent,overdue` or `?kind=repair`: the listed values that are real options, or no chip. */
export function filterFrom(column: string, param: string | undefined, options: { value: string }[]): { column: string; values: string[] }[] {
  const values = (param ?? "").split(",").filter((v) => options.some((o) => o.value === v))
  return values.length ? [{ column, values }] : []
}
