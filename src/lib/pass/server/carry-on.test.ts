// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { apiDb, eventsOf, linesOfJob, ORG, passFixture } from "@/api/test-helpers"
import { carryPassesOn } from "./carry-on"

let db: TestDb
beforeAll(async () => {
  db = await apiDb()
})
afterAll(() => db.close())

const NOW = new Date("2027-11-20T17:00:00Z")
const TODAY = "2027-11-20"

async function customerWithPass(name: string, over: { season?: number; inspection?: boolean; zones?: number } = {}) {
  const [c] = await db.insert(s.customer).values({ organizationId: ORG, firstName: name, lastName: "Carry", email: `${name.toLowerCase()}@example.com` }).returning()
  await db.insert(s.property).values({ organizationId: ORG, customerId: c!.id, address: `${name} Ash St`, town: "Erie", zones: over.zones ?? 7 })
  const pass = await passFixture(db, { customerId: c!.id, season: over.season ?? 2027, inspection: over.inspection, zones: over.zones ?? 7 })
  return { customer: c!, pass }
}
const finish = (jobId: string) => db.update(s.visit).set({ status: "completed" }).where(eq(s.visit.jobId, jobId))
const jobsOf = (customerId: string) => db.select().from(s.job).where(eq(s.job.customerId, customerId))

