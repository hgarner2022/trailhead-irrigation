/**
 * The pure derivations behind the Customers list: one row per customer in the words of the reviewed prototype (Customer, Status, Property,
 * Next visit, Unpaid, Season Pass), the status and the next visit read by the ONE function the customer's page reads (`customerFactsOf`),
 * plus the header's context line, and the card, properties and yard helpers the customer page and the panels share.
 * Timestamps are read in Mountain time (`TIME_ZONE`).
 */
import type { AdminData, Client, ClientCard, Pass, Property, SoldJob, Visit, Yard } from "@/lib/admin/types"
import { TIME_ZONE, fullName, shortDay } from "@/lib/admin/format"
import { dayOf } from "@/lib/admin/calendar"
import type { CustomerStatus } from "@/lib/customers/status"
import { formatPhone } from "@/lib/format/contact"
import { matchedProperty, placeLine } from "@/lib/admin/properties"
import { customerFactsOf } from "./customer-status-facts"
import { jobRows, type JobRow } from "./jobs-model"

export interface CustomerRow {
  id: string
  /** full name where a last name is on record */
  name: string
  firstName: string
  /** the street line; absent for a caller without the write scope */
  address?: string
  town: Client["town"]
  email?: string
  phone?: string
  /** "480 Briggs St, Erie": the Property column (the town alone when the street is not sent) */
  property: string
  /** every property's street and town, for search: a customer is found by any of them */
  places: string
  /** the Property column while the list is searched: the property the search named, else the first */
  propertyFor: (query: string) => string
  /** Active, New, Past customer or Archived: `customerStatusOf`, the rule the customer's page reads (`customerFactsOf`) */
  status: CustomerStatus
  /** the Do not service mark, with its optional reason: the red tag beside the name */
  dns?: { reason?: string }
  /** the pass's number, "TH-2027-0007", for search */
  passNumber?: string
  /** the season of the pass in force, for the "Season Pass 2027" chip; none when no pass is active */
  passSeason?: number
  /** "Today", "Mon, May 3" or "None": the soonest visit with a day, as the customer's page says it */
  next: string
  /** that visit's day, for sorting; nothing when there is none */
  nextKey?: string
  /** whole dollars the customer owes now: the unpaid of every job, a Season Pass's charges that are not yet due left out (the words of `jobMoney`); 0 for a tech */
  unpaid: number
}

export { unpaidOf } from "@/lib/money/unpaid"
import { unpaidOf } from "@/lib/money/unpaid"

/** One customer's row, from their own passes, jobs, job rows and visits. */
export function customerRow(client: Client, passes: Pass[], visits: Visit[], today: string, jobs: SoldJob[] = [], rows: JobRow[] = [], tech = false): CustomerRow {
  const todayDay = dayOf(today, TIME_ZONE)
  const mine = passes.filter((p) => p.clientId === client.id)
  // the customer's page shows the active pass, else the newest sold one; a pending pass is no pass there
  const sold = mine.filter((p) => p.status !== "pending").sort((a, b) => b.season - a.season)
  const pass = sold.find((p) => p.status === "active") ?? sold[0]
  const facts = customerFactsOf({ rows, visits, pass, today, archivedAt: client.archivedAt })
  const next = facts.nextVisit?.d
  const any = mine.find((p) => p.status === "active") ?? mine[0]
  return {
    id: client.id,
    name: fullName(client.firstName, client.lastName),
    firstName: client.firstName,
    ...(client.address ? { address: client.address } : {}),
    town: client.town,
    ...(client.email ? { email: client.email } : {}),
    ...(client.phone ? { phone: client.phone } : {}),
    property: placeLine(client),
    places: [placeLine(client), ...(client.properties ?? []).slice(1).map((p) => placeLine(client, p.id))].join(" "),
    propertyFor: (query) => placeLine(client, matchedProperty(client, query)?.id),
    status: facts.status,
    ...(client.doNotService ? { dns: client.doNotService } : {}),
    ...(any ? { passNumber: any.number } : {}),
    ...(pass?.status === "active" ? { passSeason: pass.season } : {}),
    next: next ? (next === todayDay ? "Today" : shortDay(next)) : "None",
    ...(next ? { nextKey: next } : {}),
    unpaid: tech ? 0 : unpaidOf(jobs, visits),
  }
}

