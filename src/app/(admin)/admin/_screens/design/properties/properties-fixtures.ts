import snapshot from "@/lib/admin/fixtures/snapshot.json"
import type { AdminData, Client, Property, Yard } from "@/lib/admin/types"
import { ADDRESS_NEEDED, NO_ADDRESS, hasStreet, streetLine, type PropertyAddress } from "../../address-fields-model"
import { customerPageOf } from "../customer-fixtures"
import type { CustomerPageData } from "../customer-types"
import { jobPageOf } from "../job-fixtures"
import type { JobPageData } from "../job-fixtures"
import { fixtureQuote } from "../quotes/quote-fixtures"
import type { QuoteRecord } from "../quotes/quote-model"

// Sample data for the property prototype (docs/plans/2026-12-30-property-addresses-plan.md): Andrea Dalton with one property, with two, and with none written down yet;
// a job and a quote made from a request that gave no address. Nothing here is read by a live screen.

export interface PropertyRecord {
  id: string
  address: PropertyAddress
  yard: Yard
  /** the visits at it: what a changed address moves, and what it would rewrite */
  visits: { ahead: number; past: number }
}

export type PropertiesStart = "one" | "two" | "missing"

const HOME: PropertyRecord = { id: "pr-home", address: { street: "480 Briggs St", town: "Erie", zip: "80516" }, yard: { zones: 8, controller: "Rachio 3, garage", backflowLocation: "Front yard, green box", gateCode: "4417", mustBeHome: false, accessNote: "Side gate by the garage, dog is friendly." }, visits: { ahead: 3, past: 3 } }
const RENTAL: PropertyRecord = { id: "pr-rental", address: { street: "311 S Public Rd", town: "Lafayette", zip: "80026" }, yard: { zones: 5, mustBeHome: true, contactName: "Sam Ortiz", contactPhone: "(303) 555-0148" }, visits: { ahead: 1, past: 0 } }
const UNKNOWN: PropertyRecord = { id: "pr-unknown", address: NO_ADDRESS, yard: { mustBeHome: false }, visits: { ahead: 0, past: 0 } }

export const propertiesOfStart = (start: PropertiesStart): PropertyRecord[] => structuredClone(start === "one" ? [HOME] : start === "two" ? [HOME, RENTAL] : [UNKNOWN])

/** The customer page's data with these properties: the line under the name, and each job's street once there are two. */
export function customerWith(start: PropertiesStart, properties: readonly PropertyRecord[]): CustomerPageData {
  const page = customerPageOf(start === "missing" ? "nothing-yet" : "pass-holder")
  const since = page.subtitle.split(" · ")[0]!
  const [first] = properties
  const where = properties.length > 1 ? `${properties.length} properties` : hasStreet(first?.address) ? `${first.address.street}, ${first.address.town}` : ADDRESS_NEEDED
  const second = properties.find((p) => p.id === RENTAL.id)
  const jobs = second
    ? [...page.jobs, { id: "j-rental", name: "Sprinkler repair", open: true, sortDay: "2026-11-20", day: { iso: "2026-11-20", label: "Nov 20, 2026", time: "11:00 am", stops: 2 }, who: "Ryan Garner", status: "scheduled" as const, statusLabel: "Scheduled", money: null, at: streetLine(second.address) }]
    : page.jobs
  return { ...page, subtitle: `${since} · ${where}`, jobs: properties.length > 1 ? jobs.map((j) => ({ ...j, at: j.at ?? streetLine(first!.address) })) : jobs }
}

/** The admin data New job reads, holding this one customer and their properties. */
export function adminDataWith(page: CustomerPageData, properties: readonly PropertyRecord[]): AdminData {
  const own = properties.map((p): Property => ({ id: p.id, town: p.address.town || "Erie", ...(hasStreet(p.address) ? { address: p.address.street } : {}), ...p.yard }))
  const client: Client = { ...(snapshot as AdminData).clients[0]!, id: page.id, app: true, firstName: page.firstName, lastName: page.name.split(" ").slice(1).join(" "), email: page.contact.email, phone: "+19705550123", address: own[0]?.address, town: own[0]?.town ?? "Erie", properties: own }
  return { ...(snapshot as AdminData), clients: [client] }
}

const priyasJob = (): JobPageData => {
  const { name, id } = customerPageOf("nothing-yet")
  return { ...jobPageOf("unscheduled"), customer: name, customerId: id, photos: [] }
}

/** A repair made from a request that gave no address: nothing to drive to, so Add address leads and Schedule waits. */
export function jobWithout(): JobPageData {
  const job = priyasJob()
  return { ...job, notice: `${ADDRESS_NEEDED}. Add it to schedule this job.`, where: [["Address", ADDRESS_NEEDED], ["Must be home", "No"]], footer: { ...job.footer, primary: { label: "Add address", onClick: () => undefined }, secondary: [{ label: "Send a message", onClick: () => undefined }] } }
}

/** The same job once the address is in: the page it is today. */
export function jobAt(address: PropertyAddress): JobPageData {
  return { ...priyasJob(), where: [["Address", `${address.street}, ${address.town}`], ["Must be home", "No"]] }
}

/** Dana Cho's priced Draft, from a request with no address. */
export function quoteWithout(): QuoteRecord {
  const q = fixtureQuote("Q-2026-0004")
  return { ...q, street: "", town: "", lines: q.lines.map((l) => ({ ...l, amount: 420 })) }
}
