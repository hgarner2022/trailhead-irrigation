// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { and, eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { callApi } from "@/api/core/call"
import { makeCtx } from "@/api/core/context"
import { resetPublicRate } from "@/api/core/public-rate"
import { paymentsRecord } from "@/api/v1/payments/handlers"
import { quotesArchive, quotesCreate, quotesDecline, quotesList, quotesMarkApproved, quotesRevise, quotesSend, quotesUpdateLines } from "@/api/v1/quotes/handlers"
import { requestsArchive, requestsCreate, requestsList, requestsMarkSeen, requestsSendQuote } from "@/api/v1/requests/handlers"
import { visitsList } from "@/api/v1/visits/handlers"
import { visitsCreate } from "@/api/v1/visits/office"
import { apiDb, ctxFor, ORG, owner, passFixture, tech, writeKey } from "@/api/test-helpers"

// Products and services, Quotes and Season Pass on a real (test) database: the loaders read through the API's own handlers as the signed-in
// person; only the session and the guard are mocked. What is held here is that each report agrees with the rest of the app: Products and
// services is the complete visits at the amount every visit screen reads (`VisitOut.amount`, tax included), Quotes is the Quotes list read
// by the same states, and Season Pass is what the Jobs list's rows say of the same pass jobs. A tech gets none of it.
const state = vi.hoisted(() => ({ db: null as unknown, principal: null as unknown, reachable: vi.fn() }))
vi.mock("next/cache", () => ({ revalidatePath: () => undefined }))
vi.mock("next/navigation", () => ({ redirect: (to: string) => { throw new Error(`redirect:${to}`) } }))
vi.mock("@/lib/auth/guard", () => ({ requireAdmin: async () => state.principal }))
vi.mock("@/lib/admin/api-ctx", async () => {
  const { ctxFor: make } = await import("@/api/test-helpers")
  return { ctxFromSession: async () => make(state.db as never, state.principal as never, NOW) }
})
vi.mock("@/lib/queue/drain-after", () => ({ drainAfter: () => undefined }))
vi.mock("@/lib/stripe/client", async (original) => ({ ...(await original<typeof import("@/lib/stripe/client")>()), getStripe: vi.fn() }))
vi.mock("@/lib/pass/server/create", async (original) => ({ ...(await original<typeof import("@/lib/pass/server/create")>()), emailDomainReachable: state.reachable }))

import { carryOn, passTotals, quoteTotals, quotesByMonth, requestTotals, workRows, workTotals } from "@/app/(admin)/admin/_screens/design/reports/report-models"
import { jobRows } from "@/app/(admin)/admin/_screens/jobs-model"
import { passGlanceOf } from "@/app/(admin)/admin/_screens/reports/reports-live"
import { getLiveAdminData } from "@/lib/admin/live"
import { carryPassesOn } from "@/lib/pass/server/carry-on"
import { loadPasses, loadQuotes, loadWork } from "./load"
import ReportsPage from "./page"
import ProductsServicesReportPage from "./products-and-services/page"
import QuotesReportPage from "./quotes/page"
import SeasonPassReportPage from "./season-pass/page"

const NOW = "2027-06-10T20:00:00Z"
const TODAY = "2027-06-10"
const ALL = { from: "2000-01-01", to: "2099-12-31" }
let db: TestDb
let n = 0
const ctx = () => ctxFor(db, state.principal as never, NOW)
const write = () => ctxFor(db, writeKey, NOW)
const staff = () => ctxFor(db, owner, NOW)
const visitor = (extra: Record<string, unknown> = {}) => makeCtx(db, { kind: "public", id: "checkout", organizationId: ORG, scopes: ["checkout"], ...extra } as never, { now: new Date(NOW), clientIp: `198.51.100.${++n}` })

beforeAll(async () => {
  vi.stubEnv("APP_URL", "https://site.test")
  db = await apiDb()
  state.db = db
  await db.update(s.customer).set({ email: "dana@example.com", phone: null }).where(eq(s.customer.id, "c100"))
})
afterAll(() => db.close())
beforeEach(() => {
  state.principal = owner
  state.reachable.mockResolvedValue(true)
  resetPublicRate()
})

/** every complete visit as the API's visit list gives it, by id */
async function completeVisits() {
  const out = new Map<string, { amount: number; town: string; passId: string | null; completedOn?: string | null }>()
  let cursor: string | undefined
  do {
    const page = await callApi(ctx(), visitsList, { status: "completed", limit: 100, ...(cursor ? { cursor } : {}) })
    for (const v of page.data) out.set(v.id, v)
    cursor = page.next_cursor ?? undefined
  } while (cursor)
  return out
}

