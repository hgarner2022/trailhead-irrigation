import type { GridJob, GridStage, GridStatus, BillingState } from "../JobsGridDesign"
import { type JobPageData, type JobState, jobPageOf } from "../job-fixtures"
import { FALL, SPRING, passPageFromTrips, passPageOf, returnTripOf, tripOf, type MultiTripData, type PassState } from "../trip-fixtures"
import type { PageCustomer } from "../JobPageTrips"
import { jobGridRow } from "../quotes/quote-grid"
import { walkQuotes } from "../quotes/quote-store"
import { clearWorldCustomers, worldCustomer } from "./world-customers"
import type { InvoiceListRow } from "../invoice-fixtures"
import { alignJobPage } from "./job-align"
import { WEEK_TODAY, WEEK_VISITS, weekDayShort, weekFacts, weekNext, weekVisitOf } from "./week-visits"

// The Schedule's calendar is the one place a visit's day, time and person live in the walkthrough: while it is open (`bindLive`, called by walk-schedule.ts once its store exists) the Jobs grid's
// Next and Who, the customer page's next visit and the job page's Day, Time and Who are read from it, so a move on the Schedule changes all four. Without it (a test, a story with no calendar)
// the rows are the world's own.
export interface LiveVisit { day: string | null; personName: string; start: number | null; done: boolean }
let live: ((id: string) => LiveVisit | undefined) | null = null
export const bindLive = (read: ((id: string) => LiveVisit | undefined) | null) => void (live = read)
/** The invoice of a job, bound by data.ts once INVOICES exists (data.ts imports this file, so this file cannot import it). */
let invoiceOfJob: (jobId: string) => InvoiceListRow | undefined = () => undefined
export const bindInvoices = (read: (jobId: string) => InvoiceListRow | undefined) => void (invoiceOfJob = read)
export const liveOf = (id: string): LiveVisit | undefined => live?.(id)

/** A row as the calendar has it: Unscheduled with no person, or its day (Today, or "Wed, Nov 18") and who has it, with the stage that day gives; done and canceled rows stay as they are. */
function withLive(r: GridJob): GridJob {
  const v = live?.(r.id)
  if (!v || r.stage === "done" || r.stage === "cancelled" || v.done) return r
  if (v.day === null) return { ...r, next: "Unscheduled", who: NOONE }
  const stage: GridStage = r.stage === "unscheduled" || r.stage === "scheduled" || r.stage === "today" || r.stage === "late" ? (v.day === WEEK_TODAY ? "today" : v.day < WEEK_TODAY ? "late" : "scheduled") : r.stage
  return { ...r, stage, next: v.day === WEEK_TODAY ? "Today" : weekDayShort(v.day), who: v.personName }
}
import { money } from "@/lib/admin/format"
import { passService } from "@/lib/admin/record-title"

// The walkthrough's jobs (see data.ts for the world): the Jobs grid's rows and the page each one opens.

// Andrea, Marcus and Dale are the three with full histories; Priya, Hal, Ivy and Gus are the four of the customer-status design (New, Active by a job
// 20 months ago with a past-due invoice, Past customer marked Do not service, Archived), so the Customers list shows every status.
export const REAL_CUSTOMERS = ["andrea", "marcus", "dale", "priya", "hal", "ivy", "gus"] as const
export type RealCustomer = (typeof REAL_CUSTOMERS)[number]
const slug = (name: string) => name.toLowerCase().replace(/[^a-z]+/g, "-").replace(/^-|-$/g, "")
const REAL_NAMES: Record<string, RealCustomer> = { "Andrea Dalton": "andrea", "Marcus Bell": "marcus", "Dale Whitaker": "dale", "Priya Nair": "priya", "Hal Reed": "hal", "Ivy Lund": "ivy", "Gus Pratt": "gus" }
export const customerIdOf = (name: string) => REAL_NAMES[name] ?? `other-${slug(name)}`
export const isRealCustomer = (id: string): id is RealCustomer => (REAL_CUSTOMERS as readonly string[]).includes(id)

// ---------------------------------------------------------------------------------------------------------------- jobs

