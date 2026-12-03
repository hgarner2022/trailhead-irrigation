/**
 * The tech's field view, pure (docs/audit/2026-11-30/field-app.md, sections 4 and 5; Storybook only, nothing wired). One person's visits read as
 * "stops": the street, the customer, the service, the window and the yard, in that person's route order. The screens ask three questions of it:
 * where next (`myDay`: the next stop and the numbered rest), is it past its window (`isPastWindow`), and is the day finished. `myWeek` is the
 * read-only list of the next days. `fieldStopsFor` reads the same `AdminData` Home reads, through Home's own helpers, so a word or a money state
 * is never derived a second way. Dates are Mountain calendar days (YYYY-MM-DD); times are minutes after midnight, Mountain.
 */
import { TIME_ZONE, fullName, longDay } from "@/lib/admin/format"
import { checklistFor } from "@/lib/checklists"
import { dayOf } from "@/lib/admin/calendar"
import { visitJob, type MoneyState } from "@/lib/admin/jobs"
import { firstNameOf } from "@/lib/admin/people"
import type { AdminData, ClientCard, Town, Visit, Yard } from "@/lib/admin/types"
import { clockMinutes, moneyWordOf } from "../today-model"
import { dayOfVisit, kindLabel, visitLine, visitPrice } from "../visit-panel-model"
import { clockToMinutes, clockWords, hoursSpan } from "@/components/blocks/time-grid-model"
import { serviceFor } from "@/lib/services"

/** "10 am", "9:30 am": a visit's start as the Schedule writes it, the minutes only when there are some; "Any time" with no start. The customer's window is never shown to the team. */
export const startWords = (startTime: string | null | undefined): string => {
  const m = /^(\d{1,2}):(\d{2})/.exec(startTime ?? "")
  return m ? clockWords(Number(m[1]) * 60 + Number(m[2])).replace(":00", "") : "Any time"
}

/** The visit before this one at the property: the date, the service, who did it and the newest note on it (shown on the stop as "Last visit"). */
export interface LastVisit {
  day: string
  service: string
  who: string
  note?: string
}

export interface FieldStop {
  id: string
  /** the street line, "206 Coal Creek Dr": the one thing read at the curb */
  street: string
  town: Town
  /** "Christopher Bishop" */
  customer: string
  /** "Christopher", for the receipt line */
  firstName: string
  phone?: string
  /** "Fall blowout", "Repair": the service as every admin line names it */
  service: string
  /** "10 am" or "9:30 am", the start; "Any time" */
  window: string
  /** minutes after midnight the visit starts and ends (the start plus the service's length from the catalogue); null for Any time */
  opens: number | null
  ends: number | null
  /** the start and the end by the visit's real length ("11:30 am to 12:00 pm" as the Schedule writes it); absent when no length is known: then the start alone */
  span?: string
  /** the Schedule's stop order, when it has one */
  stopOrder?: number
  /** Mountain calendar day the stop is on */
  day: string
  done: boolean
  money: MoneyState
  /** "Paid, Venmo", "$95 unpaid", "Invoice sent"; empty before the visit is done */
  moneyWord: string
  /** whole dollars, from the visit's own lines */
  price: number
  isPass: boolean
  /** marked Not complete and not yet given a new day: the Unscheduled list's tag ("Not complete, Could not get in"); it is on no day */
  notDone?: string
  yard?: Yard
  /** "What's included": the line's description */
  included?: string
  /** the service's checklist template, copied to this visit (src/lib/checklists.ts); absent when the service has none */
  checklist?: readonly string[]
  card?: ClientCard
  /** the visit before this one at the property, when there was one */
  lastVisit?: LastVisit
  /** the visit behind the stop, so the office's own dialogs and plans read what the office reads */
  visit?: Visit
}

/** A stop with its place in the person's route for the day, 1 first. */
export type RouteStop = FieldStop & { route: number }

