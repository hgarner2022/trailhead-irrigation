/**
 * The pure derivations behind the visit panel and the Visits list: a visit's two pills, its day and time in words,
 * the facts about its customer, the job it belongs to (the pass with its number and its other visits, or the
 * booked work) and the messages that are about it. Everything is read from `AdminData`; nothing is derived twice.
 * Dates are Mountain calendar days (YYYY-MM-DD).
 */
import { clockToMinutes, rangeWords } from "@/components/blocks/time-grid-model"
import { defaultMinutes } from "@/lib/scheduling/types"
import { TIME_ZONE, shortDay } from "@/lib/admin/format"
import { jobTotal } from "@/lib/jobs/lines"
import { NO_TAX, type TaxRule } from "@/lib/jobs/tax"
import { dayOf } from "@/lib/admin/calendar"
import { visitDayOf } from "@/lib/admin/visit-day"
import { cutoffDaysOf, cutoffShortWords, withinCutoff } from "@/lib/portal/change-day"
import { picksOnline } from "@/lib/portal/pick-online"
import { SERVICE_LIST } from "@/lib/services"
import { jobMoney, visitJob, type Job } from "@/lib/admin/jobs"
import { KIND_LABEL, type OfficeKind } from "@/lib/admin/visit-defaults"
import { billState, type BillState } from "./bill-model"
import type { AdminData, Client, JobLine, Message, Pass, SoldJob, Visit } from "@/lib/admin/types"


/** "Thu, Oct 14" for a calendar day (`shortDay`; the name stays for the screens that import it). */
export const dayLabel = shortDay

/** "8:00 am" for "08:00". */
export function clockLabel(time: string): string {
  const h = Number(time.slice(0, 2))
  return `${h % 12 === 0 ? 12 : h % 12}:${time.slice(3, 5)} ${h < 12 ? "am" : "pm"}`
}

export const kindLabel = (visit: Pick<Visit, "kind">) => KIND_LABEL[visit.kind as OfficeKind] ?? "Visit"

/** The day a visit has, or nothing: a done visit by the day it was done, any other by its scheduled day (`visitDayOf`). */
export const dayOfVisit = (visit: Visit): string | undefined => visitDayOf(visit)

/** "Any time" or the window the start time opens, "8 to 10 am"; empty before a day is set. */
export function timeWords(visit: Visit): string {
  if (!dayOfVisit(visit)) return ""
  // the one formatter of the calendar's blocks and the peek: the start and the visit's own length ("8:00 to 8:30 am"), never a two hour fallback
  const start = clockToMinutes(visit.startTime)
  return start === null ? "Any time" : rangeWords(start, visit.minutes ?? defaultMinutes(visit.kind))
}

/** The visit's own line on its job: the one invoiced after this visit and not canceled. Absent when the data has no lines. */
export function visitLine(data: Pick<AdminData, "jobs">, visit: Pick<Visit, "id" | "jobId">): JobLine | undefined {
  return data.jobs?.find((j) => j.id === visit.jobId)?.lines?.find((l) => l.visitId === visit.id && !l.cancelledAt)
}

/** Every line invoiced after this visit, cancelled ones included. Empty when the data has no lines for it. */
const ownLines = (data: Pick<AdminData, "jobs">, visit: Pick<Visit, "id" | "jobId">): JobLine[] => data.jobs?.find((j) => j.id === visit.jobId)?.lines?.filter((l) => l.visitId === visit.id) ?? []

/** True when the visit has lines of its own and every one is canceled. */
export const visitCancelled = (data: Pick<AdminData, "jobs">, visit: Pick<Visit, "id" | "jobId">): boolean => {
  const own = ownLines(data, visit)
  return own.length > 0 && own.every((l) => l.cancelledAt)
}

/** The sales tax rule the data carries (`AdminData.billing`); the fixtures carry none and nothing is taxed. */
export const ruleOfData = (data: Pick<AdminData, "billing">): TaxRule => data.billing ?? NO_TAX

/** What the visit is worth with its sales tax: the total of its own lines that are not canceled when it has any, else `visit.price`. */
export const visitPrice = (data: Pick<AdminData, "jobs" | "billing">, visit: Visit): number => {
  const own = ownLines(data, visit)
  return own.length ? jobTotal(own.map((l) => ({ quantity: l.quantity, unitPrice: l.unitPrice, taxable: l.taxable, cancelledAt: l.cancelledAt ? new Date(l.cancelledAt) : null })), ruleOfData(data)) : (visit.price ?? 0)
}

export const priceWords = (visit: Pick<Visit, "price">) => ((visit.price ?? 0) > 0 ? `$${visit.price!.toLocaleString("en-US")}` : "$0")

/** "Spring turn-on, 8 zones · $145": the line's name, then its total; a canceled line reads "cancelled" in place of the price. */
export const lineWords = (line: JobLine): string =>
  line.cancelledAt ? `${line.name} · canceled` : line.unitPrice === 0 ? `${line.name} · $0` : `${line.name} · $${(line.quantity * line.unitPrice).toLocaleString("en-US")}`

