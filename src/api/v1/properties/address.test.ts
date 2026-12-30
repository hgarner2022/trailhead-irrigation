// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { and, eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { ADDRESS_NEEDED } from "@/lib/admin/address-needed"
import { eventWords } from "@/lib/events/words"
import { enqueueMissingGeocodes, geocodeProperty } from "@/lib/geocode"
import { callApi } from "../../core/call"
import { apiDb, ctxFor, eventsOf, ORG, owner, writeKey } from "../../test-helpers"
import { propertiesAtAddress, propertiesUpdate } from "./handlers"

let db: TestDb
let id: string
beforeAll(async () => {
  db = await apiDb()
  id = (await db.select().from(s.property).where(eq(s.property.customerId, "c100")))[0]!.id
})
beforeEach(async () => {
  await db.update(s.property).set({ address: "480 Briggs St", town: "Erie", lat: 40.05, lng: -105.05, geocodedAt: new Date("2027-01-01T00:00:00Z") }).where(eq(s.property.id, id))
  await db.delete(s.event).where(eq(s.event.aboutId, id))
  await db.delete(s.queueItem).where(eq(s.queueItem.kind, "geocode"))
})
afterAll(() => db.close())

const row = async () => (await db.select().from(s.property).where(eq(s.property.id, id)))[0]!
const lookups = () => db.select().from(s.queueItem).where(and(eq(s.queueItem.kind, "geocode")))
const words = async () => (await eventsOf(db, { kind: "property.edited", aboutId: id })).map((e) => eventWords(e as never).what)

describe("properties.update, the address", () => {
  it("corrects the street and town, forgets the old point, and looks the new one up every time it changes", async () => {
    const out = await callApi(ctxFor(db, owner), propertiesUpdate, { id, address: "  482  Briggs St ", town: "Lafayette" })
    expect(out).toMatchObject({ address: "482 Briggs St", town: "Lafayette" })
    expect(await row()).toMatchObject({ lat: null, lng: null, geocodedAt: null })
    await callApi(ctxFor(db, owner), propertiesUpdate, { id, address: "484 Briggs St" })
    expect((await lookups()).map((q) => q.payload)).toEqual([{ propertyId: id }, { propertyId: id }])
    expect(await words()).toEqual(expect.arrayContaining([expect.stringContaining("Address changed from 480 Briggs St, Erie to 482 Briggs St, Lafayette")]))
  })
  it("says an address was added when there was none, and names the yard facts saved with it", async () => {
    await db.update(s.property).set({ address: ADDRESS_NEEDED }).where(eq(s.property.id, id))
    await callApi(ctxFor(db, owner), propertiesUpdate, { id, address: "480 Briggs St", controller: "Hunter by the door" })
    expect((await words())[0]).toContain("Address added: 480 Briggs St, Erie. Property details changed: controller")
  })
  it("the same address changes nothing and keeps the point", async () => {
    await callApi(ctxFor(db, owner), propertiesUpdate, { id, address: "480 Briggs St", town: "Erie" })
    expect(await row()).toMatchObject({ lat: 40.05 })
    expect(await lookups()).toHaveLength(0)
    expect(await words()).toHaveLength(0)
  })
  it("refuses the words for a missing address, and an address this customer already has", async () => {
    await expect(callApi(ctxFor(db, owner), propertiesUpdate, { id, address: ADDRESS_NEEDED })).rejects.toMatchObject({ code: "invalid" })
    const [second] = await db.insert(s.property).values({ organizationId: ORG, customerId: "c100", address: "77 Second Home Rd", town: "Erie" }).returning()
    await expect(callApi(ctxFor(db, writeKey), propertiesUpdate, { id, address: "77 second home road" })).rejects.toMatchObject({ code: "conflict" })
    expect((await row()).address).toBe("480 Briggs St")
    await db.delete(s.property).where(eq(s.property.id, second!.id))
  })
})

describe("properties.atAddress", () => {
  it("names another customer there, never the property's own, and nobody elsewhere", async () => {
    const [c] = await db.insert(s.customer).values({ organizationId: ORG, firstName: "Nora", lastName: "Neighbor" }).returning()
    await db.insert(s.property).values({ organizationId: ORG, customerId: c!.id, address: "500 Briggs Street", town: "Erie" })
    const ask = (address: string, town: "Erie" | "Lafayette" = "Erie") => callApi(ctxFor(db, owner), propertiesAtAddress, { propertyId: id, address, town })
    expect((await ask("500 briggs st.")).customer).toEqual({ id: c!.id, name: "Nora Neighbor" })
    expect((await ask("500 briggs st.", "Lafayette")).customer).toBeNull()
    expect((await ask("480 Briggs St")).customer).toBeNull()
  })
})

describe("the lookup", () => {
  it("does not keep a point for an address that was corrected while it was looked up", async () => {
    await db.update(s.property).set({ lat: null, lng: null, geocodedAt: null }).where(eq(s.property.id, id))
    const places = vi.fn(async () => {
      await db.update(s.property).set({ address: "482 Briggs St" }).where(eq(s.property.id, id))
      return { lat: 1, lng: 2 }
    })
    await geocodeProperty(db, id, { places })
    expect(await row()).toMatchObject({ address: "482 Briggs St", lat: null, geocodedAt: null })
  })
  it("never looks up a property with no address yet", async () => {
    await db.update(s.property).set({ address: ADDRESS_NEEDED, lat: null, lng: null, geocodedAt: null }).where(eq(s.property.id, id))
    const places = vi.fn()
    await geocodeProperty(db, id, { places })
    expect(places).not.toHaveBeenCalled()
    await enqueueMissingGeocodes(db)
    expect((await lookups()).map((q) => q.key)).not.toContain(id)
  })
})