export interface MyDay {
  day: string
  /** "Thursday, November 12" */
  dayWords: string
  rows: RouteStop[]
  /** the first stop in route order that is not complete; undefined when there is none */
  next?: RouteStop
  /** every row but the next, in route order */
  rest: RouteStop[]
  /** nothing on the day at all */
  empty: boolean
  /** there were stops and every one is done */
  finished: boolean
}

export interface WeekDay {
  day: string
  dayWords: string
  rows: RouteStop[]
}

const LATE = 1e9

/** Route order: the Schedule's stop order, then the minute the window opens (Any time after), then the id so the order is stable. */
const byRoute = (a: FieldStop, b: FieldStop) => (a.stopOrder ?? LATE) - (b.stopOrder ?? LATE) || (a.opens ?? LATE) - (b.opens ?? LATE) || a.id.localeCompare(b.id)

/** One day's stops numbered 1 to n in route order. */
export function numberRoute(stops: readonly FieldStop[]): RouteStop[] {
  return [...stops].sort(byRoute).map((s, i) => ({ ...s, route: i + 1 }))
}

/** The window has ended and the stop is not complete. Any time is never past. */
export function isPastWindow(stop: Pick<FieldStop, "done" | "ends">, now: number): boolean {
  return !stop.done && stop.ends !== null && now > stop.ends
}

/** The next stop: the first in route order that is not complete, a stop past its window included (it is still where the tech goes). */
export function nextStop<T extends FieldStop>(rows: readonly T[]): T | undefined {
  return rows.find((r) => !r.done)
}

/** Every stop on the day is done, and there was at least one. */
export const dayFinished = (rows: readonly Pick<FieldStop, "done">[]) => rows.length > 0 && rows.every((r) => r.done)

/** More than one person's stops on one list: by the minute the window opens (a route number is one person's, so it means nothing mixed), and the id after it. */
const byTime = (a: FieldStop, b: FieldStop) => (a.opens ?? LATE) - (b.opens ?? LATE) || a.id.localeCompare(b.id)

export interface MyDayOptions {
  /** the list holds more than one person's stops: ordered by time, no route numbers */
  mixed?: boolean
  /** which stop may be the next-visit card: the signed-in person's own (On my way texts for the person who is coming) */
  mine?: (stop: FieldStop) => boolean
}

/** The tech's day: their stops on `day`, numbered, with the next one lifted out. Mixed people: by time, and the next is the signed-in person's own. */
export function myDay(stops: readonly FieldStop[], day: string, opts: MyDayOptions = {}): MyDay {
  const dayStops = stops.filter((s) => s.day === day && !s.notDone)
  const rows = opts.mixed ? [...dayStops].sort(byTime).map((s, i) => ({ ...s, route: i + 1 })) : numberRoute(dayStops)
  const next = nextStop(opts.mine ? rows.filter(opts.mine) : rows)
  return { day, dayWords: longDay(day), rows, ...(next ? { next } : {}), rest: rows.filter((r) => r !== next), empty: rows.length === 0, finished: dayFinished(rows) }
}

/** The calendar day `n` days after `day`. */
export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/** The next `days` days after `day` (tomorrow first), each with its stops numbered; a day with nothing keeps its place, empty. */
export function myWeek(stops: readonly FieldStop[], day: string, days = 7, mixed = false): WeekDay[] {
  return Array.from({ length: days }, (_, i) => {
    const d = addDays(day, i + 1)
    return { day: d, dayWords: longDay(d), rows: (mixed ? (l: FieldStop[]) => [...l].sort(byTime).map((s, i) => ({ ...s, route: i + 1 })) : numberRoute)(stops.filter((s) => s.day === d && !s.done && !s.notDone)) }
  })
}

/** The visits waiting for a day: marked Not complete and sent "Later" (the office's Unscheduled list, where a Not complete visit is first, with its reason). */
export const unscheduledStops = (stops: readonly FieldStop[]): FieldStop[] => stops.filter((s) => Boolean(s.notDone) && !s.done)

export interface AccessFact {
  label: string
  value: string
}