const RYAN = "Ryan Garner"
const AARON = "Aaron Lee"
const NOONE = "No one yet"
const g = (id: string, name: string, service: string, title: string, property: string, stage: GridStatus, visits: string, total: number, billingState: BillingState | null, billing: string, next: string, who: string, season = ""): GridJob => ({ id, name, service, title, property, stage, visits, total, billingState, billing, next, who, season })

const BASE_ROWS: GridJob[] = [
  // Andrea Dalton as the customer walkthrough knows her: one paid repair on Tue Nov 3 and no Season Pass (the pass showcase is Dale Whitaker's)
  g("andrea-repair", "Andrea Dalton", "Sprinkler repair", "Sprinkler repair", "480 Briggs St, Erie", "done", "1 of 1 complete", 145, "paid", "Paid, card", "None", RYAN, "2026"),
  // the job the flow walks, from Unscheduled to billed
  g("flow-repair", "Ana Ruiz", "Sprinkler repair", "Sprinkler repair", "9 Laurel St, Louisville", "unscheduled", "0 of 1 complete", 145, null, "", "Unscheduled", NOONE),
  // Ana Ruiz's repair of Nov 4: done, the invoice is out
  g("ana-repair-earlier", "Ana Ruiz", "Sprinkler repair", "Sprinkler repair", "9 Laurel St, Louisville", "done", "1 of 1 complete", 145, "bill-sent", "Invoice sent, due Nov 19", "None", AARON, "2026"),
  g("marcus-repair", "Marcus Bell", "Sprinkler repair", "Sprinkler repair", "91 Main St, Longmont", "done", "1 of 1 complete", 145, "overdue", "Past due since Nov 6", "None", RYAN, "2026"),
  g("dale-pass-2027", "Dale Whitaker", "Season Pass", "Season Pass TH-2027-0011", "212 Main St, Lafayette", "scheduled", "0 of 2 complete", 240, null, "", "Mon, May 3", RYAN, "2027"),
  g("dale-pass-2026", "Dale Whitaker", "Season Pass", "Season Pass TH-2026-0003", "212 Main St, Lafayette", "done", "2 of 2 complete", 240, "paid", "Paid, card", "None", RYAN, "2026"),
  g("g-reese", "Reese Holloway", "Fall blowout", "Fall blowout", "51 Shadow Ln, Firestone", "done", "1 of 1 complete", 95, "overdue", "Past due since Nov 11", "None", RYAN, "2026"),
  g("g-joe", "Joe Alvarez", "Sprinkler repair", "Sprinkler repair", "22 Pine St, Louisville", "done", "1 of 1 complete", 145, "overdue", "Past due since Nov 6", "None", AARON),
  g("g-lena", "Lena Park", "Sprinkler repair", "Sprinkler repair", "7 Oak Ct, Lafayette", "done", "1 of 1 complete", 145, "bill-sent", "Invoice sent, due Nov 19", "None", RYAN),
  g("g-greg", "Greg Olsen", "Fall blowout", "Fall blowout", "5 Birch Ln, Erie", "done", "1 of 1 complete", 115, "bill-sent", "Invoice sent, due Nov 24", "None", AARON),
  g("g-sam", "Sam Ortiz", "Sprinkler repair", "Sprinkler repair", "14 Aspen Dr, Firestone", "done", "1 of 1 complete", 145, "paid", "Paid, card", "None", RYAN, "2026"),
  g("g-dana", "Dana Cho", "Fall blowout", "Fall blowout", "18 Cedar Way, Erie", "done", "1 of 1 complete", 115, "paid", "Paid, card", "None", RYAN, "2026"),
  g("g-priya", "Priya Shah", "Sprinkler repair", "Sprinkler repair", "330 Elm Dr, Lafayette", "done", "1 of 1 complete", 145, "paid", "Paid, check", "None", AARON),
  g("g-tom", "Tom Becker", "Sprinkler repair", "Sprinkler repair", "600 Hill Rd, Broomfield", "cancelled", "0 of 1 complete", 145, null, "", "None", NOONE),
  g("g-lena-lights", "Lena Park", "Christmas lights", "Christmas lights", "7 Oak Ct, Lafayette", "unscheduled", "0 of 1 complete", 600, null, "", "Unscheduled", NOONE),
  g("hal-turn-on", "Hal Reed", "Spring turn-on", "Spring turn-on", "41 Cottonwood Dr, Erie", "done", "1 of 1 complete", 145, "overdue", "Past due since May 4", "None", RYAN, "2026"),
  g("ivy-repair", "Ivy Lund", "Sprinkler repair", "Sprinkler repair", "9 Meadow Ln, Louisville", "done", "1 of 1 complete", 145, "paid", "Paid, check", "None", RYAN, "2024"),
  g("gus-blowout", "Gus Pratt", "Fall blowout", "Fall blowout", "70 Ridge Rd, Lafayette", "done", "1 of 1 complete", 95, "paid", "Paid, card", "None", RYAN, "2023"),
  // the job made from Nora Quinn's approved quote (Nov 22 2026: a job exists only once its quote is approved); its stage, total and billing are read again from the quote store by `allRows`
  g("qj-0005", "Nora Quinn", "Christmas lights", "Christmas lights", "12 Elk Ct, Louisville", "unscheduled", "0 of 1 complete", 750, null, "", "Unscheduled", NOONE),
]

