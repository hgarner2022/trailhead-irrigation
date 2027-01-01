// @vitest-environment node
// The bugs of the Dec 29 2026 walk through the office (docs/audit/2026-12-29-office-bug-hunt.md), each held here from the first button to the last figure.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { and, eq, isNull } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { getLiveAdminData } from "@/lib/admin/live"
import { scheduleWorldOf } from "@/lib/admin/schedule-live"
import { kindLabel } from "@/app/(admin)/admin/_screens/visit-panel-model"
import { jobCollect, jobFacts } from "@/app/(admin)/admin/_screens/job-panel-model"
import { callApi } from "../core/call"
import { resetPublicRate } from "../core/public-rate"
import { apiDb, ctxFor, owner } from "../test-helpers"
import { jobsCancel } from "./jobs/cancel"
import { jobsCreate } from "./jobs/handlers"
import { linesAdd, linesCancel } from "./lines/handlers"
import { paymentsRecord } from "./payments/handlers"
import { quotesCreate, quotesCreateFromJob, quotesMarkApproved, quotesSend, quotesUpdateLines } from "./quotes/handlers"
import { reportsProductsAndServices } from "./reports/products-and-services"
import { requestsCreate, requestsSendQuote } from "./requests/handlers"
import { visitsGet } from "./visits/handlers"
import { visitsMarkClosed } from "./visits/money"
import { visitsCreate } from "./visits/office"

const { reachable } = vi.hoisted(() => ({ reachable: vi.fn() }))
vi.mock("@/lib/pass/server/create", async (original) => ({ ...(await original<typeof import("@/lib/pass/server/create")>()), emailDomainReachable: reachable }))

let db: TestDb
const NOW = "2027-05-07T20:00:00Z"
const TODAY = "2027-05-07"
const office = () => ctxFor(db, owner, NOW)
const facts = async (jobId: string) => {
  const data = await getLiveAdminData(office())
  return { data, job: jobFacts(data, jobId, NOW)! }
}
const liveLines = async (jobId: string) => db.select().from(s.lineItem).where(and(eq(s.lineItem.jobId, jobId), isNull(s.lineItem.cancelledAt)))

beforeAll(async () => {
  vi.stubEnv("APP_URL", "https://site.test")
  db = await apiDb()
  await db.update(s.customer).set({ email: "dana@example.com", phone: null }).where(eq(s.customer.id, "c100"))
})
afterAll(() => db.close())
beforeEach(() => {
  resetPublicRate()
  reachable.mockResolvedValue(true)
})

async function approvedJob() {
  const quote = await callApi(office(), quotesCreate, { customerId: "c100", serviceName: "Sprinkler repair", serviceKey: "repair" })
  await callApi(office(), quotesUpdateLines, { id: quote.id, lines: [{ name: "Valve rebuild", quantity: 1, unitPrice: 700, taxable: false }, { name: "Heads", quantity: 4, unitPrice: 20, taxable: false }] })
  await callApi(office(), quotesSend, { id: quote.id, tell: false })
  return (await callApi(office(), quotesMarkApproved, { id: quote.id })).jobId!
}

