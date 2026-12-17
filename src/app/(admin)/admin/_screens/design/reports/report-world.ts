import { INVOICE_ROWS, TODAY as INVOICE_TODAY, type InvoiceListRow } from "../invoice-fixtures"
import type { RevenueFacts } from "@/lib/reports/revenue-facts"
import type { UnpaidItem } from "./aging"
import type { WorkVisit } from "@/lib/reports/work-facts"
import { TOWNS } from "./report-list"
import { QUOTE_SPECS } from "./report-quotes-world"

// The ONE sample world every Reports prototype page reads (Dec 16 2026; Storybook only, nothing is fetched). Today is Thursday, Nov 12, 2026, the
// day the Invoices fixtures use, and the five invoices that are out there are out here too. The app's own records start Apr 1, 2026; every month
// before that is Jobber's history, held as month totals by invoice date and nothing finer. Prices are the catalogue's: spring turn-on and
// mid-season inspection $145 up to 8 zones, fall blowout $95 up to 6, $10 a zone after, repair $145 an hour, a Rachio install $350 or $420.
// The rows are made by a seeded generator, so they are the same on every run; the people who have not paid are written by hand below.

export const TODAY = INVOICE_TODAY
/** the first day the app has its own payments and visits (the sample world's first payment is that day or after; the facts say this day) */
export const APP_START = "2026-04-01"
export { TOWNS }
export type Town = (typeof TOWNS)[number]
export type ServiceKey = "turn-on" | "inspection" | "blowout" | "repair" | "rachio-install" | "install"
export const SERVICE_ORDER: readonly ServiceKey[] = ["turn-on", "inspection", "blowout", "repair", "rachio-install", "install"]
/** the line names of `src/lib/jobs/lines.ts` */
export const SERVICE_NAME: Record<ServiceKey, string> = { "turn-on": "Spring turn-on", inspection: "Mid-season inspection", blowout: "Fall blowout", repair: "Repair", "rachio-install": "Rachio controller install", install: "Installation" }
export type Method = "card" | "check" | "venmo" | "cash"

export interface WorldCustomer { id: string; name: string; street: string; town: Town; zones: number }
export interface WorldVisit { id: string; day: string; customer: WorldCustomer; service: ServiceKey; amount: number; pass: boolean; who: string; jobId: string }
/** money counts the day it is paid; a refund is a negative row on the day it went back */
export interface WorldPayment { id: string; paidOn: string; amount: number; method: Method; visitId: string }
export interface WorldPass { id: string; number: string; season: 2026 | 2027; customer: WorldCustomer; soldOn: string; inspection: boolean; canceledOn?: string; cardFailed?: boolean; visitsDone: number; visitsTotal: number; committed: number; collected: number; from: "new" | "carried-on"; next?: "carried-on" | "waiting" | "canceled" }
/** an unpaid thing as the sample world makes it: the service by key and the town one of the six; `World.unpaid` holds them as the report reads them (`UnpaidItem`, the service by name) */
interface WorldUnpaid extends Omit<UnpaidItem, "service" | "town" | "invoice"> { town: Town; service: ServiceKey; invoice?: { id: string; number: string; sentOn: string; dueOn: string; remindedToday?: boolean } }

const FIRST = ["Andrea", "Ben", "Cassie", "Derek", "Elena", "Frank", "Gina", "Hugo", "Iris", "Jon", "Kara", "Luis", "Maya", "Nate", "Olive", "Pete", "Quinn", "Rosa", "Seth", "Tara"]
const LAST = ["Dalton", "Reyes", "Novak", "Hale", "Ito", "Marsh", "Keane", "Vance", "Lowe", "Brandt", "Soto", "Finch", "Ames", "Coyle", "Rowe", "Pruitt", "Lang", "Stone", "Webb", "Yates", "Doyle", "Nash", "Pike"]
const STREETS = ["Briggs St", "Cheesman St", "Kattell St", "Holbrook St", "Meadow Ln", "Sunset Dr", "Collyer St", "Emery St", "Baseline Rd", "Jay Rd", "Lark Ct", "Sage Way"]
/** thirty of a hundred customers are in Erie, and so on down */
const TOWN_WEIGHTS: readonly [Town, number][] = [["Erie", 30], ["Longmont", 20], ["Lafayette", 15], ["Louisville", 12], ["Broomfield", 13], ["Firestone", 10]]