function group<T>(items: T[], key: (t: T) => string | undefined): Map<string, T[]> {
  const map = new Map<string, T[]>()
  for (const t of items) {
    const k = key(t)
    if (k) map.set(k, [...(map.get(k) ?? []), t])
  }
  return map
}

/** Every customer as a row, in the order given. `tech` leaves the unpaid out (a tech sees no money of a customer). */
export function customerRows(data: Pick<AdminData, "clients" | "passes" | "visits" | "jobs" | "services">, today: string, { tech = false }: { tech?: boolean } = {}): CustomerRow[] {
  const visits = group(data.visits, (v) => v.clientId)
  const jobs = group(data.jobs ?? [], (j) => j.customerId)
  const rows = group(jobRows(data as AdminData, today), (r) => r.customerId)
  return data.clients.map((c) => customerRow(c, data.passes, visits.get(c.id) ?? [], today, jobs.get(c.id) ?? [], rows.get(c.id) ?? [], tech))
}

/** "375 customers, 12 with a pass." or "No customers yet." */
export function customersContext(rows: CustomerRow[]): string {
  if (rows.length === 0) return "No customers yet."
  const withPass = rows.filter((r) => r.passSeason !== undefined).length
  return `${rows.length} ${rows.length === 1 ? "customer" : "customers"}, ${withPass} with a pass.`
}

/** The yard a pass records: the fixtures (and a property no one has filled in) keep zones and the access answer on the pass. */
export function yardFromPass(pass: Pick<Pass, "zones" | "needsCustomerHome" | "accessNote"> | undefined): Yard | undefined {
  if (!pass) return undefined
  return { zones: pass.zones, mustBeHome: Boolean(pass.needsCustomerHome), ...(pass.accessNote ? { accessNote: pass.accessNote } : {}) }
}

/** The customer's card: the one the API sent, else (fixtures) the card on their newest pass. */
export function cardOf(client: Client, passes: Pass[]): ClientCard | undefined {
  if (client.card) return client.card
  // A customer the API sent (it sends their properties) with no card has none: a pass never speaks for them.
  if (client.properties) return undefined
  const mine = passes.filter((p) => p.clientId === client.id && p.cardLast4)
  const pass = mine.find((p) => p.status === "active") ?? mine[0]
  return pass?.cardLast4 ? { last4: pass.cardLast4, ...(pass.cardExpires ? { expires: pass.cardExpires } : {}), ...(pass.cardFailedAt ? { failedAt: pass.cardFailedAt } : {}) } : undefined
}

/** The customer's properties: the rows the API sent, else (fixtures) one built from their newest pass. */
export function propertiesOf(client: Client, passes: Pass[]): Property[] {
  if (client.properties) return client.properties
  const pass = passes.find((p) => p.clientId === client.id && p.status === "active") ?? passes.find((p) => p.clientId === client.id)
  const yard = yardFromPass(pass)
  return yard ? [{ id: `property-${client.id}`, town: client.town, ...(client.address ? { address: client.address } : {}), ...yard }] : []
}

/**
 * What the Property block and the visit's "At the property" say, one line per fact that is set, in the order the crew reads
 * them. The gate code, the access note and the on-site phone go only to someone who may see contact details (a tech does not).
 */
export function propertyLines(yard: Yard | undefined, { canSeeContact }: { canSeeContact: boolean }): string[] {
  if (!yard) return []
  const phone = canSeeContact && yard.contactPhone ? formatPhone(yard.contactPhone) : ""
  const contact = [yard.contactName, phone].filter(Boolean).join(", ")
  return [
    ...(yard.zones ? [`${yard.zones} ${yard.zones === 1 ? "zone" : "zones"}`] : []),
    ...(yard.controller ? [yard.controller] : []),
    ...(yard.backflowLocation ? [`Backflow ${yard.backflowLocation}`] : []),
    ...(canSeeContact && yard.gateCode ? [`Gate code ${yard.gateCode}`] : []),
    ...(yard.mustBeHome ? ["Must be home"] : []),
    ...(canSeeContact && yard.accessNote ? [yard.accessNote] : []),
    ...(contact ? [`Contact ${contact}`] : []),
    ...(yard.notes ? [`Property notes ${yard.notes}`] : []),
  ]
}