describe("a job made from an approved quote", () => {
  it("its first visit is the quoted work: no second price is added, and complete and paid come to the quote's total", async () => {
    const jobId = await approvedJob()
    const visit = await callApi(office(), visitsCreate, { jobId, serviceKey: "repair", scheduledOn: TODAY, confirm: true })
    expect(visit.amount).toBe(780)
    expect((await liveLines(jobId)).map((l) => [l.name, l.unitPrice, l.visitId]).sort()).toEqual([["Heads", 20, visit.id], ["Valve rebuild", 700, visit.id]])
    expect(await callApi(office(), visitsMarkClosed, { id: visit.id })).toMatchObject({ status: "completed", amount: 780 })
    const { data, job } = await facts(jobId)
    expect(job.row.total).toBe(780)
    expect(jobCollect(job, data).plan.amount).toBe(780)
    await callApi(office(), paymentsRecord, { jobId, visitId: visit.id, amount: 780, method: "check" })
    expect((await facts(jobId)).job.row.owed).toBe(0)
  })

  it("a return visit after the first is work of its own, at its own price", async () => {
    const jobId = await approvedJob()
    await callApi(office(), visitsCreate, { jobId, serviceKey: "repair" })
    const second = await callApi(office(), visitsCreate, { jobId, serviceKey: "repair" })
    expect(second.amount).toBe(145)
    expect((await facts(jobId)).job.row.total).toBe(925)
  })

  it("approving a quote whose job was canceled in the meantime makes a new job, never work on a canceled one", async () => {
    const waiting = await callApi(office(), jobsCreate, { customerId: "c100", serviceKey: "lights", needsQuote: true })
    const quote = await callApi(office(), quotesCreateFromJob, { jobId: waiting.id })
    await callApi(office(), quotesUpdateLines, { id: quote.id, lines: [{ name: "Roofline", quantity: 1, unitPrice: 900, taxable: false }] })
    await callApi(office(), quotesSend, { id: quote.id, tell: false })
    await callApi(office(), jobsCancel, { id: waiting.id })
    const first = await callApi(office(), quotesMarkApproved, { id: quote.id })
    expect(first.jobId).not.toBe(waiting.id)
    expect((await facts(first.jobId!)).job.row).toMatchObject({ stage: "open", total: 900 })
  })
})

describe("a line added to a job with one visit", () => {
  it("is paid with that visit: the visit's price and what Collect asks are the same figure", async () => {
    const visit = await callApi(office(), visitsCreate, { customerId: "c100", serviceKey: "repair", scheduledOn: TODAY, confirm: true })
    const line = await callApi(office(), linesAdd, { jobId: visit.jobId, name: "Valve", unitPrice: 50 })
    expect(line.visitId).toBe(visit.id)
    await callApi(office(), visitsMarkClosed, { id: visit.id })
    expect((await callApi(office(), visitsGet, { id: visit.id })).amount).toBe(195)
    const { data, job } = await facts(visit.jobId)
    expect(jobCollect(job, data)).toMatchObject({ visitId: visit.id, plan: { amount: 195 } })
  })

  it("stays on the job as a whole when the job has two visits", async () => {
    const visit = await callApi(office(), visitsCreate, { customerId: "c100", serviceKey: "repair" })
    await callApi(office(), visitsCreate, { jobId: visit.jobId, serviceKey: "repair" })
    expect((await callApi(office(), linesAdd, { jobId: visit.jobId, name: "Valve", unitPrice: 50 })).visitId).toBeNull()
  })

  it("a line that was left on the job before this rule never makes the card button say more than the card is charged", async () => {
    await db.update(s.customer).set({ stripeCustomerId: "cus_1", stripePaymentMethodId: "pm_1", cardBrand: "visa", cardLast4: "4242" }).where(eq(s.customer.id, "c100"))
    const visit = await callApi(office(), visitsCreate, { customerId: "c100", serviceKey: "repair", scheduledOn: TODAY, confirm: true })
    await callApi(office(), visitsMarkClosed, { id: visit.id })
    const before = await facts(visit.jobId)
    expect(jobCollect(before.job, before.data).plan.options.map((o) => o.value)).toContain("card")
    const line = await callApi(office(), linesAdd, { jobId: visit.jobId, name: "Valve", unitPrice: 50 })
    await db.update(s.lineItem).set({ visitId: null }).where(eq(s.lineItem.id, line.id))
    const { data, job } = await facts(visit.jobId)
    // the card charge takes the visit's own $145, and $195 is what is unpaid
    const { plan } = jobCollect(job, data)
    expect(plan.amount).toBe(195)
    expect(plan.options.map((o) => o.value)).not.toContain("card")
  })

  it("carries the service's own short name and its price for the yard, as New job does", async () => {
    await db.update(s.property).set({ zones: 12 }).where(eq(s.property.customerId, "c100"))
    const visit = await callApi(office(), visitsCreate, { customerId: "c100", serviceKey: "repair" })
    expect(await callApi(office(), linesAdd, { jobId: visit.jobId, serviceKey: "turn-on-8" })).toMatchObject({ name: "Spring turn-on", unitPrice: 185 })
  })

  it("an unpriced visit with two lines takes the amount paid once, not once a line", async () => {
    const visit = await callApi(office(), visitsCreate, { customerId: "c100", kind: "install", price: 0, scheduledOn: TODAY, confirm: true })
    await callApi(office(), linesAdd, { jobId: visit.jobId, name: "Drip zone" })
    await callApi(office(), visitsMarkClosed, { id: visit.id })
    await callApi(office(), paymentsRecord, { jobId: visit.jobId, visitId: visit.id, amount: 400, method: "check" })
    expect((await facts(visit.jobId)).job.row).toMatchObject({ total: 400, owed: 0 })
  })
})