function mulberry(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const iso = (d: Date) => d.toISOString().slice(0, 10)
/** a calendar day `n` days after `day`; with `workday` a weekend day moves to the Monday after */
export function addDays(day: string, n: number, workday = false): string {
  const d = new Date(`${day}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  if (workday && d.getUTCDay() === 6) d.setUTCDate(d.getUTCDate() + 2)
  if (workday && d.getUTCDay() === 0) d.setUTCDate(d.getUTCDate() + 1)
  return iso(d)
}
export const visitPrice = (service: "turn-on" | "inspection" | "blowout", zones: number) => (service === "blowout" ? 95 + Math.max(0, zones - 6) * 10 : 145 + Math.max(0, zones - 8) * 10)

const TOWN_OF: Record<string, Town> = { "Reese Holloway": "Erie", "Joe Alvarez": "Longmont", "Marcus Bell": "Lafayette", "Lena Park": "Louisville", "Greg Olsen": "Erie" }
const serviceOf = (jobName: string): ServiceKey => (jobName === "Fall blowout" ? "blowout" : "repair")
/** the people who have not paid: the five invoices the Invoices list has out, three older ones, and two finished jobs nobody has invoiced */
const OPEN_INVOICES: WorldUnpaid[] = [
  ...INVOICE_ROWS.filter((r) => r.balance > 0).map((r): WorldUnpaid => ({ id: r.id, customer: r.customer, street: r.street, town: TOWN_OF[r.customer] ?? "Erie", service: serviceOf(r.jobName), amount: r.balance, completedOn: addDays(r.sentOn, -1), invoice: { id: r.id, number: r.number, sentOn: r.sentOn, dueOn: r.dueOn, remindedToday: r.remindedToday }, jobId: r.jobId })),
  { id: "i23", customer: "Carl Dunn", street: "77 Prairie Way", town: "Longmont", service: "rachio-install", amount: 350, completedOn: "2026-09-30", invoice: { id: "i23", number: "INV-2026-0023", sentOn: "2026-10-01", dueOn: "2026-10-15" }, jobId: "j-i23" },
  { id: "i19", customer: "Hal Brooks", street: "208 Quail Rd", town: "Broomfield", service: "repair", amount: 290, completedOn: "2026-09-18", invoice: { id: "i19", number: "INV-2026-0019", sentOn: "2026-09-21", dueOn: "2026-10-05" }, jobId: "j-i19" },
  { id: "i11", customer: "Nora Whitfield", street: "16 Summit Ave", town: "Firestone", service: "repair", amount: 145, completedOn: "2026-08-12", invoice: { id: "i11", number: "INV-2026-0011", sentOn: "2026-08-14", dueOn: "2026-08-28" }, jobId: "j-i11" },
  { id: "u1", customer: "Tessa Monroe", street: "12 Willow Bend", town: "Erie", service: "blowout", amount: 95, completedOn: "2026-11-10", jobId: "j-u1" },
  { id: "u2", customer: "Owen Fischer", street: "340 Ridge Rd", town: "Lafayette", service: "repair", amount: 145, completedOn: "2026-11-11", jobId: "j-u2" },
]

export interface World { customers: WorldCustomer[]; visits: WorldVisit[]; payments: WorldPayment[]; passes: WorldPass[]; unpaid: UnpaidItem[] }

/** the pass holders of 2026 are the first 28 customers; 22 and 23 canceled after the turn-on, 26 and 27 still have the blowout ahead, 19's card failed on the blowout */
const PASS_2026 = 28
const CANCELED = [22, 23]
const WAITING = [26, 27]
const CARD_FAILED = 19
const NEW_2027: readonly [number, string][] = [[30, "2026-11-02"], [31, "2026-11-05"], [36, "2026-11-10"]]
const RACHIO: readonly [number, string][] = [[33, "2026-06-09"], [41, "2026-07-14"], [52, "2026-08-04"]]

function build(): World {
  const rnd = mulberry(20261112)
  const pick = (n: number) => Math.floor(rnd() * n)
  const customers: WorldCustomer[] = Array.from({ length: 60 }, (_, i) => {
    let roll = pick(100)
    const town = (TOWN_WEIGHTS.find(([, w]) => (roll -= w) < 0) ?? TOWN_WEIGHTS[0]!)[0]
    return { id: `rc${i}`, name: `${FIRST[i % FIRST.length]} ${LAST[(i * 7 + 3) % LAST.length]}`, street: `${100 + pick(880)} ${STREETS[(i * 5) % STREETS.length]}`, town, zones: 4 + pick(9) }
  })
  const visits: WorldVisit[] = []
  const payments: WorldPayment[] = []
  const unpaid: WorldUnpaid[] = [...OPEN_INVOICES]
  const pay = (v: WorldVisit, quoted: boolean) => {
    const roll = rnd()
    // quoted work (an installation, a larger repair) is paid by check
    const method: Method = quoted ? "check" : v.pass || roll < 0.55 ? "card" : roll < 0.75 ? "check" : roll < 0.9 ? "venmo" : "cash"
    const paidOn = addDays(v.day, method === "card" ? 0 : pick(13))
    payments.push({ id: `p-${v.id}`, paidOn: paidOn > TODAY ? v.day : paidOn, amount: v.amount, method: paidOn > TODAY ? "card" : method, visitId: v.id })
  }
  const add = (c: WorldCustomer, service: ServiceKey, day: string, amount: number, pass: boolean, paid = true, quoted = false) => {
    if (day > TODAY) return null
    const v: WorldVisit = { id: `v${visits.length}`, day, customer: c, service, amount, pass, who: pick(3) === 0 ? "Aaron Lee" : "Ryan Garner", jobId: `rj${visits.length}` }
    visits.push(v)
    if (paid) pay(v, quoted)
    return v
  }
  customers.forEach((c, i) => {
    const pass = i < PASS_2026
    const inspection = pass && i % 5 === 0
    if (pass || rnd() < 0.45) add(c, "turn-on", addDays("2026-04-15", pick(46), true), visitPrice("turn-on", c.zones), pass)
    if (inspection || rnd() < 0.05) add(c, "inspection", addDays("2026-07-06", pick(25), true), visitPrice("inspection", c.zones), pass)
    const repairs = rnd() < 0.5 ? (rnd() < 0.2 ? 2 : 1) : 0
    for (let n = 0; n < repairs; n++) add(c, "repair", addDays("2026-05-04", pick(170), true), 145 * (rnd() < 0.25 ? 2 : 1), false)
    if (pass && !CANCELED.includes(i) && !WAITING.includes(i)) {
      const v = add(c, "blowout", addDays("2026-10-01", pick(34), true), visitPrice("blowout", c.zones), true, i !== CARD_FAILED)
      if (v && i === CARD_FAILED) unpaid.push({ id: v.id, customer: c.name, street: c.street, town: c.town, service: "blowout", amount: v.amount, completedOn: v.day, jobId: `pass-2026-${i}`, cardFailed: true })
    } else if (!pass && rnd() < 0.6) add(c, "blowout", addDays("2026-10-01", pick(41), true), visitPrice("blowout", c.zones), false)
  })
  for (const [i, day] of RACHIO) add(customers[i]!, "rachio-install", day, customers[i]!.zones <= 8 ? 350 : 420, false)
  // an approved quote is complete work nine days after the customer said yes
  for (const quote of QUOTE_SPECS) if (quote.outcome === "approved" && quote.decidedOn) add(customers[quote.customer]!, quote.service, addDays(quote.decidedOn, 9, true), quote.total, false, true, true)
  // the work behind each unpaid invoice and job is complete work too; it has no payment
  for (const u of OPEN_INVOICES) visits.push({ id: `v-${u.id}`, day: u.completedOn, customer: { id: `c-${u.id}`, name: u.customer, street: u.street, town: u.town, zones: 6 }, service: u.service, amount: u.amount, pass: false, who: "Ryan Garner", jobId: u.jobId })
  // two refunds: a repair that was redone and a blowout paid twice
  const serviceOfPayment = (p: WorldPayment) => visits.find((v) => v.id === p.visitId)?.service
  for (const [service, from, on] of [["repair", "2026-07-01", "2026-07-21"], ["blowout", "2026-10-12", "2026-10-26"]] as const) {
    const p = payments.find((x) => x.paidOn >= from && x.paidOn < on && serviceOfPayment(x) === service && !visits.find((v) => v.id === x.visitId)?.pass)
    if (p) payments.push({ id: `r-${p.id}`, paidOn: on, amount: -p.amount, method: p.method, visitId: p.visitId })
  }
  visits.sort((a, b) => a.day.localeCompare(b.day))
  payments.sort((a, b) => a.paidOn.localeCompare(b.paidOn))
  return { customers, visits, payments, passes: passesOf(customers, visits, payments), unpaid: unpaid.map((u) => ({ ...u, service: SERVICE_NAME[u.service] })) }
}

function passesOf(customers: WorldCustomer[], visits: WorldVisit[], payments: WorldPayment[]): WorldPass[] {
  const out: WorldPass[] = []
  const paidFor = (id: string) => payments.filter((p) => p.visitId === id).reduce((n, p) => n + p.amount, 0)
  const next2027 = () => `TH-2027-${String(out.filter((p) => p.season === 2027).length + 1).padStart(4, "0")}`
  for (let i = 0; i < PASS_2026; i++) {
    const c = customers[i]!
    const inspection = i % 5 === 0
    const mine = visits.filter((v) => v.customer.id === c.id && v.pass)
    const canceled = CANCELED.includes(i)
    const waiting = WAITING.includes(i)
    const full = visitPrice("turn-on", c.zones) + visitPrice("blowout", c.zones) + (inspection ? visitPrice("inspection", c.zones) : 0)
    out.push({ id: `pass-2026-${i}`, number: `TH-2026-${String(i + 1).padStart(4, "0")}`, season: 2026, customer: c, soldOn: addDays("2026-03-02", i), inspection, ...(canceled ? { canceledOn: "2026-08-19" } : {}), ...(i === CARD_FAILED ? { cardFailed: true } : {}), visitsDone: mine.length, visitsTotal: canceled ? mine.length : 2 + (inspection ? 1 : 0), committed: canceled ? mine.reduce((n, v) => n + v.amount, 0) : full, collected: mine.reduce((n, v) => n + paidFor(v.id), 0), from: "new", next: canceled ? "canceled" : waiting ? "waiting" : "carried-on" })
    if (!canceled && !waiting) out.push({ id: `pass-2027-${i}`, number: next2027(), season: 2027, customer: c, soldOn: mine.at(-1)?.day ?? TODAY, inspection, visitsDone: 0, visitsTotal: 2 + (inspection ? 1 : 0), committed: full, collected: 0, from: "carried-on" })
  }
  for (const [i, soldOn] of NEW_2027) {
    const c = customers[i]!
    out.push({ id: `pass-2027-${i}`, number: next2027(), season: 2027, customer: c, soldOn, inspection: false, visitsDone: 0, visitsTotal: 2, committed: visitPrice("turn-on", c.zones) + visitPrice("blowout", c.zones), collected: 0, from: "new" })
  }
  return out
}

export const WORLD: World = build()
/** the sample world's complete visits as the Products and services report reads them (`reports.productsAndServices`): the service by its line name, the town, the amount */
export const WORLD_WORK: WorkVisit[] = WORLD.visits.map((v) => ({ id: v.id, day: v.day, service: SERVICE_NAME[v.service], town: v.customer.town, amount: v.amount, pass: v.pass }))
/** the sample world as the Revenue report and the home read it: its payments, Jobber's months and the app's first day */

/** Jobber's history: month totals by invoice date, Dec 2024 to Mar 2026. Nothing finer exists, so it has no weeks and no way it was paid. */
export const JOBBER_MONTHS: Record<string, number> = {
  "2024-12": 580, "2025-01": 0, "2025-02": 290, "2025-03": 1450, "2025-04": 2465, "2025-05": 5510, "2025-06": 6670, "2025-07": 5800, "2025-08": 5945, "2025-09": 3480, "2025-10": 4785, "2025-11": 3335,
  "2025-12": 870, "2026-01": 0, "2026-02": 435, "2026-03": 2030,
}

/** the sample world as the Revenue report and the home read it: its payments, Jobber's months and the app's first day */
export const WORLD_REVENUE: RevenueFacts = { payments: WORLD.payments, jobber: JOBBER_MONTHS, appStart: APP_START }

/** the unpaid invoices as the Invoices list's rows, so the rail's count of past due invoices is the report's */
export const WORLD_INVOICE_ROWS: InvoiceListRow[] = WORLD.unpaid.filter((u) => u.invoice).map((u) => ({ id: u.invoice!.id, number: u.invoice!.number, customerId: `c-${u.id}`, customer: u.customer, street: u.street, jobId: u.jobId, jobName: u.service, amount: u.amount, balance: u.amount, sentOn: u.invoice!.sentOn ?? u.completedOn, dueOn: u.invoice!.dueOn, status: u.invoice!.dueOn < TODAY ? "past-due" : "sent", who: "Ryan Garner", remindedToday: u.invoice!.remindedToday }))
