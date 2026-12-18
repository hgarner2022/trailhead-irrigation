// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { and, eq, or } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { callApi } from "../../core/call"
import { apiDb, ctxFor, ORG, owner, passFixture, readKey, tech, writeKey } from "../../test-helpers"
import { jobsCancel } from "../jobs/cancel"
import { quotesCreate, quotesSend, quotesUpdateLines } from "../quotes/handlers"
import { visitsCreate } from "../visits/office"
import { customersCreate, customersGet, consentsRecord } from "./handlers"
import { deleteBlocked } from "@/lib/customers/deletable"
import { customersDelete, DELETE_REFUSAL } from "./delete"

let db: TestDb
beforeAll(async () => {
  db = await apiDb()
  await db.insert(s.person).values({ id: "person_tech_delete", organizationId: ORG, name: "Tess Tech", initials: "TT", email: tech.email, role: "tech", truck: "Truck 9" })
  await db.insert(s.organization).values({ id: "org-elsewhere", name: "Other", termsVersion: "1", settings: { windows: [], bufferPercentEarly: 0, bufferPercentLate: 0, fallTownOrder: [], springTownOrder: [], messages: [] } } as typeof s.organization.$inferInsert)
})
afterAll(() => db.close())

const office = () => ctxFor(db, owner)
let n = 0
/** A new customer with a property, as the office adds one, and a note on them. */
async function fresh() {
  n += 1
  const made = await callApi(office(), customersCreate, { firstName: "Gus", lastName: `Mistake${n}`, email: `gus${n}@example.com`, phone: "303-555-0177", property: { address: `${n} Fir St`, town: "Erie" } })
  return { id: made.id, propertyId: made.properties[0]!.id }
}
const customerRows = (id: string) => db.select().from(s.customer).where(eq(s.customer.id, id))
const refused = { code: "conflict", message: DELETE_REFUSAL }