/** The day a done job that is not on this week's calendar was finished: its page says so, never "Today". */
export const DONE_ON: Record<string, string> = { "hal-turn-on": "2026-04-16", "ivy-repair": "2024-05-10", "gus-blowout": "2023-10-12", "andrea-repair": "2026-11-03", "g-dana": "2026-10-26", "g-reese": "2026-10-27", "g-joe": "2026-10-22", "g-lena": "2026-11-04", "g-priya": "2026-11-03", "g-sam": "2026-10-14", "marcus-repair": "2026-10-22", "ana-repair-earlier": "2026-11-04" }

// The week's visits (week-visits.ts) are the one source: an existing row takes its who and next from its record, and each new record is a new scheduled job for a customer who already exists.
const weekRow = (r: GridJob): GridJob => { const w = weekVisitOf(r.id); return w ? { ...r, who: w.who, next: weekNext(w) } : r }
const PAID_WORD = { venmo: "Venmo", check: "Check", card: "card" } as const
/** A visit of the week that has no row of its own is a new job: its stage, money and total are the visit's. */
const newWeekRow = (w: (typeof WEEK_VISITS)[number]): GridJob => {
  const stage: GridStatus = w.done ? "done" : w.late ? "late" : w.day === WEEK_TODAY ? "today" : "scheduled"
  const money: Pick<GridJob, "billingState" | "billing"> = w.done ? (w.paidBy ? { billingState: "paid", billing: `Paid, ${PAID_WORD[w.paidBy]}` } : { billingState: "owed", billing: `$${w.price} unpaid` }) : { billingState: null, billing: "" }
  // a Season Pass visit is a visit of the pass: the job is the pass, its turn-on done in April and its blowout the visit of the week
  if (w.pass) return { ...g(w.id, w.name, "Season Pass", `Season Pass ${PASS_NUMBER[w.id] ?? "TH-2026-0012"}`, w.property, stage, w.done ? "2 of 2 complete" : "1 of 2 complete", w.price + PASS_TURN_ON, money.billingState, money.billing, weekNext(w), w.who), season: "2026" }
  return { ...g(w.id, w.name, w.service, w.service, w.property, stage, w.done ? "1 of 1 complete" : "0 of 1 complete", w.price, money.billingState, money.billing, weekNext(w), w.who), season: w.done ? "2026" : "" }
}
/** The pass number of a Season Pass visit of the week. */
const PASS_NUMBER: Record<string, string> = { "job-f2": "TH-2026-0012" }
/** The spring turn-on of a pass at eight zones, done and charged in April. */
export const PASS_TURN_ON = 145
const newWeekRows: GridJob[] = WEEK_VISITS.filter((w) => w.isNew).map(newWeekRow)
export const GRID_ROWS: GridJob[] = [...BASE_ROWS.map(weekRow), ...newWeekRows]

