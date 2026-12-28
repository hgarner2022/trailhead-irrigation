import "server-only"
import { and, eq, inArray, lt } from "drizzle-orm"
import * as s from "@/db/schema"
import type { Database } from "@/db/types"
import { mountainDay, addDays } from "@/api/v1/shared"
import { weekOf } from "@/lib/admin/calendar"
import { readAppUrl } from "@/lib/env"
import { kindName } from "@/lib/pass/server/messages"
import { baseData, loadVisitFacts } from "@/lib/messaging/data"
import { queueMessage, queueStaffMessage } from "@/lib/messaging/queue"
import { DAY_MESSAGE_KINDS, dayToldRecently, reminderDaysOf } from "@/lib/messaging/two-weeks-rule"
import { reportError } from "@/lib/sentry/report"
import { crewSummary } from "../summary"
import { TIME_ZONE } from "../types"

export interface DailyResult {
  dayBefore: number
  dateConfirm: number
  notClosed: number
  summaries: number
}

/** Visits whose day has passed with no completion become `not-closed`, which Home shows as "Late". Nothing charges on its own. Returns how many. */
export async function notClosedCheck(db: Database, organizationId: string, today: string): Promise<number> {
  const rows = await db
    .update(s.visit)
    .set({ status: "not-closed" })
    .where(and(eq(s.visit.organizationId, organizationId), eq(s.visit.status, "scheduled"), lt(s.visit.scheduledOn, today)))
    .returning({ id: s.visit.id })
  return rows.length
}

/** One visit's message failed to queue: reported with the step's name (no customer data, only the visit's id), and the loop goes on, so one bad row never costs every other customer their text. */
function rowFailed(error: unknown, step: string, visitId: string): void {
  console.error(`daily: ${step} failed for one visit`)
  reportError(error, "daily-messages", { step, visit: visitId })
}

/** The day-before text (email with no mobile number) for every scheduled visit tomorrow, with its exact start time when it has one. A visit that fails is reported and left out; the rest still go. */
export async function dayBeforeMessages(db: Database, organizationId: string, tomorrow: string): Promise<number> {
  const rows = await db
    .select({ visit: s.visit, customer: s.customer })
    .from(s.visit)
    .innerJoin(s.customer, eq(s.customer.id, s.visit.customerId))
    .where(and(eq(s.visit.organizationId, organizationId), eq(s.visit.status, "scheduled"), eq(s.visit.scheduledOn, tomorrow)))
  let queued = 0
  for (const { visit, customer } of rows) {
    try {
      const origin = readAppUrl()
      const facts = await loadVisitFacts(db, visit.id, origin, undefined, { told: true })
      if (!facts) continue
      if (await queueMessage(db, { organizationId, customerId: customer.id, visitId: visit.id, kind: "day-before", key: `${visit.id}-${tomorrow}`, data: { ...baseData(origin, customer), visit: facts } })) queued++
    } catch (error) {
      rowFailed(error, "day-before", visit.id)
    }
  }
  return queued
}

/**
 * The advance reminder (a text, or an email with no mobile number) for every scheduled visit on `day`, the reminder's lead ahead (`reminderDays`, a week until saved), once per visit,
 * unless the customer was sent the day (Day set or Day moved) within half that lead before `now`: that message already said it (`dayToldRecently`).
 */
export async function dateConfirmMessages(db: Database, organizationId: string, day: string, now: Date = new Date(), reminderDays?: number): Promise<number> {
  const rows = await db
    .select({ visit: s.visit, customer: s.customer })
    .from(s.visit)
    .innerJoin(s.customer, eq(s.customer.id, s.visit.customerId))
    .where(and(eq(s.visit.organizationId, organizationId), eq(s.visit.status, "scheduled"), eq(s.visit.scheduledOn, day)))
  let queued = 0
  for (const { visit, customer } of rows) {
    try {
      const origin = readAppUrl()
      const told = await db.select({ kind: s.messageLog.kind, status: s.messageLog.status, createdAt: s.messageLog.createdAt }).from(s.messageLog).where(and(eq(s.messageLog.organizationId, organizationId), eq(s.messageLog.visitId, visit.id), inArray(s.messageLog.kind, [...DAY_MESSAGE_KINDS])))
      if (dayToldRecently(told, now, reminderDays)) continue
      const facts = await loadVisitFacts(db, visit.id, origin)
      if (!facts) continue
      if (await queueMessage(db, { organizationId, customerId: customer.id, visitId: visit.id, kind: "date-confirm", key: `date-confirm:${visit.id}`, data: { ...baseData(origin, customer), visit: facts } })) queued++
    } catch (error) {
      rowFailed(error, "date-confirm", visit.id)
    }
  }
  return queued
}