describe("Products and services on real data", () => {
  it("is every complete visit on the day it was complete, at the amount the visit itself reads, tax included, by line name and city", async () => {
    const repair = await callApi(write(), visitsCreate, { customerId: "c100", kind: "repair", scheduledOn: "2027-07-20", price: 290, confirm: true })
    await db.update(s.visit).set({ status: "completed", completedOn: "2027-06-08" }).where(eq(s.visit.id, repair.id))
    // a second line on the same visit, taxable, and one that was canceled: the visit is still one Repair visit
    await db.insert(s.lineItem).values([
      { organizationId: ORG, jobId: repair.jobId, visitId: repair.id, name: "Valve", quantity: 2, unitPrice: 38, taxable: true },
      { organizationId: ORG, jobId: repair.jobId, visitId: repair.id, name: "Never used", quantity: 1, unitPrice: 500, taxable: false, cancelledAt: new Date(NOW) },
    ])
    const ahead = await callApi(write(), visitsCreate, { customerId: "c100", kind: "repair", scheduledOn: "2027-07-21", price: 145, confirm: true })
    const [c] = await db.insert(s.customer).values({ organizationId: ORG, firstName: "Wren", lastName: "Passholder" }).returning()
    await db.insert(s.property).values({ organizationId: ORG, customerId: c!.id, address: "9 Wren Way", town: "Lafayette", zones: 10 })
    const pass = await passFixture(db, { customerId: c!.id, season: 2027, zones: 10 })
    await db.update(s.visit).set({ status: "completed", completedOn: "2027-05-03" }).where(and(eq(s.visit.jobId, pass.jobId), eq(s.visit.kind, "turn-on")))

    for (const collects of [false, true]) {
      if (collects) {
        const [org] = await db.select().from(s.organization).where(eq(s.organization.id, ORG))
        await db.update(s.organization).set({ settings: { ...org!.settings, billing: { dueDays: 14, collectsSalesTax: true, salesTaxPercent: 8 } } as never }).where(eq(s.organization.id, ORG))
      }
      const facts = await loadWork(ctx())
      const listed = await completeVisits()
      // (a) the same visits, each at the amount `VisitOut.amount` gives it, and so the same revenue to the dollar
      expect(facts.visits.map((v) => v.id).sort()).toEqual([...listed.keys()].sort())
      for (const v of facts.visits) expect(v.amount, v.id).toBe(listed.get(v.id)!.amount)
      const revenue = workTotals(workRows(facts.visits, ALL, "service")).revenue
      expect(revenue).toBe([...listed.values()].reduce((sum, v) => sum + v.amount, 0))
      expect(workTotals(workRows(facts.visits, ALL, "town")).revenue).toBe(revenue)
      const mine = facts.visits.find((v) => v.id === repair.id)!
      // 290 + 2 x 38 = 366, and 8 percent of the taxable 76 is $6 once tax is collected; the canceled line is nothing
      expect(mine).toMatchObject({ day: "2027-06-08", service: "Sprinkler repair", pass: false, amount: collects ? 372 : 366 })
      expect(facts.visits.find((v) => v.id === ahead.id)).toBeUndefined()
      expect(facts.visits.filter((v) => v.pass && v.town === "Lafayette")).toMatchObject([{ day: "2027-05-03", service: "Spring turn-on", amount: listed.get(facts.visits.find((v) => v.pass && v.town === "Lafayette")!.id)!.amount }])
      expect(facts.firstDay).toBe(facts.visits[0]!.day)
      // the range and the Job type chip pick the same visits out
      const june = workRows(facts.visits, { from: "2027-06-08", to: "2027-06-08" }, "service", ["one-off"])
      expect(june.find((r) => r.name === "Sprinkler repair")!.revenue).toBeGreaterThanOrEqual(mine.amount)
      expect(workTotals(workRows(facts.visits, ALL, "service", ["pass"])).revenue + workTotals(workRows(facts.visits, ALL, "service", ["one-off"])).revenue).toBe(revenue)
    }
    const [org] = await db.select().from(s.organization).where(eq(s.organization.id, ORG))
    await db.update(s.organization).set({ settings: { ...org!.settings, billing: { dueDays: 14, collectsSalesTax: false, salesTaxPercent: 0 } } as never }).where(eq(s.organization.id, ORG))
  })
})

