import { describe, expect, it } from "vitest"
import { choiceOf, rangePresets, rangeWords, yearBefore } from "@/components/blocks/date-range"
import { bandOf, bandTotals, daysPastDue, owedRows, owedTotals } from "./aging"
import { byMethod, change, moneyByMonth, moneyByWeek, periodTotals } from "./revenue-report-model"
import { carryOn, passTotals, quoteTotals, quotesByMonth, requestTotals, workRows, workTotals } from "./report-models"
import { QUOTE_SPECS, REQUEST_SPECS } from "./report-quotes-world"
import { APP_START, JOBBER_MONTHS, TODAY, WORLD, WORLD_INVOICE_ROWS, WORLD_REVENUE, WORLD_WORK } from "./report-world"

const presets = rangePresets(TODAY)
const range = (key: string) => choiceOf(presets, key).range

describe("the date range", () => {
  it("reads its presets from today and never runs past it", () => {
    expect(presets.map((p) => p.label)).toEqual(["This month", "Last month", "This year", "Last year", "Last 12 months"])
    expect(range("this-month")).toEqual({ from: "2026-11-01", to: "2026-11-12" })
    expect(range("last-month")).toEqual({ from: "2026-10-01", to: "2026-10-31" })
    expect(range("last-12-months")).toEqual({ from: "2025-12-01", to: "2026-11-12" })
    expect(rangePresets("2026-01-20")[1]!.range).toEqual({ from: "2025-12-01", to: "2025-12-31" })
    expect(rangePresets("2026-12-05")[4]!.range.from).toBe("2026-01-01")
  })
  it("says a range in words, the year once inside one year", () => {
    expect(rangeWords(range("last-12-months"))).toBe("Dec 1, 2025 to Nov 12, 2026")
    expect(rangeWords(range("this-year"))).toBe("Jan 1 to Nov 12, 2026")
    expect(yearBefore({ from: "2024-02-29", to: "2024-03-31" })).toEqual({ from: "2023-02-28", to: "2023-03-31" })
  })
})

describe("aged receivables", () => {
  it("counts days past due from the day after the due day", () => {
    expect(daysPastDue("2026-11-12", "2026-11-12")).toBe(0)
    expect(daysPastDue("2026-11-11", "2026-11-12")).toBe(1)
    expect(daysPastDue("2026-11-26", "2026-11-12")).toBe(0)
    expect(daysPastDue(undefined, "2026-11-12")).toBe(0)
    expect(daysPastDue("2026-08-28", "2026-11-12")).toBe(76)
  })
  it("puts each age in its band, the edges included", () => {
    expect([0, 1, 30, 31, 60, 61].map(bandOf)).toEqual(["not-due", "1-30", "1-30", "31-60", "31-60", "over-60"])
  })
  it("lists the latest first, a job with no invoice in Not yet due, and the bands add up to the total", () => {
    const rows = owedRows(WORLD.unpaid, TODAY)
    expect(rows[0]).toMatchObject({ customer: "Nora Whitfield", days: 76, band: "over-60" })
    expect(rows.map((r) => r.days)).toEqual([...rows.map((r) => r.days)].sort((a, b) => b - a))
    expect(rows.filter((r) => !r.invoice).every((r) => r.band === "not-due" && r.days === 0)).toBe(true)
    const bands = bandTotals(rows)
    const totals = owedTotals(rows)
    expect(Object.values(bands).reduce((n, b) => n + b.total, 0)).toBe(totals.unpaid.total)
    expect(bands["1-30"].total + bands["31-60"].total + bands["over-60"].total).toBe(totals.pastDue.total)
    expect(totals.pastDue).toEqual({ count: 5, total: 1025 })
    expect(rows).toHaveLength(11)
    // the rail's count of past due invoices is the report's
    expect(WORLD_INVOICE_ROWS.filter((r) => r.status === "past-due")).toHaveLength(totals.pastDue.count)
  })
})

describe("revenue", () => {
  it("says a change as an amount and a percent, and no percent against nothing", () => {
    expect(change(1200, 1000)).toEqual({ amount: 200, percent: 20 })
    expect(change(800, 1000)).toEqual({ amount: -200, percent: -20 })
    expect(change(435, 0)).toEqual({ amount: 435, percent: null })
    expect(change(435, null)).toBeNull()
  })
  it("counts a payment the day it is paid, and a refund against the day it went back", () => {
    const payments = [
      { paidOn: "2026-10-31", amount: 145, method: "card" as const },
      { paidOn: "2026-11-01", amount: 95, method: "check" as const },
      { paidOn: "2026-11-03", amount: -95, method: "check" as const },
    ]
    const rows = moneyByMonth({ payments, jobber: {}, appStart: "2026-10-31" }, { from: "2026-10-01", to: "2026-11-12" }, "2026-11-12")
    expect(rows.map((r) => [r.key, r.collected, r.refunds, r.net, r.partial])).toEqual([["2026-10", 145, 0, 145, false], ["2026-11", 95, 95, 0, true]])
    expect(rows[1]!.before).toBe(145)
  })
  it("reads the last 12 months: Jobber's months before April, the app's after, each beside the same month a year earlier", () => {
    const rows = moneyByMonth(WORLD_REVENUE, range("last-12-months"), TODAY)
    expect(rows).toHaveLength(12)
    expect(rows.map((r) => r.source)).toEqual(["jobber", "jobber", "jobber", "jobber", "app", "app", "app", "app", "app", "app", "app", "app"])
    expect(rows[0]).toMatchObject({ key: "2025-12", net: 870, lastYear: 580, lastYearSource: "jobber" })
    expect(rows.at(-1)).toMatchObject({ key: "2026-11", partial: true, lastYear: 3335, lastYearSource: "jobber" })
    expect(rows.filter((r) => r.partial)).toHaveLength(1)
    expect(rows.every((r) => r.net === r.collected - r.refunds)).toBe(true)
    // every app payment is in the app's months
    expect(WORLD.payments.every((p) => p.paidOn >= APP_START && p.paidOn <= TODAY)).toBe(true)
    const year = periodTotals(moneyByMonth(WORLD_REVENUE, range("this-year"), TODAY))
    expect(year.net).toBe(WORLD.payments.reduce((n, p) => n + p.amount, 0) + 435 + 2030)
  })
  it("the weeks of a range add up to its months, and the ways it was paid add up to the same", () => {
    const span = { from: APP_START, to: TODAY }
    const months = periodTotals(moneyByMonth(WORLD_REVENUE, span, TODAY))
    const weeks = periodTotals(moneyByWeek(WORLD_REVENUE, span, TODAY))
    const methods = byMethod(WORLD.payments, span)
    expect(weeks.net).toBe(months.net)
    expect(weeks.refunds).toBe(months.refunds)
    expect(methods.reduce((n, m) => n + m.net, 0)).toBe(months.net)
    expect(months.refunds).toBeGreaterThan(0)
  })
})