/** The invoice a job's page names: the fixtures all say INV-2026-0001 at /admin/invoices?invoice=inv-1, so each page is rewritten to its own invoice. */
export const INVOICE_OF_JOB: Record<string, { id: string; number: string }> = {
  "ana-repair-earlier": { id: "inv-42", number: "INV-2026-0042" },
  "marcus-repair": { id: "inv-35", number: "INV-2026-0035" },
  "g-reese": { id: "inv-38", number: "INV-2026-0038" },
  "g-joe": { id: "inv-35-joe", number: "INV-2026-0036" },
  "g-lena": { id: "inv-41", number: "INV-2026-0041" },
  "g-greg": { id: "inv-44", number: "INV-2026-0044" },
  "g-priya": { id: "inv-40", number: "INV-2026-0040" },
  "g-dana": { id: "inv-33", number: "INV-2026-0033" },
  "g-sam": { id: "inv-29", number: "INV-2026-0029" },
  "g-tom": { id: "inv-21", number: "INV-2026-0021" },
  "hal-turn-on": { id: "inv-hal", number: "INV-2026-0003" },
}
const OLD = "INV-2026-0001"
/** Jobs made in the prototype (New job, Sell pass): they join the grid until Start over. */
const EXTRA: GridJob[] = []
/** The rows of the grid: the world's, then the jobs made here. A job made from an approved quote reads its stage, total and billing from the quote store, and a quote approved here adds its job (Nov 22 2026: nothing else in the quote store is a job). */
export const allRows = (): GridJob[] => {
  const { jobs } = walkQuotes.getSnapshot()
  const rows = [...GRID_ROWS, ...EXTRA].map((r) => withLive(jobs[r.id] ? jobGridRow(jobs[r.id]!, r) : r))
  const known = new Set(rows.map((r) => r.id))
  return [...rows, ...Object.values(jobs).filter((j) => !known.has(j.jobId)).map((j) => jobGridRow(j))]
}
export const registerJob = (row: GridJob) => void EXTRA.push(row)
/** Customers brought back by new work in the prototype (Archived until a job is made for them); Start over clears it. */
const BROUGHT_BACK = new Set<string>()
export const markActiveAgain = (customerId: string) => void BROUGHT_BACK.add(customerId)
export const isActiveAgain = (customerId: string) => BROUGHT_BACK.has(customerId)
export const resetExtras = () => (EXTRA.length = 0, BROUGHT_BACK.clear(), clearWorldCustomers(), undefined)
export const rowOf = (id: string) => allRows().find((r) => r.id === id)
export const customerOfJob = (id: string) => customerIdOf(rowOf(id)?.name ?? "")

/** The situation a prototype-only chip asks a job page to show: a state of the one-visit page, or of the pass page, or the repair with a return visit. */
export type Situation = { state?: JobState; pass?: PassState; back?: boolean }
export type JobView = { kind: "flow" } | { kind: "quote-job" } | { kind: "page"; data: JobPageData } | { kind: "trips"; data: MultiTripData; customer?: PageCustomer; back?: boolean } | { kind: "none" }

/** A day of another year says it ("Fri, May 10, 2024"), so a weekday is never read against 2026. */
const yearIfOld = (words: string, iso?: string) => (iso && !iso.startsWith("2026") ? `${words}, ${iso.slice(0, 4)}` : words)

const STATE_OF = (r: GridJob): JobState => {
  // a paid job reads how it was paid (the canned "done-paid" page is a Venmo payment)
  if (r.stage === "done") return r.billingState === "paid" ? (/check/i.test(r.billing) ? "paid-check" : /card/i.test(r.billing) ? "paid-card" : /deposit/i.test(r.billing) ? "paid-deposit" : "done-paid") : r.billingState === "overdue" ? "past-due" : r.billingState === "bill-sent" ? "invoice-sent" : "done-unpaid"
  if (r.stage === "cancelled") return "canceled"
  if (r.stage === "active") return "active"
  return r.stage as JobState
}