export interface VisitFacts {
  visit: Visit
  client?: Client
  pass?: Pass
  job?: SoldJob
  /** the line invoiced after this visit, when the job has lines */
  line?: JobLine
  /** what the visit is worth, from its lines when it has any */
  price: number
  /** the visit has lines and all of them are canceled: the price reads "Canceled" */
  priceCancelled: boolean
  /** the job's visits in day order, this one included */
  siblings: Visit[]
  states: Job
  /** the job's money in words, read from its lines and payment rows: "Paid", "$115 unpaid", "1 of 2 paid, $115 unpaid"; empty when nothing is priced */
  money: string
  /** the job's invoice: Send an invoice when it is done and owes money, or the open invoice with Remind */
  bill: BillState
  /** every message to this customer, with the ones about this visit marked */
  messages: Message[]
  /** what the customer's account allows for this booked visit: "Customer can change online until Sun, Apr 26, 11:59 pm" or "Closed, texts only"; null when the visit is not booked */
  customerChange: string | null
  /** the saved closed days before a visit (Settings › Services, "Changes online"), for the Move dialog's warning; absent reads the default */
  cutoffDays?: number
}

/** The line under a booked visit about the customer's own changes (the 24-hour rule, `withinCutoff`): open until its last minute, then closed and texts only. */
export function customerChangeLine(visit: Pick<Visit, "scheduledOn" | "startAt">, booked: boolean, today: string, selfServeDays = true, cutoffDays?: number): string | null {
  const day = dayOfVisit(visit as Visit)
  if (!booked || !day) return null
  // Noon on the Mountain day `today` falls on the same Mountain day in both daylight and standard time.
  const now = new Date(`${dayOf(today, TIME_ZONE)}T19:00:00Z`)
  return withinCutoff({ scheduledOn: day }, now, cutoffDays) ? "Closed, texts only" : `Customer can ${selfServeDays ? "change" : "cancel"} online until ${cutoffShortWords({ scheduledOn: day }, cutoffDays)}`
}

/** A canceled visit's When: "Canceled, was Fri, Apr 30", or "Canceled" when it never had a day. Never "Unscheduled", which reads as work that needs a day. */
export const whenCanceled = (visit: Pick<Visit, "cancelledWas">): string => (visit.cancelledWas ? `Canceled, was ${dayLabel(visit.cancelledWas)}` : "Canceled")

/** Everything the panel shows about one visit; undefined when the visit is not in `data`. */
export function visitFacts(data: AdminData, visitId: string, today: string): VisitFacts | undefined {
  const visit = data.visits.find((v) => v.id === visitId)
  if (!visit) return undefined
  const day = dayOf(today, TIME_ZONE)
  const job = data.jobs?.find((j) => j.id === visit.jobId)
  const pass = data.passes.find((p) => p.id === visit.passId)
  const ids = job?.visitIds ?? (pass ? data.visits.filter((v) => v.passId === pass.id).map((v) => v.id) : [visit.id])
  const client = data.clients.find((c) => c.id === visit.clientId)
  // The card belongs to the customer: a failed charge shows on a one-off's visit as it does on a pass's.
  const states = visitJob(visit, day, TIME_ZONE, pass?.cardFailedAt ?? client?.card?.failedAt)
  const siblings = ids.map((id) => data.visits.find((v) => v.id === id)).filter((v): v is Visit => Boolean(v)).sort((a, b) => (dayOfVisit(a) ?? "9").localeCompare(dayOfVisit(b) ?? "9"))
  return {
    visit,
    client,
    pass,
    job,
    line: visitLine(data, visit),
    price: visitPrice(data, visit),
    priceCancelled: visitCancelled(data, visit),
    siblings,
    states,
    money: jobMoney(job, siblings, ruleOfData(data)),
    // a job charged to the card on its pass is left to the card (unless the card failed)
    bill: billState(job, siblings, Boolean(pass?.cardLast4) && states.money !== "failed"),
    // what was sent about this visit, plus the invoice texts of its job (an invoice is queued on the job, not a visit); the customer panel keeps the customer-wide list
    messages: data.messages.filter((m) => m.visitId === visit.id || (Boolean(m.jobId) && m.jobId === visit.jobId && (m.kind === "invoice" || m.kind === "invoice-reminder"))),
    customerChange: customerChangeLine(visit, states.work === "scheduled", day, picksOnline({ kind: visit.kind, isPass: visit.isPass, serviceIds: ownLines(data, visit).filter((l) => !l.cancelledAt).map((l) => l.serviceId) }, data.services ?? SERVICE_LIST), cutoffDaysOf(data.settings)),
    ...(data.settings?.changeOnline ? { cutoffDays: cutoffDaysOf(data.settings) } : {}),
  }
}

/**
 * What Move will say it does, before it does it: "Moves the repair to Thu, Oct 14, 9:00 am." A visit that already has a day is moved, and whether the customer
 * is texted is the button's (split) choice; one with no day is given its day and the customer is told: "Sets the repair for Thu, Oct 14 and tells Dana."
 */
export function moveSentence(visit: Visit, day: string, time: string, placed = false): string {
  const first = visit.clientName.split(" ")[0]
  const when = `${dayLabel(day)}${time ? `, ${clockLabel(time)}` : ""}`
  return placed ? `Moves the ${kindLabel(visit).toLowerCase()} to ${when}.` : `Sets the ${kindLabel(visit).toLowerCase()} for ${when} and tells ${first}.`
}

/** The half-hour starts Move offers, 7:00 am to 5:00 pm. */
export const TIME_CHOICES = Array.from({ length: 21 }, (_, i) => {
  const mins = 7 * 60 + i * 30
  const value = `${String(Math.floor(mins / 60)).padStart(2, "0")}:${mins % 60 === 0 ? "00" : "30"}`
  return { value, label: clockLabel(value) }
})