describe("a visit of a service added in Settings", () => {
  it("is called by the service's name on the Schedule and every visit screen, never Other", async () => {
    const [like] = await db.select().from(s.service).where(eq(s.service.key, "water-efficiency"))
    await db.insert(s.service).values({ ...like!, id: "svc_valve", key: "valve-check", name: "Valve check", price: 80, active: true })
    const placed = await callApi(office(), visitsCreate, { customerId: "c100", serviceKey: "valve-check", scheduledOn: TODAY, confirm: true })
    const waiting = await callApi(office(), visitsCreate, { customerId: "c100", serviceKey: "valve-check" })
    const data = await getLiveAdminData(office())
    const world = scheduleWorldOf(data, NOW)
    expect(kindLabel(data.visits.find((v) => v.id === placed.id)!)).toBe("Valve check")
    expect(world.visits.find((v) => v.id === placed.id)!.service).toBe("Valve check")
    expect(world.unscheduled.find((v) => v.id === waiting.id)!.service).toBe("Valve check")
  })
})

describe("a Season Pass sold with no days", () => {
  it.each([
    ["in winter", "2026-12-29", ["turn-on", "blowout"]],
    ["in July", "2026-07-10", ["blowout", "turn-on"]],
  ])("sold %s, its visits read in the order they come", async (_when, soldOn, order) => {
    const [yard] = await db.select().from(s.property).where(eq(s.property.customerId, "c100"))
    const own = { organizationId: yard!.organizationId, customerId: "c100", propertyId: yard!.id }
    const id = `job_order_${soldOn}`
    await db.insert(s.job).values({ ...own, id, source: "office", season: 2027, passNumber: `TH-2027-${soldOn.slice(5).replace("-", "")}`, soldOn })
    // the rows come back by id, so whichever kind has the lower id would lead
    const visit = { ...own, jobId: id, status: "unscheduled" as const, durationMinutes: 60 }
    await db.insert(s.visit).values([{ ...visit, id: `${id}_1`, kind: order[1] as "blowout" }, { ...visit, id: `${id}_2`, kind: order[0] as "blowout" }])
    const data = await getLiveAdminData(office())
    expect(jobFacts(data, id, NOW)!.visits.map((v) => v.kind)).toEqual(order)
  })
})

describe("a line sold from a service", () => {
  it("reaches the office's screens with the service it came from", async () => {
    const made = await callApi(office(), visitsCreate, { customerId: "c100", serviceKey: "repair" })
    const [service] = await db.select().from(s.service).where(eq(s.service.key, "repair"))
    const data = await getLiveAdminData(office())
    expect(data.jobs!.find((j) => j.id === made.jobId)!.lines![0]!.serviceId).toBe(service!.id)
  })
})