const CONTACTS: Record<string, { text: string; href: string; email: string }> = {
  andrea: { text: "(970) 555-0123", href: "tel:+19705550123", email: "andrea.dalton@example.com" },
  marcus: { text: "(970) 555-0188", href: "tel:+19705550188", email: "marcus.bell@example.com" },
  dale: { text: "(970) 555-0140", href: "tel:+19705550140", email: "dale.whitaker@example.com" },
  priya: { text: "(970) 555-0161", href: "tel:+19705550161", email: "priya.nair@example.com" },
  hal: { text: "(970) 555-0162", href: "tel:+19705550162", email: "hal.reed@example.com" },
  ivy: { text: "(970) 555-0163", href: "tel:+19705550163", email: "ivy.lund@example.com" },
  gus: { text: "(970) 555-0164", href: "tel:+19705550164", email: "gus.pratt@example.com" },
}
export const contactOf = (name: string) => {
  const id = customerIdOf(name)
  const w = worldCustomer(id)
  if (CONTACTS[id]) return CONTACTS[id]
  if (w) return { text: w.phone, href: `tel:+1${w.phone.replace(/\D/g, "")}`, email: w.email }
  return { text: "(970) 555-0123", href: "tel:+19705550123", email: `${name.toLowerCase().replace(/\s+/g, ".")}@example.com` }
}

// Dale has six zones: the turn-on is $145 (up to eight) and the blowout $95 (up to six), $240 in all, the catalogue's own
const cheaper = (t: string) => t.replaceAll("$260", "$240").replaceAll("$115", "$95")
/** Dale Whitaker's Season Pass pages: the pass fixture with his number, address, six zones, card and prices ($95 and $115). */
function dalePass(next: boolean, base?: MultiTripData): MultiTripData {
  return tidyDale(dalePassRaw(next, base), next)
}
/** Every string of the pass page said for Dale and his season: his name, the catalogue prices, and for the finished 2026 pass the days of 2026 (Tue Apr 28 and Mon Oct 12), a paid pass reading paid. */
function tidyDale(d: MultiTripData, next: boolean): MultiTripData {
  let t = JSON.stringify(d).replaceAll("Andrea", "Dale").replaceAll("$260", "$240").replaceAll("$115", "$95")
  if (!next) t = t.replaceAll("Mon, May 3", "Tue, Apr 28").replaceAll("May 3, 2027", "Apr 28, 2026").replaceAll("May 3", "Apr 28").replaceAll("Tue, Oct 12", "Mon, Oct 12").replaceAll("2027-05-03T", "2026-04-28T").replaceAll("2027-10-12T", "2026-10-12T").replaceAll("Not billed yet", "Paid in full")
  return JSON.parse(t) as MultiTripData
}
function dalePassRaw(next: boolean, base?: MultiTripData): MultiTripData {
  const d = base ?? (next ? passPageOf("ahead", { kind: "from", number: "TH-2026-0003" }) : passPageOf("both-done", { kind: "as", number: "TH-2027-0011" }))
  const number = next ? "TH-2027-0011" : "TH-2026-0003"
  const swap = (t: string) => t.replaceAll("TH-2027-0008", number).replaceAll("Andrea", "Dale")
  return {
    ...d,
    service: passService(number),
    detail: next ? "Renewed Oct 28, website" : "Sold Mar 2, website",
    columns: d.columns.map((c) => ({
      ...c,
      rows: c.rows.map((r) => (r[0] === "Address" ? ["Address", "212 Main St, Lafayette"] : r[0] === "Zones" ? ["Zones", "6"] : r[0] === "Gate code" ? ["Gate code", "None"] : r[0] === "Card" ? ["Card", "Visa ending 1881"] : r)),
    })),
    lines: d.lines.map((l) => ({ ...l, amount: cheaper(l.amount) })),
    totals: d.totals.map(([k, v, e]) => [k, cheaper(v), e] as (typeof d.totals)[number]),
    billing: { ...d.billing, summary: d.billing.summary.map(([k, v]) => [k, cheaper(swap(v))] as [string, string]), rows: d.billing.rows.map((r) => ({ ...r, amount: cheaper(r.amount ?? ""), detail: r.detail && cheaper(r.detail) })) },
    notes: d.notes.map((n) => ({ ...n, what: swap(n.what) })),
    messages: d.messages.map((m) => ({ ...m, body: swap(m.body) })),
    pass: d.pass && { ...d.pass, number, firstName: "Dale", lastName: "Whitaker", zones: 6 },
  }
}