describe("Quotes on real data", () => {
  const draft = async (price: number) => {
    const q = await callApi(staff(), quotesCreate, { customerId: "c100", serviceName: "Christmas lights" })
    return callApi(staff(), quotesUpdateLines, { id: q.id, lines: [{ name: "Roofline lights", quantity: 1, unitPrice: price, taxable: false }] })
  }
  const sent = async (price: number) => callApi(staff(), quotesSend, { id: (await draft(price)).id, tell: false })
  const request = async () => {
    n++
    return (await callApi(visitor(), requestsCreate, { firstName: "Rosa", lastName: "Delgado", phone: `(303) 555-01${10 + n}`, email: `rosa${n}@example.com`, contact: "both", street: `${200 + n} Spruce Ct`, town: "Louisville", zip: "80027", serviceName: "Christmas lights", words: "The roofline.", source: "contact-form" } as never)).id
  }

  it("counts a quote once it is sent, a revision once, and reads every state as the Quotes list does", async () => {
    const before = await loadQuotes(ctx())
    const waiting = await sent(1000)
    const approved = await sent(2000)
    await callApi(staff(), quotesMarkApproved, { id: approved.id })
    const declined = await sent(3000)
    await callApi(visitor({ quoteId: declined.id }), quotesDecline, { id: declined.id } as never)
    // revised and the revision never sent: the old quote is Replaced, the new one a Draft, and neither is a quote sent
    const revisedOnly = await sent(4000)
    const newDraft = await callApi(staff(), quotesRevise, { id: revisedOnly.id })
    // revised and sent again: one quote sent, the revision
    const revisedSent = await sent(5000)
    const revision = await callApi(staff(), quotesRevise, { id: revisedSent.id })
    await callApi(staff(), quotesSend, { id: revision.id, tell: false })
    // sent, no answer, archived by the office: a quote sent, and neither approved, declined nor waiting
    const gaveUp = await sent(6000)
    await callApi(staff(), quotesArchive, { id: gaveUp.id, reason: "no-answer" })
    const neverSent = await draft(7000)

    const facts = await loadQuotes(ctx())
    const numbers = facts.quotes.map((q) => q.number)
    expect(new Set(numbers).size).toBe(numbers.length)
    for (const q of [revisedOnly, newDraft, revisedSent, neverSent]) expect(numbers, q.number).not.toContain(q.number)
    const of = (number: string) => facts.quotes.find((q) => q.number === number)
    expect(of(waiting.number)).toEqual({ number: waiting.number, total: 1000, sentOn: TODAY, outcome: "waiting" })
    expect(of(approved.number)).toEqual({ number: approved.number, total: 2000, sentOn: TODAY, outcome: "approved", decidedOn: TODAY })
    expect(of(declined.number)).toMatchObject({ outcome: "declined", decidedOn: TODAY })
    expect(of(revision.number)).toMatchObject({ total: 5000, outcome: "waiting" })
    expect(of(gaveUp.number)).toMatchObject({ total: 6000, outcome: "archived" })

    // (b) the Quotes list, filtered the same way: every sent quote that is not a Draft or Replaced, with the list's own state
    const list = (await callApi(staff(), quotesList, {})).data
    const expected = list.filter((q) => q.sentOn && q.state !== "draft" && q.state !== "replaced").map((q) => [q.number, q.state === "sent" ? "waiting" : (q.outcome ?? "archived"), q.total])
    expect(facts.quotes.map((q) => [q.number, q.outcome, q.total]).sort()).toEqual(expected.sort())
    const totals = quoteTotals(facts.quotes, ALL)
    const count = async (stateName: "sent" | "approved" | "declined") => (await callApi(staff(), quotesList, { state: stateName })).data.length
    expect(totals.waiting).toBe(await count("sent"))
    expect(totals.approved).toBe(await count("approved"))
    expect(totals.declined).toBe((await count("declined")) + list.filter((q) => q.state === "archived" && q.outcome === "declined").length)
    expect(totals.sent).toBe(expected.length)
    // what this test added: five quotes sent (the revision once), $17,000, one approved
    const was = quoteTotals(before.quotes, ALL)
    expect({ sent: totals.sent - was.sent, approved: totals.approved - was.approved, declined: totals.declined - was.declined, waiting: totals.waiting - was.waiting, dollarsSent: totals.dollarsSent - was.dollarsSent, dollarsApproved: totals.dollarsApproved - was.dollarsApproved }).toEqual({ sent: 5, approved: 1, declined: 1, waiting: 2, dollarsSent: 17000, dollarsApproved: 2000 })
    const month = quotesByMonth(facts.quotes, { from: TODAY, to: TODAY })
    expect(month).toHaveLength(1)
    expect(month[0]).toMatchObject({ key: "2027-06", label: "June 2027" })
    expect(month[0]!.sent).toBeGreaterThanOrEqual(5)
  })

  it("counts a request the day it came in, by what it became, as the Requests list reads it", async () => {
    const before = requestTotals((await loadQuotes(ctx())).requests, ALL)
    const fresh = await request()
    const seen = await request()
    await callApi(staff(), requestsMarkSeen, { id: seen })
    const quoted = await request()
    await callApi(staff(), requestsSendQuote, { id: quoted })
    const archived = await request()
    await callApi(staff(), requestsArchive, { id: archived, reason: "spam" })
    const job = await request()
    await db.update(s.request).set({ becameJobId: "job-made-from-it" }).where(eq(s.request.id, job))

    const facts = await loadQuotes(ctx())
    const of = (id: string) => facts.requests.find((r) => r.id === id)
    expect(of(fresh)).toEqual({ id: fresh, receivedOn: TODAY, outcome: "new" })
    expect(of(seen)!.outcome).toBe("new")
    expect(of(quoted)!.outcome).toBe("quote")
    expect(of(archived)!.outcome).toBe("archived")
    expect(of(job)!.outcome).toBe("job")
    const now = requestTotals(facts.requests, ALL)
    expect({ received: now.received - before.received, quote: now.quote - before.quote, job: now.job - before.job, archived: now.archived - before.archived, waiting: now.waiting - before.waiting }).toEqual({ received: 5, quote: 1, job: 1, archived: 1, waiting: 2 })
    // the Requests list holds what has not become a quote or a job: the ones still new (seen or not) and the archived ones
    const listed = (await callApi(staff(), requestsList, {} as never)).data.map((r: { id: string }) => r.id)
    expect(facts.requests.filter((r) => r.outcome === "new" || r.outcome === "archived").map((r) => r.id).sort()).toEqual([...listed].sort())
    expect(facts.firstDay! <= TODAY).toBe(true)
  })
})

