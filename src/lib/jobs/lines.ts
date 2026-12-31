// What a job is made of: one line per sold thing, copied from the service at
// the sale so a later catalogue edit never rewrites an old job. Pure: the
// writers (checkout, the office pass sale, New visit) build lines here and
// insert them beside the visits; migration 0014 backfills the same names.
import { passVisits, visitPrice as passVisitPrice, type SeasonPassVisit } from "@/lib/season-pass"
import { serviceFor, SERVICE_LIST, type ServiceDef, type ServiceKind } from "@/lib/services"
import { jobSubtotal, jobTax, type TaxLine, type TaxRule } from "./tax"

export { jobSubtotal, jobTax, lineTax, visitTax, type TaxRule } from "./tax"

/** A line as the writers build it and the readers total it; the row adds its ids. */
export interface Line {
  name: string
  /** what the visit includes, from the service at the sale */
  description?: string | null
  quantity: number
  /** whole dollars */
  unitPrice: number
  taxable: boolean
  /** the catalogue service the line was priced from, when one fits */
  serviceKey?: string
  /** the visit the line is invoiced after; the writer attaches the visit id once the visit row exists */
  visitKind?: ServiceKind
  cancelledAt?: Date | null
}

/** The line names the backfill uses for the same kinds, plus the one banded kind whose catalogue name carries a band; the rest take the catalogue name. */
export const LINE_NAMES: Partial<Record<ServiceKind, string>> = {
  "turn-on": "Spring turn-on",
  inspection: "Mid-season inspection",
  blowout: "Fall blowout",
  repair: "Sprinkler repair",
  install: "Installation",
  "rachio-install": "Rachio controller install",
  other: "Other",
}

/**
 * The name a line takes from the service it is sold from: the kind's own line name ("Repair", "Spring turn-on"), else the service's name. A service of kind
 * "other" (one added in Settings, Services: the kind with no name of its own) is always its own name, never "Other".
 */
export const lineNameOf = (service: { kind: string; name: string }): string => (service.kind === "other" ? service.name : (LINE_NAMES[service.kind as ServiceKind] ?? service.name))

/** A catalogue name with its zone band taken off: "Spring turn-on & system check, up to 8 zones" is "Spring turn-on & system check". The bands are prices, not names. */
export const withoutBand = (name: string): string => name.replace(/,\s*(?:up to \d+|\d+ to \d+) zones$/i, "")

const unbanded = (s: ServiceDef) => s.minZones === undefined && s.maxZones === undefined

/**
 * The catalogue entry a line is priced from: the band that fits the zones, else, for a kind with no zone bands (repair, install,
 * consult, aeration, lights), its one entry, the offered one before a quoted one. A kind sold by band (turn-on, inspection,
 * blowout, rachio-install) needs the zones: with none, or with zones no band fits, the line has no service and no description.
 */
function catalogue(kind: ServiceKind, zones: number | undefined): ServiceDef | undefined {
  const fit = zones === undefined ? undefined : serviceFor(kind, zones)
  return fit ?? SERVICE_LIST.find((s) => s.kind === kind && unbanded(s) && !s.quoteOnly) ?? SERVICE_LIST.find((s) => s.kind === kind && unbanded(s))
}

function lineForVisit(visit: SeasonPassVisit, zones: number): Line {
  const service = catalogue(visit.key, zones)
  return { name: LINE_NAMES[visit.key]!, description: service?.description, quantity: 1, unitPrice: passVisitPrice(visit, zones), taxable: false, serviceKey: service?.key, visitKind: visit.key }
}

/** The lines of the pass visits given (the ones on sale, or the July add-on alone), in the order given, priced per zone from `season-pass.ts`, never taxed. */
export function linesForPassVisits(visits: readonly SeasonPassVisit[], zones: number): Line[] {
  return visits.map((visit) => lineForVisit(visit, zones))
}

/** The lines of a whole Season Pass: one per visit, in season order. `visits` are the visits priced from the service rows (`loadPassVisits`); the defaults when left out (tests). */
export function linesForPass(zones: number, inspection: boolean, visits?: readonly SeasonPassVisit[]): Line[] {
  return linesForPassVisits(passVisits(inspection, visits), zones)
}

/** One line for a visit of a kind at a price: Repair, Installation, the pass visit names, or the catalogue name. Zones are needed for a banded kind to find its service (see `catalogue`). */
export function lineForVisitKind(kind: ServiceKind, price: number, zones?: number): Line {
  const service = catalogue(kind, zones)
  return { name: LINE_NAMES[kind] ?? service?.name ?? "Other", description: service?.description, quantity: 1, unitPrice: price, taxable: false, serviceKey: service?.key, visitKind: kind }
}

/** The fixed price of a kind's one service with no zones (a repair visit), or undefined for a banded kind or one with no service. */
export function defaultVisitPrice(kind: ServiceKind): number | undefined {
  const service = catalogue(kind, undefined)
  return service && service.includedZones === undefined ? service.price : undefined
}

/** What the line adds to the job: quantity times the unit price, nothing once canceled. */
export function lineTotal(line: Pick<Line, "quantity" | "unitPrice" | "cancelledAt">): number {
  return line.cancelledAt ? 0 : line.quantity * line.unitPrice
}

/** The lines `jobTotal` and `visitPrice` read: what a line costs, and whether it is taxed. */
export type PricedLine = TaxLine

/** What the job comes to with its sales tax, cancelled lines left out; `jobSubtotal` is the same before tax. The rule is required so no caller forgets it. */
export function jobTotal(lines: readonly PricedLine[], rule: TaxRule): number {
  return jobSubtotal(lines) + jobTax(lines, rule)
}

/**
 * What a visit costs: `jobTotal` (with tax) of its own non-cancelled lines (the lines whose `visitId` is the visit, which the
 * caller picks out with `linesOfVisit`). A visit with no line costs nothing; the visit has no price column of its own.
 */
export function visitPrice(lines: readonly PricedLine[], rule: TaxRule): number {
  return jobTotal(lines, rule)
}

/** The lines invoiced after one visit, picked out of a job's lines. */
export function linesOfVisit<T extends { visitId?: string | null }>(lines: readonly T[], visitId: string): T[] {
  return lines.filter((l) => l.visitId === visitId)
}