describe("customers.delete", () => {
  it("deletes a customer with nothing yet, with their property and their own story, detaches a sign-in and leaves one change-log line", async () => {
    const { id, propertyId } = await fresh()
    await db.insert(s.event).values({ organizationId: ORG, about: "customer", aboutId: id, customerId: id, kind: "note", detail: { text: "Added by mistake" }, who: owner.email })
    await db.insert(s.authUser).values({ organizationId: ORG, email: `signin-${id}@example.com`, role: "customer", customerId: id })
    expect(await db.select().from(s.queueItem).where(and(eq(s.queueItem.kind, "geocode"), eq(s.queueItem.key, propertyId)))).toHaveLength(1)

    expect(await callApi(office(), customersDelete, { id })).toEqual({ id, deleted: true })

    expect(await customerRows(id)).toEqual([])
    expect(await db.select().from(s.property).where(eq(s.property.id, propertyId))).toEqual([])
    expect(await db.select().from(s.event).where(or(eq(s.event.customerId, id), eq(s.event.aboutId, id), eq(s.event.aboutId, propertyId)))).toEqual([])
    expect(await db.select().from(s.queueItem).where(and(eq(s.queueItem.kind, "geocode"), eq(s.queueItem.key, propertyId)))).toEqual([])
    const [login] = await db.select().from(s.authUser).where(eq(s.authUser.email, `signin-${id}@example.com`))
    expect(login!.customerId).toBeNull()
    const log = await db.select().from(s.settingsChange).where(eq(s.settingsChange.field, `Gus Mistake${n}`))
    expect(log).toHaveLength(1)
    expect(log[0]).toMatchObject({ organizationId: ORG, byEmail: owner.email, fromValue: "Customer", toValue: "Deleted" })
    expect(log[0]!.at.toISOString()).toBe("2027-04-20T15:00:00.000Z")
  })

  it("a second press finds the customer gone and writes nothing more", async () => {
    const { id } = await fresh()
    await callApi(office(), customersDelete, { id })
    await expect(callApi(office(), customersDelete, { id })).rejects.toMatchObject({ code: "not_found" })
    expect(await db.select().from(s.settingsChange).where(eq(s.settingsChange.field, `Gus Mistake${n}`))).toHaveLength(1)
  })

  it("two presses at once delete once and log once", async () => {
    const { id } = await fresh()
    const both = await Promise.allSettled([callApi(office(), customersDelete, { id }), callApi(office(), customersDelete, { id })])
    expect(both.filter((r) => r.status === "fulfilled").length).toBeGreaterThanOrEqual(1)
    expect(await customerRows(id)).toEqual([])
    expect(await db.select().from(s.settingsChange).where(eq(s.settingsChange.field, `Gus Mistake${n}`))).toHaveLength(1)
  })

  const history: [string, (c: { id: string; propertyId: string }) => Promise<unknown>][] = [
    ["an open job", (c) => callApi(office(), visitsCreate, { customerId: c.id, serviceKey: "repair" })],
    ["a canceled job", async (c) => callApi(office(), jobsCancel, { id: (await callApi(office(), visitsCreate, { customerId: c.id, serviceKey: "repair" })).jobId })],
    ["a payment", (c) => db.insert(s.charge).values({ organizationId: ORG, customerId: c.id, amount: 145, status: "succeeded", method: "check" })],
    [
      "an invoice",
      async (c) => {
        const { jobId } = await callApi(office(), visitsCreate, { customerId: c.id, serviceKey: "repair" })
        await callApi(office(), jobsCancel, { id: jobId })
        await db.insert(s.invoice).values({ organizationId: ORG, jobId, customerId: c.id, number: `INV-T-${c.id.slice(0, 6)}`, lines: [], amount: 145, total: 145, sentOn: "2027-04-20", dueOn: "2027-05-04" })
      },
    ],
    [
      "a sent quote",
      async (c) => {
        const q = await callApi(office(), quotesCreate, { customerId: c.id, serviceName: "Christmas lights" })
        await callApi(office(), quotesUpdateLines, { id: q.id, lines: [{ name: "Roofline lights", quantity: 1, unitPrice: 900, taxable: false }] })
        await callApi(office(), quotesSend, { id: q.id, tell: false })
      },
    ],
    ["a Draft quote", (c) => callApi(office(), quotesCreate, { customerId: c.id, serviceName: "Christmas lights" })],
    ["a sent message", (c) => db.insert(s.messageLog).values({ organizationId: ORG, customerId: c.id, channel: "sms", kind: "note", key: "k1", to: "+13035550177", body: "Trailhead: hello", status: "sent" })],
    ["a text they sent us", (c) => db.insert(s.inboundMessage).values({ organizationId: ORG, customerId: c.id, fromPhone: "+13035550177", body: "Hi", twilioSid: `SM${c.id}` } as typeof s.inboundMessage.$inferInsert)],
    ["a consent row", (c) => callApi(office(), consentsRecord, { id: c.id, marketingOptIn: true, marketingChannels: ["email"], source: "admin" })],
    ["a Season Pass", (c) => passFixture(db, { customerId: c.id })],
    ["a pending Season Pass", (c) => passFixture(db, { customerId: c.id, status: "pending" })],
    ["a card on file", (c) => db.update(s.customer).set({ stripeCustomerId: "cus_test", stripePaymentMethodId: "pm_test", cardBrand: "visa", cardLast4: "4242" }).where(eq(s.customer.id, c.id))],
    ["a request that became work for them", (c) => db.insert(s.request).values({ organizationId: ORG, firstName: "Gus", source: "contact-form", customerId: c.id })],
  ]
  for (const [what, add] of history) {
    it(`the rule itself sees ${what} (not only the foreign keys)`, async () => {
      const c = await fresh()
      expect(await deleteBlocked(db, ORG, c.id)).toBe(false)
      await add(c)
      expect(await deleteBlocked(db, ORG, c.id)).toBe(true)
    })

    it(`refuses a customer with ${what}, in one sentence, and changes nothing`, async () => {
      const c = await fresh()
      await add(c)
      await expect(callApi(office(), customersDelete, { id: c.id })).rejects.toMatchObject(refused)
      expect(await customerRows(c.id)).toHaveLength(1)
      expect(await db.select().from(s.property).where(eq(s.property.id, c.propertyId))).toHaveLength(1)
      expect(await db.select().from(s.settingsChange).where(eq(s.settingsChange.field, `Gus Mistake${n}`))).toEqual([])
    })
  }

  it("customers.get says whether Delete is offered, by the same rule, and only to the office", async () => {
    const { id } = await fresh()
    expect((await callApi(office(), customersGet, { id })).deletable).toBe(true)
    expect((await callApi(ctxFor(db, readKey), customersGet, { id })).deletable).toBeUndefined()
    await callApi(office(), visitsCreate, { customerId: id, serviceKey: "repair" })
    expect((await callApi(office(), customersGet, { id })).deletable).toBe(false)
  })

  it("is refused to a tech and to a read-only key, and the customer stays", async () => {
    const { id } = await fresh()
    await expect(callApi(ctxFor(db, tech), customersDelete, { id })).rejects.toMatchObject({ code: "forbidden" })
    await expect(callApi(ctxFor(db, readKey), customersDelete, { id })).rejects.toMatchObject({ code: "forbidden" })
    expect(await customerRows(id)).toHaveLength(1)
  })

  it("a write key may delete one; another organization's customer is not found", async () => {
    const { id } = await fresh()
    await expect(callApi(ctxFor(db, { ...writeKey, organizationId: "org-elsewhere" }), customersDelete, { id })).rejects.toMatchObject({ code: "not_found" })
    expect(await customerRows(id)).toHaveLength(1)
    expect(await callApi(ctxFor(db, writeKey), customersDelete, { id })).toEqual({ id, deleted: true })
  })
})
