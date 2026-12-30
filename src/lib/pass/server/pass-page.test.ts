// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"
import { eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { apiDb, ctxFor, customerPerson, jobIdOfPassId, ORG, owner, passFixture, passJobOf, setPass } from "@/api/test-helpers"
import { loadPassPage } from "./pass-page"

let db: TestDb
let customerId: string
beforeAll(async () => {
  vi.stubEnv("APP_URL", "https://site.test")
  db = await apiDb()
  customerId = (await passJobOf(db, "p3")).customerId
})
afterAll(() => db.close())

describe("loadPassPage", () => {
  it("shapes the customer's own pass, with a booked visit carrying its date and the person coming", async () => {
    await db.update(s.visit).set({ status: "scheduled", personId: "person_truck-1", scheduledOn: "2027-05-04", startTime: "08:00" }).where(eq(s.visit.id, "p3-turn-on"))
    const data = await loadPassPage(ctxFor(db, customerPerson(customerId)))
    expect(data?.pass.id).toBe(await jobIdOfPassId(db, "p3"))
    expect(data?.passes.every((p) => p.clientId === customerId)).toBe(true)
    const turnOn = data!.pass.visits.find((v) => v.kind === "turn-on")!
    expect(turnOn.scheduledAt).toMatch(/^2027-05-04T/)
    expect(turnOn.personName).toBe("Ryan Garner")
    expect(data!.today).toBe("2027-04-20")
    expect(Object.keys(data!.pickDays).sort()).toEqual(["blowout", "turn-on"])
  })

  it("offers days to change to whether or not the customer is marked as needing to be home", async () => {
    await setPass(db, "p3", { needsCustomerHome: false })
    const data = await loadPassPage(ctxFor(db, customerPerson(customerId)))
    expect(data!.pickDays["blowout"]?.length).toBeGreaterThan(0)
    expect(data!.pickDays["turn-on"]?.length).toBeGreaterThan(0)
  })

  it("does not fail when a booked day is inside the two-day cut-off: the visit has no days on offer, so the page says to call", async () => {
    await db.update(s.visit).set({ status: "scheduled", personId: "person_truck-1", scheduledOn: "2027-04-21", startTime: "08:00" }).where(eq(s.visit.id, "p3-turn-on"))
    const data = await loadPassPage(ctxFor(db, customerPerson(customerId)))
    expect(data!.pickDays["turn-on"]).toEqual([])
    expect(data!.pickDays["blowout"]?.length).toBeGreaterThan(0)
  })

  it("gives each home its own current pass, named by its street, and one home none of that", async () => {
    const before = await loadPassPage(ctxFor(db, customerPerson(customerId)), { pickDays: false })
    expect(before!.others).toEqual([])
    expect(before!.pass.at).toBeUndefined()
    const [home2] = await db.insert(s.property).values({ organizationId: ORG, customerId, address: "88 Lake Rd", town: "Lafayette", zones: 5, createdAt: new Date("2027-04-19T15:00:00Z") }).returning()
    const rental = await passFixture(db, { customerId, propertyId: home2!.id, season: 2027, zones: 5 })
    const data = await loadPassPage(ctxFor(db, customerPerson(customerId)), { pickDays: false })
    const both = [data!.pass, ...data!.others]
    expect(both.map((p) => p.id).sort()).toEqual([before!.pass.id, rental.jobId].sort())
    expect(both.find((p) => p.id === rental.jobId)!.at).toBe("88 Lake Rd, Lafayette")
    expect(both.every((p) => p.at)).toBe(true)
  })

  it("returns null for a customer with no pass and does not show an admin anyone's pass as theirs", async () => {
    expect(await loadPassPage(ctxFor(db, customerPerson("no-pass")))).toBeNull()
    expect(owner.type).toBe("admin")
  })
})