/** The yard as the gate needs it, in the Property block's own labels; only what the yard has. */
export function accessFacts(yard: Yard | undefined): AccessFact[] {
  if (!yard) return []
  const facts: [string, string | undefined][] = [
    ["Gate code", yard.gateCode],
    ["Must be home", yard.mustBeHome ? "Yes" : undefined],
    ["Access note", yard.accessNote],
    ["Controller", yard.controller],
    ["Backflow", yard.backflowLocation],
    ["Zones", yard.zones ? String(yard.zones) : undefined],
    ["Contact", yard.contactName ? [yard.contactName, yard.contactPhone].filter(Boolean).join(", ") : undefined],
  ]
  return facts.filter((f): f is [string, string] => Boolean(f[1])).map(([label, value]) => ({ label, value }))
}

/** The one access line on the next stop's card: the gate code and the access note, the two things read at the gate. */
export function accessLine(yard: Yard | undefined): string {
  if (!yard) return ""
  return [yard.gateCode ? `Gate code ${yard.gateCode}` : "", yard.mustBeHome ? "Must be home" : "", yard.accessNote ?? ""].filter(Boolean).join(". ")
}

/** A plain link to the phone's maps app, as the Schedule's peek has it: not an API call. */
export const directionsUrl = (stop: Pick<FieldStop, "street" | "town">) => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${stop.street}, ${stop.town}, CO`)}`

/** The service checklist for a visit's kind: the catalogue row's template when the data carries one (Settings edits it), else the default. */
const checklistOfVisit = (data: AdminData, kind: string): readonly string[] => data.services?.find((s) => s.kind === kind && s.checklist?.length)?.checklist ?? checklistFor({ key: "", kind })

/**
 * One person's stops from the admin's data: every visit of theirs that is not canceled or skipped. `now` is an instant; the money words are read
 * as of its Mountain day. The street comes from the customer (the property's address is a write-scope field); the yard from the visit.
 */
export function fieldStopsFor(data: AdminData, personId: string, now: string): FieldStop[] {
  const today = dayOf(now, TIME_ZONE)
  const clients = new Map(data.clients.map((c) => [c.id, c]))
  return data.visits
    .filter((v) => v.personId === personId && v.status !== "cancelled" && !v.skipped && Boolean(dayOfVisit(v)))
    .map((v): FieldStop => {
      const client = clients.get(v.clientId)
      const job = visitJob(v, today, TIME_ZONE)
      const price = visitPrice(data, v)
      const done = job.work === "done"
      const customer = client ? fullName(client.firstName, client.lastName) : v.clientName
      // the visit's real length: its own, else the catalogue's for its kind and zones; with neither there is no length, no span and no Late (never a two-hour default)
      const opensAt = clockToMinutes(v.startTime)
      const length = v.minutes ?? serviceFor(v.kind, v.property?.zones ?? 6)?.slotMinutes
      const end = opensAt !== null && length ? opensAt + length : null
      return {
        id: v.id,
        street: client?.address ?? v.town,
        town: v.town,
        customer,
        firstName: firstNameOf(customer) ?? customer,
        ...(client?.phone ? { phone: client.phone } : {}),
        service: kindLabel(v),
        window: startWords(v.startTime),
        opens: v.startTime ? Number(v.startTime.slice(0, 2)) * 60 + Number(v.startTime.slice(3, 5)) : null,
        ends: end,
        ...(opensAt !== null && length ? { span: hoursSpan(opensAt, opensAt + length) } : {}),
        ...(v.stopOrder ? { stopOrder: v.stopOrder } : {}),
        day: dayOfVisit(v)!,
        done,
        money: job.money,
        moneyWord: done ? moneyWordOf(job.money, job.moneyLabel, price) : "",
        price,
        isPass: v.isPass,
        ...(v.property ? { yard: v.property } : {}),
        ...(visitLine(data, v)?.description ? { included: visitLine(data, v)!.description } : {}),
        ...(checklistOfVisit(data, v.kind).length ? { checklist: checklistOfVisit(data, v.kind) } : {}),
        ...(client?.card ? { card: client.card } : {}),
        visit: v,
      }
    })
}

/** Minutes after midnight, Mountain, at the instant `iso` (Home's own clock). */
export const minutesAt = clockMinutes
