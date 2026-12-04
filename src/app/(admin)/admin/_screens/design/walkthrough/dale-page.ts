import type { CustomerPageData } from "../customer-types"

// Dale Whitaker's customer page is the generic "two seasons" fixture; the world gives him six zones and the catalogue's prices for them (Dec 4 2026, round 4: his Property card said 8 zones, his pass $210, a $95 and a $115 payment on Apr 14 and Oct 14, while his pass page and the Jobs list said six zones, $240, and Apr 28 and Oct 12).
const PAID: Record<string, [string, string, string]> = { "p-a": ["Apr 28", "2026-04-28", "$145"], "p-b": ["Oct 12", "2026-10-12", "$95"] }

export function daleAtSixZones(page: CustomerPageData): CustomerPageData {
  const six = { ...page, property: page.property.map((f) => (f[0] === "Zones" ? ["Zones", "6"] : f)) as typeof page.property }
  const fixed = JSON.parse(JSON.stringify(six).replaceAll("$210", "$240")) as CustomerPageData
  return {
    ...fixed,
    jobs: fixed.jobs.map((j) => (j.id === "p2026" && j.day ? { ...j, sortDay: "2026-10-12", day: { ...j.day, iso: "2026-10-12", label: "Oct 12, 2026" } } : j)),
    billing: { ...fixed.billing, payments: fixed.billing.payments.map((p) => (PAID[p.id] ? { ...p, date: PAID[p.id]![0], sortDay: PAID[p.id]![1], amount: PAID[p.id]![2] } : p)) },
  }
}
