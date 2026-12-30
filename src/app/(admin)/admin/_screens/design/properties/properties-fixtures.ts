import snapshot from "@/lib/admin/fixtures/snapshot.json"
import type { AdminData, Client } from "@/lib/admin/types"
import { customerPageOf } from "../customer-fixtures"
import type { CustomerPageData } from "../customer-types"
import type { PropertyAt } from "../../customer-properties"

// Sample data for the second property stories (docs/plans/2026-12-30-second-property-plan.md): Andrea Dalton with one property and with two, and a new customer with none.
// Nothing here is read by a live screen.

export type PropertiesStart = "one" | "two" | "none"

const HOME: PropertyAt = { id: "pr-home", address: "480 Briggs St", town: "Erie", zones: 8, controller: "Rachio 3, garage", backflowLocation: "Front yard, green box", gateCode: "4417", mustBeHome: false, accessNote: "Side gate by the garage, dog is friendly.", complete: 3 }
const RENTAL: PropertyAt = { id: "pr-rental", address: "311 S Public Rd", town: "Lafayette", zones: 5, mustBeHome: true, contactName: "Sam Ortiz", contactPhone: "(303) 555-0148", complete: 0 }

export const propertiesOfStart = (start: PropertiesStart): PropertyAt[] => structuredClone(start === "one" ? [HOME] : start === "two" ? [HOME, RENTAL] : [])

/** The customer page's data with these properties: the line under the name, and each job's street once there are two. */
export function customerWith(start: PropertiesStart, properties: readonly PropertyAt[], passes = false): CustomerPageData {
  const page = customerPageOf(start === "none" ? "nothing-yet" : "pass-holder")
  const since = page.subtitle.split(" · ")[0]!
  const [first] = properties
  const where = properties.length > 1 ? `${properties.length} properties` : first ? `${first.address}, ${first.town}` : ""
  const second = properties.find((p) => p.id === RENTAL.id)
  const rental = second && { id: "j-rental", name: "Sprinkler repair", open: true, sortDay: "2026-11-20", day: { iso: "2026-11-20", label: "Nov 20, 2026", time: "11:00 am", stops: 2 }, who: "Ryan Garner", status: "scheduled" as const, statusLabel: "Scheduled", money: null, at: second.address }
  const jobs = [...page.jobs, ...(rental ? [rental] : [])]
  // a Season Pass at each home: the rental's beside the first home's
  if (passes && page.area.kind === "pass" && second) {
    const rentalPass = { ...page.area.pass, id: "j-rental-pass", number: "TH-2027-0021", town: second.town, zones: second.zones ?? 5, at: `${second.address}, ${second.town}` }
    page.area = { ...page.area, pass: { ...page.area.pass, at: `${first!.address}, ${first!.town}` }, others: [{ jobId: rentalPass.id, pass: rentalPass, facts: [["Town", second.town], ["Zones", String(second.zones)]], card: page.area.card }] }
    page.band = { ...page.band, pass: { ...page.band.pass, sub: `${page.area.pass.number}, ${rentalPass.number}, active` } }
  }
  return { ...page, properties: [...properties], subtitle: [since, where].filter(Boolean).join(" · "), jobs: properties.length > 1 ? jobs.map((j) => ({ ...j, at: j.at ?? first!.address })) : jobs }
}

/** The admin data New job reads, holding this one customer and their properties. */
export function adminDataWith(page: CustomerPageData, properties: readonly PropertyAt[]): AdminData {
  const [first] = properties
  const client: Client = { ...(snapshot as AdminData).clients[0]!, id: page.id, app: true, firstName: page.firstName, lastName: page.name.split(" ").slice(1).join(" "), email: page.contact.email, phone: "+19705550123", address: first?.address, town: first?.town ?? "Erie", properties: [...properties] }
  return { ...(snapshot as AdminData), clients: [client] }
}