/** The crew note to every admin: one `message` queue row each, sent by the messaging layer. */
export async function crewSummaryEmails(db: Database, organizationId: string, today: string): Promise<number> {
  const tomorrow = addDays(today, 1)
  const rows = await db
    .select({ visit: s.visit, personName: s.person.name, town: s.property.town })
    .from(s.visit)
    .innerJoin(s.property, eq(s.property.id, s.visit.propertyId))
    .leftJoin(s.person, eq(s.person.id, s.visit.personId))
    .where(eq(s.visit.organizationId, organizationId))
  const live = rows.filter((r) => r.visit.status !== "cancelled" && r.visit.status !== "skipped")
  const weekStart = weekOf(today, TIME_ZONE)
  const going = live.filter((r) => r.visit.scheduledOn === tomorrow && r.personName).map((r) => ({ personName: r.personName!, town: r.town }))
  const text = crewSummary({
    tomorrow: going,
    movedInJobber: live.filter((r) => r.visit.exception && r.visit.scheduledOn && r.visit.scheduledOn >= weekStart && r.visit.scheduledOn <= addDays(weekStart, 6)).length,
    notMarkedDone: live.filter((r) => r.visit.status === "not-closed" && r.visit.scheduledOn === addDays(today, -1)).length,
  })
  const origin = readAppUrl()
  const title = going.length === 0 ? "Tomorrow: nothing on the calendar" : `Tomorrow: ${going.length} ${going.length === 1 ? "visit" : "visits"}`
  let queued = await queueStaffMessage(db, organizationId, "admin-alert", `crew-summary:${tomorrow}`, { origin, title, detail: text, path: "/admin/schedule" })
  const unclosed = live.filter((r) => r.visit.status === "not-closed" && r.visit.scheduledOn === addDays(today, -1))
  if (unclosed.length > 0) {
    const named = await db.select({ id: s.visit.id, kind: s.visit.kind, day: s.visit.scheduledOn, first: s.customer.firstName, last: s.customer.lastName, town: s.property.town }).from(s.visit).innerJoin(s.customer, eq(s.customer.id, s.visit.customerId)).innerJoin(s.property, eq(s.property.id, s.visit.propertyId)).where(inArray(s.visit.id, unclosed.map((r) => r.visit.id)))
    queued += await queueStaffMessage(db, organizationId, "not-closed-crew", `not-closed:${today}`, { origin, visits: named.map((v) => ({ customer: [v.first, v.last].filter(Boolean).join(" "), name: kindName(v.kind), day: v.day!, town: v.town })) })
  }
  return queued
}

/** Which timed jobs `daily` does: the office's and housekeeping (`office`), only the customer messages (`customer`), or both (`all`, what a hand run and the older tests do). */
export type DailyPart = "office" | "customer" | "all"

/**
 * The customer messages that are timed, nothing else: the day-before text (email with no mobile number) for tomorrow's visits and the advance reminder for
 * visits a week out (`settings.visitReminder.daysBefore`). Run by `/api/cron/customer-hour`. Each message has its own key (`<visit>-<day>`, `date-confirm:<visit>`), so however many
 * times this runs, in whatever order with `daily`, a visit is queued once per day.
 */
export async function customerMessages(db: Database, now: Date = new Date()): Promise<Pick<DailyResult, "dayBefore" | "dateConfirm">> {
  const today = mountainDay(now)
  const orgs = await db.select({ id: s.organization.id, settings: s.organization.settings }).from(s.organization)
  const total = { dayBefore: 0, dateConfirm: 0 }
  const failures: unknown[] = []
  for (const { id, settings } of orgs) {
    const lead = reminderDaysOf(settings)
    // The two are independent: a day-before run that cannot even read its visits must not cost the reminders (and the other way round). The first failure is thrown once both have had their turn, so the cron still reports it.
    try { total.dayBefore += await dayBeforeMessages(db, id, addDays(today, 1)) } catch (error) { failures.push(error) }
    try { total.dateConfirm += await dateConfirmMessages(db, id, addDays(today, lead), now, lead) } catch (error) { failures.push(error) }
  }
  if (failures.length) throw failures[0]
  return total
}

/**
 * The daily run, once a day: flag visits nobody closed and send the crew its note. It never schedules a visit: the old automatic Schedule run that used to start here was switched off Dec 15 2026 (Hannah: nothing gives a visit a day or texts a customer unless a person presses the button),
 * (the `office` part, 11:00 UTC), and text tomorrow's customers the day before (the `customer` part, which `/api/cron/customer-hour` runs at the customer hour). Every
 * step is idempotent on its day, so a second run the same day adds nothing.
 */
export async function daily(db: Database, now: Date = new Date(), part: DailyPart = "all"): Promise<DailyResult> {
  const today = mountainDay(now)
  const orgs = await db.select({ id: s.organization.id }).from(s.organization)
  const total: DailyResult = { dayBefore: 0, dateConfirm: 0, notClosed: 0, summaries: 0 }
  if (part !== "office") Object.assign(total, await customerMessages(db, now))
  if (part === "customer") return total
  for (const { id } of orgs) {
    total.notClosed += await notClosedCheck(db, id, today)
    total.summaries += await crewSummaryEmails(db, id, today)
  }
  return total
}
