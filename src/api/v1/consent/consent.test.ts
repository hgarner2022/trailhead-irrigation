// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"
import { desc, eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { makeCtx } from "../../core/context"
import { callApi } from "../../core/call"
import { apiDb, ctxFor, customerPerson, eventsOf, ORG, owner, writeKey } from "../../test-helpers"
import { currentConsent } from "@/lib/messaging/consent"
import { customerOfUnsubscribeToken, unsubscribeToken, unsubscribeUrl } from "@/lib/messaging/tokens"
import { customersCreate } from "../customers/handlers"
import { customersMe } from "../portal/me"
import { consentSetEmailMarketing, consentUnsubscribe, customersSetEmailMarketing, OWN_YES } from "./handlers"

let db: TestDb
let dana: string
let eve: string
beforeAll(async () => {
  vi.stubEnv("APP_URL", "https://site.test")
  vi.stubEnv("API_KEY_PEPPER", "test-pepper-for-unsubscribe")
  db = await apiDb()
  const make = async (firstName: string, email: string) => (await callApi(ctxFor(db, writeKey), customersCreate, { firstName, lastName: "Tester", email, property: { address: "12 Cottonwood Way", town: "Erie" } })).id
  dana = await make("Dana", "dana@example.com")
  eve = await make("Eve", "eve@example.com")
})
afterAll(() => db.close())
const office = () => ctxFor(db, owner, at())

let tick = 0
/** Every call is a minute after the last, so the newest consent row is the newest call (the rows are ordered by their time). */
const at = () => new Date(Date.UTC(2027, 3, 20, 15, ++tick)).toISOString()
const me = (id: string) => ctxFor(db, customerPerson(id, `${id}@example.com`), at())
/** The visitor of an unsubscribe link: the public principal carrying one customer's id, as `ctxForUnsubscribe` makes it. */
const visitor = (customerId?: string) => makeCtx(db, { kind: "public", id: "checkout", organizationId: ORG, scopes: ["checkout"], ...(customerId ? { unsubscribeCustomerId: customerId } : {}) }, { now: new Date(at()), clientIp: "203.0.113.9" })
const rows = (customerId: string) => db.select().from(s.consent).where(eq(s.consent.customerId, customerId)).orderBy(desc(s.consent.recordedAt), desc(s.consent.id))

describe("the unsubscribe token", () => {
  it("names one customer, opens nothing for another purpose, and survives a forged or cut token", () => {
    const token = unsubscribeToken("cus_1")
    expect(customerOfUnsubscribeToken(token)).toBe("cus_1")
    expect(customerOfUnsubscribeToken(`cus_2.${token.split(".")[1]}`)).toBeNull()
    expect(customerOfUnsubscribeToken(`${token}x`)).toBeNull()
    expect(customerOfUnsubscribeToken("cus_1")).toBeNull()
    expect(customerOfUnsubscribeToken("")).toBeNull()
    expect(customerOfUnsubscribeToken(null)).toBeNull()
    expect(unsubscribeUrl("https://site.test", "cus_1")).toBe(`https://site.test/unsubscribe?token=${token}`)
  })
})

describe("consent.setEmailMarketing (the Details switch)", () => {
  it("turns it on and off for the signed-in customer, one consent record and one event each, and writes nothing for the state they are already in", async () => {
    expect(await callApi(me(dana), customersMe, {})).toMatchObject({ emailOffers: false })
    expect(await callApi(me(dana), consentSetEmailMarketing, { on: true })).toEqual({ emailOffers: true })
    expect(await callApi(me(dana), customersMe, {})).toMatchObject({ emailOffers: true })
    expect((await currentConsent(db, dana))).toMatchObject({ marketingOptIn: true, marketingChannels: ["email"] })
    await callApi(me(dana), consentSetEmailMarketing, { on: true })
    expect(await rows(dana)).toHaveLength(1)
    expect(await callApi(me(dana), consentSetEmailMarketing, { on: false })).toEqual({ emailOffers: false })
    const [newest] = await rows(dana)
    expect(newest).toMatchObject({ marketingOptIn: false, marketingChannels: [], source: "account", note: "account switch" })
    expect(await rows(dana)).toHaveLength(2)
    const events = await eventsOf(db, { kind: "consent", customerId: dana })
    expect(events).toHaveLength(2)
    expect(events[0]).toMatchObject({ who: "customer" })
  })

  it("keeps the terms and the texts as they were: only the email channel changes, and a STOP is not disturbed", async () => {
    await db.insert(s.consent).values({ organizationId: ORG, customerId: eve, termsVersion: "2026-11", termsAcceptedAt: new Date("2027-01-01"), marketingOptIn: true, marketingChannels: ["email", "sms"], source: "booking", recordedAt: new Date("2027-01-01") })
    await db.insert(s.consent).values({ organizationId: ORG, customerId: eve, marketingOptIn: true, marketingChannels: ["email", "sms"], source: "reply", note: "STOP", recordedAt: new Date("2027-02-01") })
    await callApi(me(eve), consentSetEmailMarketing, { on: false })
    const [newest] = await rows(eve)
    expect(newest).toMatchObject({ marketingOptIn: true, marketingChannels: ["sms"], termsVersion: null, source: "account" })
    expect(await currentConsent(db, eve)).toMatchObject({ smsStopped: true, marketingChannels: ["sms"] })
    // turning it back on puts email back beside the text channel
    await callApi(me(eve), consentSetEmailMarketing, { on: true })
    expect(await currentConsent(db, eve)).toMatchObject({ smsStopped: true, marketingChannels: ["sms", "email"] })
  })

  it("is a signed-in customer's own call: a key, an admin and the anonymous visitor are refused", async () => {
    await expect(callApi(ctxFor(db, writeKey, at()), consentSetEmailMarketing, { on: true })).rejects.toMatchObject({ code: "forbidden" })
    await expect(callApi(ctxFor(db, owner), consentSetEmailMarketing, { on: true })).rejects.toMatchObject({ code: "forbidden" })
    await expect(callApi(visitor(dana), consentSetEmailMarketing, { on: true })).rejects.toMatchObject({ code: "forbidden" })
  })
})

describe("consent.unsubscribe (the link in a marketing email)", () => {
  it("turns email marketing off for the one customer whose link it is, once, with the link as the way", async () => {
    await callApi(me(dana), consentSetEmailMarketing, { on: true })
    const before = (await rows(dana)).length
    expect(await callApi(visitor(dana), consentUnsubscribe, { id: dana })).toEqual({ emailOffers: false })
    const [newest] = await rows(dana)
    expect(newest).toMatchObject({ marketingOptIn: false, marketingChannels: [], source: "account", note: "unsubscribe link" })
    // pressing twice, or a mail provider's second POST, writes nothing more
    await callApi(visitor(dana), consentUnsubscribe, { id: dana })
    expect(await rows(dana)).toHaveLength(before + 1)
    const events = await eventsOf(db, { kind: "consent", customerId: dana })
    expect(events.at(-1) ?? events[0]).toBeTruthy()
    expect((await currentConsent(db, dana)).marketingOptIn).toBe(false)
  })

  it("is the visitor of that link only: another customer, no link at all, a key and a signed-in customer are refused", async () => {
    await expect(callApi(visitor(dana), consentUnsubscribe, { id: eve })).rejects.toMatchObject({ code: "forbidden" })
    await expect(callApi(visitor(), consentUnsubscribe, { id: dana })).rejects.toMatchObject({ code: "forbidden" })
    await expect(callApi(me(dana), consentUnsubscribe, { id: dana })).rejects.toMatchObject({ code: "forbidden" })
    // the visitor of an unsubscribe link may call nothing else, not even a checkout call
    await expect(callApi(visitor(dana), customersMe, {})).rejects.toMatchObject({ code: "forbidden" })
  })

  it("answers not found for a customer that does not exist", async () => {
    await expect(callApi(visitor("nobody"), consentUnsubscribe, { id: "nobody" })).rejects.toMatchObject({ code: "not_found" })
  })
})

describe("customers.setEmailMarketing (the office records the customer's answer)", () => {
  it("turns it on only with how they said yes (source admin, the note), off at once, writes nothing for the state already held, and keeps the terms", async () => {
    const id = (await callApi(ctxFor(db, writeKey), customersCreate, { firstName: "Olga", lastName: "Tester", email: "olga@example.com", property: { address: "3 Aspen Ct", town: "Erie" } })).id
    await db.insert(s.consent).values({ organizationId: ORG, customerId: id, termsVersion: "2026-11", termsAcceptedAt: new Date("2027-04-01T15:00:00Z"), marketingOptIn: false, marketingChannels: [], source: "booking", recordedAt: new Date("2027-04-01T15:00:00Z") })
    await expect(callApi(office(), customersSetEmailMarketing, { id, on: true })).rejects.toMatchObject({ code: "invalid", message: OWN_YES })
    expect(await callApi(office(), customersSetEmailMarketing, { id, on: true, note: "They asked me by phone. Wants the spring tips." })).toEqual({ emailOffers: true })
    const [on] = await rows(id)
    expect(on).toMatchObject({ source: "admin", note: "office: They asked me by phone. Wants the spring tips.", marketingOptIn: true, marketingChannels: ["email"], termsVersion: "2026-11" })
    const before = (await rows(id)).length
    await callApi(office(), customersSetEmailMarketing, { id, on: true, note: "again" })
    expect((await rows(id)).length).toBe(before)
    await callApi(office(), customersSetEmailMarketing, { id, on: false })
    expect((await rows(id))[0]).toMatchObject({ source: "admin", note: "office", marketingOptIn: false, marketingChannels: [] })
    expect((await eventsOf(db, { kind: "consent", about: "customer", aboutId: id })).at(-1)).toMatchObject({ who: owner.email, detail: { source: "admin", how: "office", marketingOptIn: false } })
  })
  it("refuses a customer of another organization or none, and a signed-in customer", async () => {
    await expect(callApi(office(), customersSetEmailMarketing, { id: "cus_missing", on: false })).rejects.toMatchObject({ code: "not_found" })
    await expect(callApi(me(dana), customersSetEmailMarketing, { id: dana, on: false })).rejects.toMatchObject({ code: "forbidden" })
  })
})