describe("canceling the only line of a job", () => {
  it("leaves a job whose visit is still ahead open, so another line can go on it", async () => {
    const visit = await callApi(office(), visitsCreate, { customerId: "c100", serviceKey: "repair" })
    const [line] = await liveLines(visit.jobId)
    await callApi(office(), linesCancel, { id: line!.id })
    const { job } = await facts(visit.jobId)
    expect(job.row.stage).not.toBe("cancelled")
    expect(job.canEditLines).toBe(true)
    expect(await callApi(office(), linesAdd, { jobId: visit.jobId, name: "Diagnosis", unitPrice: 90 })).toMatchObject({ jobTotal: 90 })
  })
})

describe("a request for a yard with more zones than the base price covers", () => {
  it("Send a quote starts at the yard's price, as Create job does, with no zone band in its name", async () => {
    await db.update(s.property).set({ zones: 12 }).where(eq(s.property.customerId, "c100"))
    const request = await callApi(office(), requestsCreate, { firstName: "Dana", email: "dana@example.com", contact: "email", serviceKey: "turn-on-8", source: "booking-quote" } as never)
    const quote = await callApi(office(), requestsSendQuote, { id: request.id })
    expect(quote.serviceName).toBe("Spring turn-on & system check")
    expect(quote.lines).toMatchObject([{ name: "Spring turn-on", unitPrice: 185 }])
  })
})

describe("a request whose address was typed in one box", () => {
  it("keeps the street, the city and the ZIP apart, and the quote's yard is in that city", async () => {
    const request = await callApi(office(), requestsCreate, { firstName: "Rosa", email: "rosa.box@example.com", contact: "email", serviceName: "Repair", street: "200 Spruce Ct, Lafayette, CO 80026", source: "contact-form" } as never)
    expect((await db.select().from(s.request).where(eq(s.request.id, request.id)))[0]).toMatchObject({ street: "200 Spruce Ct", town: "Lafayette", zip: "80026" })
    const quote = await callApi(office(), requestsSendQuote, { id: request.id })
    const [row] = await db.select().from(s.quote).where(eq(s.quote.id, quote.id))
    expect((await db.select().from(s.property).where(eq(s.property.id, row!.propertyId)))[0]).toMatchObject({ address: "200 Spruce Ct", town: "Lafayette" })
  })

  it("a request kept before that is read the same way when it becomes a quote", async () => {
    const request = await callApi(office(), requestsCreate, { firstName: "Old", email: "old.box@example.com", contact: "email", serviceName: "Repair", street: "9 Pine St", source: "contact-form" } as never)
    await db.update(s.request).set({ street: "9 Pine St, Longmont, CO 80501", town: null, zip: null }).where(eq(s.request.id, request.id))
    const quote = await callApi(office(), requestsSendQuote, { id: request.id })
    const [row] = await db.select().from(s.quote).where(eq(s.quote.id, quote.id))
    expect((await db.select().from(s.property).where(eq(s.property.id, row!.propertyId)))[0]).toMatchObject({ address: "9 Pine St", town: "Longmont" })
  })
})

describe("the Products and services report", () => {
  it("names a service added in Settings and water efficiency by their own names, never Other", async () => {
    const [like] = await db.select().from(s.service).where(eq(s.service.key, "water-efficiency"))
    await db.insert(s.service).values({ ...like!, id: "svc_drip", key: "drip-check", name: "Drip check", price: 80 })
    const ids: string[] = []
    for (const serviceKey of ["water-efficiency", "drip-check"]) {
      const v = await callApi(office(), visitsCreate, { customerId: "c100", serviceKey, scheduledOn: TODAY, confirm: true })
      await callApi(office(), visitsMarkClosed, { id: v.id })
      ids.push(v.id)
    }
    const { visits } = await callApi(office(), reportsProductsAndServices, {})
    expect(ids.map((id) => visits.find((v) => v.id === id)!.service)).toEqual([like!.name, "Drip check"])
  })
})