describe("Season Pass on real data", () => {
  let seq = 0
  async function holder(name: string, over: { season?: number; status?: "active" | "cancelled" | "pending"; inspection?: boolean } = {}) {
    const [c] = await db.insert(s.customer).values({ organizationId: ORG, firstName: name, lastName: "Holder", email: `${name.toLowerCase()}@example.com` }).returning()
    await db.insert(s.property).values({ organizationId: ORG, customerId: c!.id, address: `${10 + seq++} Pass Pl`, town: "Firestone", zones: 9 })
    const pass = await passFixture(db, { customerId: c!.id, season: over.season ?? 2026, zones: 9, inspection: over.inspection, status: over.status, now: new Date("2026-03-02T18:00:00Z") })
    const visits = await db.select().from(s.visit).where(eq(s.visit.jobId, pass.jobId))
    return { customer: c!, jobId: pass.jobId, visits }
  }
  const complete = (id: string, day: string) => db.update(s.visit).set({ status: "completed", completedOn: day }).where(eq(s.visit.id, id))
  const paid = (jobId: string, visitId: string, amount: number) => callApi(write(), paymentsRecord, { jobId, visitId, amount, method: "check" })

  it("is the Jobs list's own passes, totals and payments, and says where last season's passes went", async () => {
    // finished and paid: carries on by itself
    const done = await holder("Ada")
    for (const v of done.visits) await complete(v.id, v.kind === "turn-on" ? "2026-05-04" : "2026-10-12")
    const prices = new Map((await db.select().from(s.lineItem).where(eq(s.lineItem.jobId, done.jobId))).map((l) => [l.visitId!, l.unitPrice]))
    for (const v of done.visits) await paid(done.jobId, v.id, prices.get(v.id)!)
    // one visit complete and paid, the blowout still ahead
    const half = await holder("Bea")
    const turnOn = half.visits.find((v) => v.kind === "turn-on")!
    await complete(turnOn.id, "2026-05-05")
    const halfPrice = (await db.select().from(s.lineItem).where(eq(s.lineItem.visitId, turnOn.id)))[0]!.unitPrice
    await paid(half.jobId, turnOn.id, halfPrice)
    // canceled; a pass nobody paid for; this season's, with a complete visit whose card failed
    const gone = await holder("Cy", { status: "cancelled" })
    const pending = await holder("Di", { status: "pending", season: 2027 })
    const failing = await holder("Eve", { season: 2027 })
    const failedVisit = failing.visits.find((v) => v.kind === "turn-on")!
    await complete(failedVisit.id, "2027-05-06")
    await db.insert(s.charge).values({ organizationId: ORG, jobId: failing.jobId, customerId: failing.customer.id, visitId: failedVisit.id, amount: 165, status: "failed", method: "card_on_file" })
    expect(await carryPassesOn(db, { organizationId: ORG, today: TODAY, now: new Date(NOW) })).toBeGreaterThanOrEqual(1)
    const [next] = await db.select().from(s.job).where(eq(s.job.renewsJobId, done.jobId))

    const facts = await loadPasses(ctx())
    expect(facts.season).toBe(2027)
    const of = (jobId: string) => facts.passes.find((p) => p.id === jobId)
    const committed = [...prices.values()].reduce((a, b) => a + b, 0)
    expect(of(done.jobId)).toMatchObject({ season: 2026, customer: { name: "Ada Holder", town: "Firestone" }, visitsDone: 2, visitsTotal: 2, committed, collected: committed, from: "new", next: "carried-on", soldOn: "2026-03-02" })
    expect(of(done.jobId)!.number).toMatch(/^TH-2026-/)
    expect(of(next!.id)).toMatchObject({ season: 2027, visitsDone: 0, visitsTotal: 2, committed, collected: 0, from: "carried-on" })
    expect(of(next!.id)).not.toHaveProperty("next")
    expect(of(half.jobId)).toMatchObject({ visitsDone: 1, visitsTotal: 2, collected: halfPrice, next: "waiting" })
    expect(of(gone.jobId)).toMatchObject({ next: "canceled", canceledOn: "2026-03-02" })
    expect(of(pending.jobId)).toBeUndefined()
    expect(of(failing.jobId)).toMatchObject({ season: 2027, cardFailed: true, visitsDone: 1, collected: 0 })
    // 2026's year is over on June 10, 2027: its passes that were not canceled read Expired (`passStatus` lapsed)
    expect(of(done.jobId)!.expired).toBe(true)
    expect(of(failing.jobId)).not.toHaveProperty("expired")

    // (c) the Jobs list's rows for the same pass jobs: the same passes, the same total, the same money in, the same visits
    const rows = jobRows(await getLiveAdminData(ctx()), NOW).filter((r) => r.kind === "pass" && r.season >= 2026)
    expect(facts.passes.map((p) => p.id).sort()).toEqual(rows.map((r) => r.id).sort())
    for (const p of facts.passes) {
      const row = rows.find((r) => r.id === p.id)!
      expect(p.committed, p.number).toBe(row.total)
      expect(Math.min(p.collected, p.committed), p.number).toBe(row.total - row.balance)
      expect(`${p.visitsDone} of ${p.visitsTotal} complete`, p.number).toBe(row.visitsLive ? row.visitsText : "0 of 0 complete")
      expect(p.season).toBe(row.season)
      expect(p.number).toBe(row.passNumber)
      expect(Boolean(p.canceledOn), p.number).toBe(row.stage === "cancelled")
    }
    expect(rows.find((r) => r.id === failing.jobId)!.money).toBe("failed")

    // the tiles are the report's own model over those rows, and the home's figure is the same count
    const then = passTotals(facts.passes, 2026)
    expect(then.passes).toBe(rows.filter((r) => r.season === 2026 && r.stage !== "cancelled").length)
    expect(then.committed).toBe(rows.filter((r) => r.season === 2026).reduce((sum, r) => sum + r.total, 0))
    const went = carryOn(facts.passes, 2026)
    expect(went.carriedOn).toBeGreaterThanOrEqual(1)
    expect(went.waiting).toBeGreaterThanOrEqual(1)
    expect(went.canceled).toBeGreaterThanOrEqual(1)
    expect(passGlanceOf(facts)).toEqual({ season: 2027, now: passTotals(facts.passes, 2027).passes, then: then.passes })
  })
})

describe("the three report pages", () => {
  it("are an admin's: a tech is sent Home, and an admin's page hands the prototype's component the API's facts", async () => {
    state.principal = tech
    for (const page of [ProductsServicesReportPage, QuotesReportPage, SeasonPassReportPage]) await expect(page()).rejects.toThrow("redirect:/admin")
    state.principal = owner
    const work = await ProductsServicesReportPage()
    expect(work.props).toMatchObject({ today: TODAY, since: (await loadWork(ctx())).firstDay })
    expect(work.props.visits.length).toBeGreaterThan(0)
    const quotes = await QuotesReportPage()
    expect(quotes.props).toMatchObject({ today: TODAY })
    expect(quotes.props.quotes).toEqual((await loadQuotes(ctx())).quotes)
    const passes = await SeasonPassReportPage()
    expect(passes.props).toMatchObject({ today: TODAY, season: 2027 })
    const home = await ReportsPage()
    expect(home.props.reports).toEqual(["revenue", "aged-receivables", "products-services", "season-pass", "efficiency", "quotes"])
    expect(home.props.passes).toEqual(passGlanceOf(await loadPasses(ctx())))
  })
})
