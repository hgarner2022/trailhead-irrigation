// Reports in the walkthrough, read from the walkthrough's own lists (Dec 3 2026, `docs/plans/2026-12-03-holistic-audit.md` 1.6): the Invoices past due, the Quotes awaiting, the Unscheduled and Late jobs and the Season Passes are the
// ones the Invoices, Quotes, Jobs and Schedule screens show, never a second world's. The snapshot supplies what no list holds (the month's revenue, the settings). Pure functions over the lists.
import snapshot from "@/lib/admin/fixtures/snapshot.json"
import { SEASON_PASS_VISITS } from "@/lib/season-pass"
import { serviceCost } from "@/lib/services"
import type { AdminData, Pass, Quote, SoldJob, Visit } from "@/lib/admin/types"
import { quoteRowsOf, waitingCount } from "../quotes/quote-list-model"
import { QUOTES_NOW } from "../quotes/quote-model"
import { walkQuotes } from "../quotes/quote-store"
import { INVOICES, allRows, customerPage, customerRows } from "./data"
import { DONE_ON } from "./jobs-data"
import { buildWalkWorld } from "./visits-data"
import { WEEK_TODAY, WEEK_VISITS } from "./week-visits"

const LIVE = snapshot as unknown as AdminData

/** The Season Passes of the walkthrough's Jobs list, as the Reports screen reads a pass: Dale Whitaker's, six zones, the turn-on and the blowout at the catalogue's price. */
export function passesOf(): Pass[] {
  const template = LIVE.passes.find((p) => p.status === "active" && p.visits.length === 2)!
  return allRows()
    .filter((r) => r.service === "Season Pass" && r.season === "2027")
    .map((r, i): Pass => {
      const zones = 6
      const price = (key: string) => {
        const v = SEASON_PASS_VISITS.find((x) => x.key === key)!
        return serviceCost({ price: v.base, includedZones: v.includedZones, extraZonePrice: v.extraZonePrice }, zones) ?? v.base
      }
      return {
        ...template,
        id: `walk-pass-${i + 1}`,
        number: r.title.replace("Season Pass ", ""),
        clientId: "dale",
        firstName: r.name.split(" ")[0]!,
        lastName: r.name.split(" ").slice(1).join(" "),
        town: "Lafayette",
        zones,
        status: "active",
        // both visits have a day (the turn-on Mon May 3, the blowout Mon Oct 11), so neither is an unscheduled job
        visits: template.visits.map((v) => ({ ...v, amount: price(v.kind), scheduledOn: v.kind === "turn-on" ? "2027-05-03" : "2027-10-11" })),
      }
    })
}

/**
 * This month's figures, from the one world's payments (round 5, Dec 4 2026): "Revenue this month" is the sum of every payment the customer pages list with a day in the month (the rows a receipt is made from; a payment that was refunded is
 * not revenue), so the tile, the sparkline's last point and the customers' own Billing cards cannot disagree. Its visits are the jobs finished this month. The snapshot's old November row ($3,245 over 38 visits) belongs to a world nobody sees.
 */
export function monthPayments(month = WEEK_TODAY.slice(0, 7)): { customer: string; day: string; amount: number }[] {
  return customerRows().flatMap((c) =>
    (customerPage(c.id)?.billing.payments ?? [])
      .filter((p) => p.sortDay?.startsWith(month) && !p.refunded)
      .map((p) => ({ customer: c.name, day: p.sortDay!, amount: Number(p.amount.replace(/[^0-9.]/g, "")) })),
  )
}

export function monthFigures(): { revenue: number; visits: number } {
  const month = WEEK_TODAY.slice(0, 7)
  const finished = Object.entries(DONE_ON).filter(([, day]) => day.startsWith(month)).length + WEEK_VISITS.filter((w) => w.done && w.day.startsWith(month)).length
  return { revenue: monthPayments(month).reduce((n, p) => n + p.amount, 0), visits: finished }
}

/** The AdminData the Reports screen reads. */
export function reportsData(): AdminData {
  const world = buildWalkWorld()
  const quotes: Quote[] = quoteRowsOf(Object.values(walkQuotes.getSnapshot().quotes), QUOTES_NOW)
    .filter((q) => q.state === "sent")
    .map((q) => ({ id: q.id, clientName: q.customer, town: "Erie", total: q.amount, sentAt: QUOTES_NOW, status: "awaiting", jobberUrl: "" }))
  // an invoice out is an invoice with a due day and what is still owed on it; the past due ones are those whose day has gone
  const jobs = INVOICES.filter((i) => i.balance > 0).map((i) => ({ id: i.jobId || i.id, kind: "repair", visitIds: [], invoice: { id: i.id, total: i.amount, dueOn: i.dueOn }, money: { paid: 0, total: i.amount, owed: i.balance, words: "" } }) as unknown as SoldJob)
  const stub = (id: string, over: Partial<Visit>) => ({ id, jobId: id, status: "scheduled", kind: "repair", isPass: false, ...over }) as unknown as Visit
  const visits: Visit[] = [
    // the Schedule's own Unscheduled list and the visits it shows left open on an earlier day
    ...world.unscheduled.map((j) => stub(j.id, { status: "unscheduled" })),
    ...world.visits.filter((v) => v.day < WEEK_TODAY && !v.done).map((v) => stub(v.id, { scheduledOn: v.day, startTime: "09:00" })),
  ]
  const { year, month } = { year: Number(WEEK_TODAY.slice(0, 4)), month: Number(WEEK_TODAY.slice(5, 7)) }
  const monthTotals = LIVE.monthTotals.map((m) => (m.year === year && m.month === month ? { ...m, ...monthFigures() } : m))
  return { ...LIVE, passes: passesOf(), quotes, jobs, visits, monthTotals }
}

/** The counts the Reports tiles read, for the one test that holds them to the lists. */
export function reportsFigures() {
  const rows = allRows()
  const world = buildWalkWorld()
  return {
    pastDue: INVOICES.filter((i) => i.status === "past-due"),
    quotesWaiting: waitingCount(Object.values(walkQuotes.getSnapshot().quotes)),
    unscheduled: world.unscheduled.length,
    late: world.visits.filter((v) => v.day < WEEK_TODAY && !v.done).length,
    passes: rows.filter((r) => r.service === "Season Pass" && r.season === "2027").length,
    today: WEEK_TODAY,
  }
}

/** The Pass behind a Season Pass job of the Jobs list (Dale's 2027 pass), for the dialogs that take a `Pass`: Change the pass. */
export const passForJob = (jobId: string): Pass | undefined => {
  const row = allRows().find((r) => r.id === jobId)
  return row ? passesOf().find((p) => p.number === row.title.replace("Season Pass ", "")) : undefined
}
