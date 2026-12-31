// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"
import { eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { callApi } from "../core/call"
import { adminKey, apiDb, ctxFor, ORG, tech } from "../test-helpers"
import { visitsCancel, visitsCreate, visitsMarkNotDone } from "./visits/office"
import { visitsList } from "./visits/handlers"
import { customersGet } from "./customers/handlers"

// The owner, Dec 31 2026: a visit marked Not done or canceled comes off the tech's list. The office keeps it.

let db: TestDb
beforeAll(async () => {
  vi.stubEnv("APP_URL", "https://site.test")
  db = await apiDb()
  await db.insert(s.person).values({ id: "person_dropper", organizationId: ORG, name: "Tess Tech", initials: "TT", email: tech.email, role: "tech", truck: "Truck 9" })
})
afterAll(() => db.close())
const me = () => ctxFor(db, tech, "2027-05-07T20:00:00Z")
const office = () => ctxFor(db, adminKey, "2027-05-07T20:00:00Z")
const mine = async () => (await callApi(me(), visitsList, {})).data.map((v) => v.id)

describe("a tech's lists after Not done or Cancel", () => {
  it("drops the visit, on a job the tech made too, and keeps the customer while another visit is theirs", async () => {
    await db.insert(s.customer).values({ id: "c_drop", organizationId: ORG, firstName: "Dee", lastName: "Ropped" })
    await db.insert(s.property).values({ id: "p_drop", organizationId: ORG, customerId: "c_drop", address: "1 Drop St", town: "Erie" })
    const first = await callApi(office(), visitsCreate, { customerId: "c_drop", kind: "repair", price: 145, personId: "person_dropper", scheduledOn: "2027-05-10", confirm: true })
    const second = await callApi(me(), visitsCreate, { customerId: "c_drop", kind: "repair", price: 145, personId: "person_dropper", scheduledOn: "2027-05-11", confirm: true })
    const third = await callApi(me(), visitsCreate, { customerId: "c_drop", kind: "repair", price: 145, personId: "person_dropper", scheduledOn: "2027-05-12", confirm: true })
    await callApi(me(), visitsMarkNotDone, { id: second.id, reason: "no-water" })
    await callApi(me(), visitsCancel, { id: third.id })
    expect(await mine()).toEqual([first.id])
    // the office still has both: the Not done one waiting for a day
    const rows = await db.select().from(s.visit).where(eq(s.visit.customerId, "c_drop"))
    expect(rows.find((v) => v.id === second.id)).toMatchObject({ status: "unscheduled" })
    expect(rows.find((v) => v.id === third.id)).toMatchObject({ status: "cancelled" })
    const seen = (await callApi(office(), visitsList, {})).data.map((v) => v.id)
    expect(seen).toContain(second.id)
  })

  it("a job the tech made leaves their lists once its only visit is canceled", async () => {
    const v = await callApi(me(), visitsCreate, { newCustomer: { firstName: "So", lastName: "Lo", property: { address: "2 Solo St", town: "Erie" } }, kind: "repair", price: 145, scheduledOn: "2027-05-13", confirm: true })
    await callApi(me(), visitsCancel, { id: v.id })
    expect(await mine()).not.toContain(v.id)
    // nothing else of theirs is with this customer, so the customer goes too
    await expect(callApi(me(), customersGet, { id: v.customerId })).rejects.toMatchObject({ code: "not_found" })
  })
})