/**
 * The Season Pass page of a pass visit of the week (Christopher Bishop's, round 6): the pass fixture with his number, street, gate, card and eight zones, its spring turn-on done and charged on Thu Apr 30 ($145) and its fall blowout
 * the visit of the week ($115, charged to the card as agreed). Every string is written for him and for those days, as Dale's pages are.
 */
function weekPassPage(row: GridJob): MultiTripData {
  const w = weekVisitOf(row.id)!
  const number = PASS_NUMBER[row.id] ?? "TH-2026-0012"
  const spring = tripOf(SPRING, "t1", "charged", { day: "Thu, Apr 30", people: ["Ryan Garner"] })
  const fall = tripOf(FALL, "t2", w.done ? "done" : "today", { day: w.day === WEEK_TODAY ? `Today, ${weekDayShort(w.day).replace(",", "")}` : weekDayShort(w.day), time: weekFacts(w).time, people: [w.who] })
  const d = passPageFromTrips([spring, fall])
  const [street] = row.property.split(", ")
  const t = JSON.stringify({ ...d, columns: d.columns.map((c) => (c.heading === "Season Pass" ? { ...c, rows: c.rows.filter(([k]) => k !== "Timing") } : c)) })
    .replaceAll("Andrea", row.name.split(" ")[0]!)
    .replaceAll("TH-2027-0008", number)
    .replaceAll("480 Briggs St", street!)
    .replaceAll("4417", "4512")
    .replaceAll("Side gate by the garage, dog is friendly.", "Side gate sticks. Lift the latch and push.")
    .replaceAll("Sold Oct 27, website", "Sold Mar 9, website")
    .replaceAll("2026-10-27", "2026-03-09")
    .replaceAll("2027-05-03T", "2026-04-30T")
    .replaceAll("Mon, May 3", "Thu, Apr 30")
    .replaceAll("Tue, Oct 12", weekDayShort(w.day))
  const out = JSON.parse(t) as MultiTripData
  return { ...out, pass: out.pass && { ...out.pass, season: 2026, number, firstName: row.name.split(" ")[0]!, lastName: row.name.split(" ").slice(1).join(" "), zones: 8 } }
}

/** A job in the week reads its Day, Time and Who (and Waiting on customer) from its visit record, and the day and time the fixture words repeat in its messages and history. */
function withWeek(id: string, data: JobPageData): JobPageData {
  const w = weekVisitOf(id)
  const now = liveOf(id)
  // a visit on the calendar reads its Day, Time and Who from it, wherever it was moved to
  if (now && now.day && !now.done) {
    const clock = (m: number) => `${Math.floor(m / 60) % 12 || 12}:${String(m % 60).padStart(2, "0")} ${m < 720 ? "am" : "pm"}`
    const dayWords = now.day === WEEK_TODAY ? `Today, ${weekDayShort(now.day).replace(",", "")}` : weekDayShort(now.day)
    const time = now.start === null ? "Any time" : clock(now.start)
    return { ...data, when: [["Day", dayWords], ["Time", time], ["Who", now.personName]], pills: w?.waiting ? [{ status: "scheduled" }, { status: "waiting" }] : data.pills }
  }
  if (!w) return data
  const f = weekFacts(w)
  const swap = (t: string) => t.replace("Wed, Nov 18", weekDayShort(w.day)).replace("Thu, Nov 12 at 9:00 am", w.start === null ? weekDayShort(w.day) : `${weekDayShort(w.day)} at ${f.time.replace("Complete at ", "")}`)
  return {
    ...data,
    when: [["Day", f.day], ["Time", f.time], ["Who", f.who]],
    pills: w.waiting ? [{ status: "scheduled" }, { status: "waiting" }] : data.pills,
    messages: data.messages.map((m) => ({ ...m, body: swap(m.body) })),
    notes: data.notes.map((n) => ({ ...n, what: swap(n.what) })),
  }
}