describe("carryPassesOn", () => {
  it("makes next season's pass for a finished pass, with the inspection and preferences carried, and tells nobody", async () => {
    const { customer, pass } = await customerWithPass("Ann", { inspection: true })
    await finish(pass.jobId)
    await db.update(s.visit).set({ preference: "later" }).where(eq(s.visit.jobId, pass.jobId))
    const messagesBefore = (await db.select().from(s.messageLog)).length
    const eventsBefore = (await db.select().from(s.event)).length
    await carryPassesOn(db, { organizationId: ORG, today: TODAY, now: NOW })
    const next = (await jobsOf(customer.id)).find((j) => j.season === 2028)!
    expect(next).toMatchObject({ source: "renewal", renewsJobId: pass.jobId, soldOn: TODAY, cancelledAt: null })
    const visits = await db.select().from(s.visit).where(eq(s.visit.jobId, next.id))
    expect(visits.map((v) => v.kind).sort()).toEqual(["blowout", "inspection", "turn-on"])
    for (const v of visits) expect(v).toMatchObject({ status: "unscheduled", scheduledOn: null, startTime: null, personId: null })
    expect(visits.find((v) => v.kind === "turn-on")!.preference).toBe("later")
    expect(visits.find((v) => v.kind === "blowout")!.preference).toBe("later")
    expect((await linesOfJob(db, next.id)).length).toBe(3)
    expect(await eventsOf(db, { kind: "job.sold", jobId: next.id })).toMatchObject([{ who: "system", detail: { source: "renewal", auto: true, season: 2028, renewsJobId: pass.jobId } }])
    // nothing reaches the customer: no message, no consent event, and only the one event about the new job
    expect((await db.select().from(s.messageLog)).length).toBe(messagesBefore)
    expect((await eventsOf(db, { customerId: customer.id, kind: "consent" })).length).toBe(0)
    expect((await db.select().from(s.event)).length).toBeGreaterThan(eventsBefore)
  })

  it("makes only the turn-on and the blowout when the old pass had no inspection", async () => {
    const { customer, pass } = await customerWithPass("Bea")
    await finish(pass.jobId)
    await carryPassesOn(db, { organizationId: ORG, today: TODAY, now: NOW })
    const next = (await jobsOf(customer.id)).find((j) => j.season === 2028)!
    expect((await db.select().from(s.visit).where(eq(s.visit.jobId, next.id))).map((v) => v.kind).sort()).toEqual(["blowout", "turn-on"])
  })

  it("leaves a pass with a visit still waiting this year alone", async () => {
    const { customer } = await customerWithPass("Cy")
    await carryPassesOn(db, { organizationId: ORG, today: TODAY, now: NOW })
    expect((await jobsOf(customer.id)).length).toBe(1)
  })

  it("leaves a pass alone while a visit is not finished, even when its year is over or the visit is Late", async () => {
    const { customer, pass } = await customerWithPass("Di", { season: 2026 })
    await carryPassesOn(db, { organizationId: ORG, today: TODAY, now: NOW })
    expect((await jobsOf(customer.id)).length).toBe(1)
    await db.update(s.visit).set({ status: "not-closed" }).where(eq(s.visit.jobId, pass.jobId))
    await carryPassesOn(db, { organizationId: ORG, today: TODAY, now: NOW })
    expect((await jobsOf(customer.id)).length).toBe(1)
  })

  it("carries on when one visit is complete and the other was skipped", async () => {
    const { customer, pass } = await customerWithPass("Hal")
    const visits = await db.select().from(s.visit).where(eq(s.visit.jobId, pass.jobId))
    await db.update(s.visit).set({ status: "completed" }).where(eq(s.visit.id, visits[0]!.id))
    await carryPassesOn(db, { organizationId: ORG, today: TODAY, now: NOW })
    expect((await jobsOf(customer.id)).length).toBe(1)
    await db.update(s.visit).set({ status: "skipped" }).where(eq(s.visit.id, visits[1]!.id))
    await carryPassesOn(db, { organizationId: ORG, today: TODAY, now: NOW })
    expect((await jobsOf(customer.id)).map((j) => j.season).sort()).toEqual([2027, 2028])
  })

  it("does not carry on a canceled pass", async () => {
    const { customer, pass } = await customerWithPass("Ed")
    await finish(pass.jobId)
    await db.update(s.job).set({ cancelledAt: NOW }).where(eq(s.job.id, pass.jobId))
    await carryPassesOn(db, { organizationId: ORG, today: TODAY, now: NOW })
    expect((await jobsOf(customer.id)).length).toBe(1)
  })

  it("does not carry on a customer marked Do not service, and does once the mark is cleared", async () => {
    const { customer, pass } = await customerWithPass("Dot")
    await finish(pass.jobId)
    await db.update(s.customer).set({ doNotServiceAt: NOW, doNotServiceReason: "Asked us not to come back" }).where(eq(s.customer.id, customer.id))
    await carryPassesOn(db, { organizationId: ORG, today: TODAY, now: NOW })
    expect((await jobsOf(customer.id)).length).toBe(1)
    await db.update(s.customer).set({ doNotServiceAt: null, doNotServiceReason: null }).where(eq(s.customer.id, customer.id))
    await carryPassesOn(db, { organizationId: ORG, today: TODAY, now: NOW })
    expect((await jobsOf(customer.id)).map((j) => j.season).sort()).toEqual([2027, 2028])
  })

  it("does not carry on a customer who already holds a later season", async () => {
    const { customer, pass } = await customerWithPass("Flo")
    await finish(pass.jobId)
    await passFixture(db, { customerId: customer.id, season: 2028 })
    await carryPassesOn(db, { organizationId: ORG, today: TODAY, now: NOW })
    expect((await jobsOf(customer.id)).length).toBe(2)
  })

  it("makes nothing the second time", async () => {
    const { customer, pass } = await customerWithPass("Gus")
    await finish(pass.jobId)
    await carryPassesOn(db, { organizationId: ORG, today: TODAY, now: NOW })
    expect((await jobsOf(customer.id)).length).toBe(2)
    const again = await carryPassesOn(db, { organizationId: ORG, today: TODAY, now: NOW })
    expect(again).toBe(0)
    expect((await jobsOf(customer.id)).length).toBe(2)
  })

  it("does not make next season's pass again after somebody canceled it", async () => {
    const { customer, pass } = await customerWithPass("Gus")
    await finish(pass.jobId)
    await carryPassesOn(db, { organizationId: ORG, today: TODAY, now: NOW })
    await db.update(s.job).set({ cancelledAt: NOW }).where(eq(s.job.renewsJobId, pass.jobId))
    await carryPassesOn(db, { organizationId: ORG, today: "2027-11-21", now: new Date("2027-11-21T17:00:00Z") })
    await carryPassesOn(db, { organizationId: ORG, today: "2028-03-01", now: new Date("2028-03-01T17:00:00Z") })
    expect((await jobsOf(customer.id)).map((j) => j.season).sort()).toEqual([2027, 2028])
  })

  it("does not go back to an older pass when a later one sold by hand was canceled", async () => {
    const { customer, pass } = await customerWithPass("Ida", { season: 2026 })
    await finish(pass.jobId)
    const later = await passFixture(db, { customerId: customer.id, season: 2027, zones: 7 })
    await db.update(s.job).set({ cancelledAt: NOW }).where(eq(s.job.id, later.jobId))
    await carryPassesOn(db, { organizationId: ORG, today: TODAY, now: NOW })
    expect((await jobsOf(customer.id)).length).toBe(2)
  })

  it("carries on the pass a mover bought for the new house, and not the canceled one", async () => {
    const { customer, pass: old } = await customerWithPass("Jo")
    await finish(old.jobId)
    await db.update(s.job).set({ cancelledAt: NOW }).where(eq(s.job.id, old.jobId))
    const bought = await passFixture(db, { customerId: customer.id, season: 2027, zones: 9 })
    await finish(bought.jobId)
    await carryPassesOn(db, { organizationId: ORG, today: TODAY, now: NOW })
    expect((await jobsOf(customer.id)).filter((j) => j.season === 2028).map((j) => j.renewsJobId)).toEqual([bought.jobId])
  })

  it("carries on each home's pass by itself, once, and one canceled at one home leaves the other alone", async () => {
    const { customer, pass: first } = await customerWithPass("Kit")
    const [second] = await db.insert(s.property).values({ organizationId: ORG, customerId: customer.id, address: "Kit Lake Rd", town: "Lafayette", zones: 5 }).returning()
    const rental = await passFixture(db, { customerId: customer.id, propertyId: second!.id, season: 2027, zones: 5 })
    await finish(first.jobId)
    await finish(rental.jobId)
    await carryPassesOn(db, { organizationId: ORG, today: TODAY, now: NOW })
    const next = async () => (await jobsOf(customer.id)).filter((j) => j.season === 2028)
    expect((await next()).map((j) => [j.propertyId, j.renewsJobId]).sort()).toEqual([[first.propertyId, first.jobId], [second!.id, rental.jobId]].sort())
    await db.update(s.job).set({ cancelledAt: NOW }).where(eq(s.job.id, (await next()).find((j) => j.propertyId === second!.id)!.id))
    await carryPassesOn(db, { organizationId: ORG, today: TODAY, now: NOW })
    expect(await next()).toHaveLength(2)
  })

  it("queues no message for anyone", async () => {
    expect((await db.select().from(s.messageLog).where(eq(s.messageLog.kind, "purchase-confirmation"))).filter((m) => m.createdAt >= NOW).length).toBe(0)
  })
})
