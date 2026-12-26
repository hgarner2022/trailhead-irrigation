// The ONE reader of work done, for the Products and services report (`reports.productsAndServices`). Pure: the complete visits and their lines
// come in. A visit counts on the day it was complete, at the price of its own non-canceled lines with their sales tax (`visitPrice`, the rule
// `VisitOut.amount` reads, so the report and every visit screen say the same dollars), paid or not. Its service is the line-name convention
// (`LINE_NAMES`: "Repair", "Spring turn-on", "Fall blowout"), so the zone bands of one service are one row; a kind with no line name takes its
// catalogue service's name with the band taken off, else "Other".
import { LINE_NAMES, visitPrice, type PricedLine } from "@/lib/jobs/lines"
import type { TaxRule } from "@/lib/jobs/tax"
import type { ServiceKind } from "@/lib/services"

/** one complete visit as the report counts it */
export interface WorkVisit {
  id: string
  /** the Mountain day it was complete */
  day: string
  /** "Repair", "Spring turn-on", "Fall blowout" */
  service: string
  town: string
  /** whole dollars: its own non-canceled lines with their sales tax */
  amount: number
  /** its job is a Season Pass */
  pass: boolean
}

export interface WorkFacts {
  /** every complete visit, oldest first */
  visits: WorkVisit[]
  /** the day of the first complete visit; null while there is none */
  firstDay: string | null
}

export interface WorkVisitRow {
  id: string
  kind: string
  completedOn: string | null
  scheduledOn: string | null
  /** the catalogue name of the visit's service, "Spring turn-on, up to 8 zones" */
  serviceName: string | null
  town: string
  /** the job's season: set for a Season Pass */
  season: number | null
}
export interface WorkLineRow extends PricedLine {
  visitId: string | null
}

const BAND = /,\s*(?:up to \d+|\d+ to \d+) zones$/i

/** The service a visit is counted under. */
export const workServiceName = (kind: string, serviceName: string | null): string => (kind === "other" && serviceName ? serviceName : (LINE_NAMES[kind as ServiceKind] ?? (serviceName ? serviceName.replace(BAND, "") : "Other")))

export function workFacts(i: { visits: readonly WorkVisitRow[]; lines: readonly WorkLineRow[]; rule: TaxRule }): WorkFacts {
  const byVisit = new Map<string, WorkLineRow[]>()
  for (const l of i.lines) if (l.visitId) byVisit.set(l.visitId, [...(byVisit.get(l.visitId) ?? []), l])
  const visits: WorkVisit[] = []
  for (const v of i.visits) {
    const day = v.completedOn ?? v.scheduledOn
    if (!day) continue
    visits.push({ id: v.id, day, service: workServiceName(v.kind, v.serviceName), town: v.town, amount: visitPrice(byVisit.get(v.id) ?? [], i.rule), pass: v.season !== null })
  }
  visits.sort((a, b) => a.day.localeCompare(b.day) || a.id.localeCompare(b.id))
  return { visits, firstDay: visits[0]?.day ?? null }
}