/** The page of one job: the flow for Andrea's repair, the trips page for her passes, the fixture state for the rest, re-skinned to the row. */
export function jobView(id: string, sit: Situation = {}): JobView {
  const row = rowOf(id)
  if (!row) return { kind: "none" }
  if (id === "flow-repair") return { kind: "flow" }
  if (id.startsWith("qj-")) return { kind: "quote-job" }
  if (sit.back) return { kind: "trips", data: returnTripOf(), back: true }
  const dale = { id: "dale", name: "Dale Whitaker", phone: { text: "(970) 555-0140", href: "tel:+19705550140" } }
  if (sit.pass && id.startsWith("dale-pass")) return { kind: "trips", data: dalePass(id === "dale-pass-2027", passPageOf(sit.pass)), customer: dale }
  if (id.startsWith("dale-pass")) return { kind: "trips", data: dalePass(id === "dale-pass-2027"), customer: { id: "dale", name: "Dale Whitaker", phone: { text: "(970) 555-0140", href: "tel:+19705550140" } } }
  const c = contactOf(row.name)
  if (row.service === "Season Pass" && weekVisitOf(id)) return { kind: "trips", data: weekPassPage(row), customer: { id: customerIdOf(row.name), name: row.name, phone: { text: c.text, href: c.href } } }
  const wk = withWeek(id, jobPageOf(sit.state ?? STATE_OF(row)))
  // a done job that is not on this week's calendar says the day it was finished, never "Today"
  const doneOn = DONE_ON[id]
  const data = doneOn && !weekVisitOf(id) ? { ...wk, when: [["Day", yearIfOld(weekDayShort(doneOn), doneOn)], wk.when[1] ?? ["Time", ""], ["Who", row.who]] as JobPageData["when"] } : wk
  const [street, town] = row.property.split(", ")
  const where: JobPageData["where"] = data.where.map((f) => (f[0] === "Address" ? ["Address", `${street}, ${town}`] : f))
  const isAndrea = row.name === "Andrea Dalton"
  const first = row.name.split(" ")[0]!
  const inv = INVOICE_OF_JOB[id]
  const swap = (s: string) => {
    const named = isAndrea ? s : s.replaceAll("Andrea", first).replace("480 Briggs St", street!)
    return inv ? named.replaceAll(OLD, inv.number) : named
  }
  const link = inv ? `/admin/invoices?invoice=${inv.id}` : ""
  const billing = inv
    ? {
        ...data.billing,
        paidLine: data.billing.paidLine && { ...data.billing.paidLine, invoice: data.billing.paidLine.invoice && { name: inv.number, href: link } },
        invoices: data.billing.invoices?.map((i) => ({ ...i, number: inv.number, href: link })),
      }
    : data.billing
  return {
    kind: "page",
    data: alignJobPage({
      ...data,
      customer: row.name,
      customerId: customerIdOf(row.name),
      phone: { text: c.text, href: c.href },
      where,
      billing,
      service: row.title,
      added: `Added ${yearIfOld(weekDayShort(doneOn ?? weekVisitOf(id)?.day ?? WEEK_TODAY).replace(/^[A-Za-z]+, /, ""), doneOn)}`,
      pastVisits: isAndrea ? data.pastVisits : [],
      pastTotal: isAndrea ? data.pastTotal : 0,
      contact: { channel: "text", email: c.email },
      notes: data.notes.map((n) => ({ ...n, what: swap(n.what) })),
      messages: data.messages.map((m) => ({ ...m, body: swap(m.body) })),
      lines: data.lines.map((l) => (row.service === "Fall blowout" ? { ...l, name: "Fall blowout", amount: money(row.total) } : l)),
    }, row, invoiceOfJob(id), doneOn),
  }
}