describe("revenue while Jobber is still in use", () => {
  const facts = { payments: [{ paidOn: "2026-10-05", amount: 145, method: "card" as const }, { paidOn: "2026-11-02", amount: 95, method: "other" as const }], jobber: { "2025-10": 400, "2026-09": 900, "2026-10": 300 }, appStart: "2026-10-05" }
  it("a month with the app's payments and Jobber's paid invoices says both, and a month with nothing inside Jobber's history is $0, not a blank", () => {
    const rows = moneyByMonth(facts, { from: "2026-08-01", to: "2026-11-12" }, "2026-11-12")
    expect(rows.map((r) => [r.key, r.source, r.net])).toEqual([["2026-08", "jobber", 0], ["2026-09", "jobber", 900], ["2026-10", "both", 445], ["2026-11", "app", 95]])
    expect(rows[2]).toMatchObject({ collected: 445, refunds: 0, before: 900, lastYear: 400, lastYearSource: "jobber" })
    // a month before either has a figure has nothing to compare with
    expect(moneyByMonth(facts, { from: "2025-10-01", to: "2025-10-31" }, "2026-11-12")[0]).toMatchObject({ before: null, lastYear: null })
  })
  it("weeks are the app's own payments only, none at all before it has one, and a way of paying outside the four is Other only when used", () => {
    expect(periodTotals(moneyByWeek(facts, { from: "2026-01-01", to: "2026-11-12" }, "2026-11-12")).net).toBe(240)
    expect(moneyByWeek({ payments: [], jobber: facts.jobber, appStart: null }, { from: "2026-01-01", to: "2026-11-12" }, "2026-11-12")).toEqual([])
    expect(byMethod(facts.payments, { from: "2026-10-01", to: "2026-11-12" }).map((m) => m.method)).toEqual(["card", "check", "venmo", "cash", "other"])
    expect(byMethod(WORLD.payments, { from: APP_START, to: TODAY }).map((m) => m.method)).toEqual(["card", "check", "venmo", "cash"])
    expect(Object.keys(JOBBER_MONTHS)).toHaveLength(16)
  })
})

describe("work, quotes and the Season Pass", () => {
  it("counts complete visits by service and by town to the same total, Season Pass and one-off apart", () => {
    const year = range("this-year")
    const service = workTotals(workRows(WORLD_WORK, year, "service"))
    const town = workTotals(workRows(WORLD_WORK, year, "town"))
    expect(service).toEqual(town)
    expect(service.revenue).toBe(WORLD.visits.reduce((n, v) => n + v.amount, 0))
    const pass = workTotals(workRows(WORLD_WORK, year, "service", ["pass"]))
    const oneOff = workTotals(workRows(WORLD_WORK, year, "service", ["one-off"]))
    expect(pass.revenue + oneOff.revenue).toBe(service.revenue)
    // work that is complete is money in or money unpaid, less nothing else: refunds are the only other row
    const unpaid = owedTotals(owedRows(WORLD.unpaid, TODAY)).unpaid.total
    const paid = WORLD.payments.filter((p) => p.amount > 0).reduce((n, p) => n + p.amount, 0)
    expect(service.revenue).toBe(paid + unpaid)
  })
  it("reads quotes by the month sent, with Jobber's rate, and requests by what they became", () => {
    const year = range("this-year")
    const totals = quoteTotals(QUOTE_SPECS, year)
    expect(totals).toMatchObject({ sent: 23, approved: 15, declined: 6, waiting: 2, rate: 65 })
    const months = quotesByMonth(QUOTE_SPECS, year)
    expect(months.reduce((n, m) => n + m.sent, 0)).toBe(23)
    expect(months.reduce((n, m) => n + m.dollarsApproved, 0)).toBe(totals.dollarsApproved)
    expect(requestTotals(REQUEST_SPECS, year)).toEqual({ received: 40, quote: 15, job: 17, archived: 6, waiting: 2 })
    expect(REQUEST_SPECS.every((r) => r.receivedOn <= TODAY)).toBe(true)
  })
  it("says where last season's passes went: carried on, a visit still ahead, or canceled", () => {
    expect(carryOn(WORLD.passes, 2026)).toEqual({ of: 28, carriedOn: 24, waiting: 2, canceled: 2, newNext: 3 })
    expect(passTotals(WORLD.passes, 2027)).toMatchObject({ passes: 27, collected: 0, canceled: 0 })
    const last = passTotals(WORLD.passes, 2026)
    expect(last).toMatchObject({ passes: 26, canceled: 2, cardFailed: 1 })
    expect(last.collected).toBeLessThan(last.committed)
  })
})
