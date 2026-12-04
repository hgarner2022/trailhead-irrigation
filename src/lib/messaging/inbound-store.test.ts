// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { and, eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { apiDb, eventsOf, ORG } from "@/api/test-helpers"
import { receiveInboundText } from "./inbound-store"

let db: TestDb
const PHONE = "+13035550142"
beforeAll(async () => {
  db = await apiDb()
  await db.update(s.customer).set({ phone: PHONE }).where(eq(s.customer.id, "c100"))
})
afterAll(() => db.close())

const rows = (sid?: string) => db.select().from(s.inboundMessage).where(sid ? eq(s.inboundMessage.twilioSid, sid) : undefined)
const alerts = () => db.select().from(s.adminAlert).where(and(eq(s.adminAlert.organizationId, ORG), eq(s.adminAlert.kind, "text-reply")))
const NOW = new Date("2027-04-20T15:00:00Z")

describe("receiveInboundText", () => {
  it("stores a reply for the customer with that number, unread, with one event and one Home row", async () => {
    const r = await receiveInboundText(db, { from: PHONE, body: "Can you come Tuesday instead?", sid: "SM1", numMedia: "0" }, NOW)
    expect(r).toMatchObject({ outcome: "ignored", stored: true, customerId: "c100", ambiguous: false })
    expect((await rows("SM1"))[0]).toMatchObject({ organizationId: ORG, customerId: "c100", fromPhone: PHONE, body: "Can you come Tuesday instead?", mediaCount: 0, readAt: null, keyword: null })
    const ev = await eventsOf(db, { kind: "message.received", customerId: "c100" })
    expect(ev).toHaveLength(1)
    expect(ev[0]).toMatchObject({ about: "customer", aboutId: "c100", who: "customer", detail: { preview: "Can you come Tuesday instead?" } })
    const a = (await alerts()).filter((x) => x.key === "customer:c100")
    expect(a).toHaveLength(1)
    expect(a[0]).toMatchObject({ resolvedAt: null })
    expect(a[0]!.message).toMatch(/texted: Can you come Tuesday instead\?$/)
  })

  it("stores a repeated webhook once and adds no second event or row", async () => {
    const again = await receiveInboundText(db, { from: PHONE, body: "Can you come Tuesday instead?", sid: "SM1" }, NOW)
    expect(again).toMatchObject({ stored: false, customerId: "c100" })
    expect(await rows("SM1")).toHaveLength(1)
    expect(await eventsOf(db, { kind: "message.received", customerId: "c100" })).toHaveLength(1)
  })

  it("updates the one Home row for a second reply instead of stacking, and re-opens it when it was cleared", async () => {
    await receiveInboundText(db, { from: PHONE, body: "Thanks!", sid: "SM2" }, new Date("2027-04-20T16:00:00Z"))
    let a = (await alerts()).filter((x) => x.key === "customer:c100")
    expect(a).toHaveLength(1)
    expect(a[0]!.message).toMatch(/texted: Thanks!$/)
    await db.update(s.adminAlert).set({ resolvedAt: NOW }).where(eq(s.adminAlert.id, a[0]!.id))
    await receiveInboundText(db, { from: PHONE, body: "Also the gate is open", sid: "SM3" }, new Date("2027-04-21T16:00:00Z"))
    a = (await alerts()).filter((x) => x.key === "customer:c100")
    expect(a).toHaveLength(1)
    expect(a[0]).toMatchObject({ resolvedAt: null })
    expect(a[0]!.createdAt.toISOString()).toBe("2027-04-21T16:00:00.000Z")
  })

  it("matches a number written without the plus", async () => {
    const r = await receiveInboundText(db, { from: "3035550142", body: "hi", sid: "SM4" }, NOW)
    expect(r.customerId).toBe("c100")
    expect((await rows("SM4"))[0]!.fromPhone).toBe(PHONE)
  })

  it("stores a number no customer has with no customer, no event, and a Home row keyed by the number", async () => {
    const r = await receiveInboundText(db, { from: "+17205550999", body: "Is this the sprinkler guy?", sid: "SM5" }, NOW)
    expect(r).toMatchObject({ stored: true, customerId: null })
    expect((await rows("SM5"))[0]).toMatchObject({ customerId: null, fromPhone: "+17205550999" })
    expect((await alerts()).find((x) => x.key === "phone:+17205550999")!.message).toBe("+17205550999 texted: Is this the sprinkler guy?")
    expect((await db.select().from(s.event).where(eq(s.event.kind, "message.received"))).every((e) => e.customerId === "c100")).toBe(true)
  })

  it("gives a shared number to the most recently active customer and records that it was ambiguous", async () => {
    await db.insert(s.customer).values({ id: "c99", organizationId: ORG, firstName: "Scott", lastName: "Turner", phone: "+13035550777" })
    await db.update(s.customer).set({ phone: "+13035550777" }).where(eq(s.customer.id, "c100"))
    await db.insert(s.messageLog).values({ organizationId: ORG, customerId: "c99", kind: "date-set", key: "amb-1", channel: "sms", to: "+13035550777", body: "x", status: "sent", createdAt: new Date("2030-01-01T00:00:00Z") })
    const r = await receiveInboundText(db, { from: "+13035550777", body: "which one", sid: "SM6" }, NOW)
    expect(r).toMatchObject({ customerId: "c99", ambiguous: true })
    expect((await rows("SM6"))[0]).toMatchObject({ customerId: "c99", ambiguous: true })
    await db.update(s.customer).set({ phone: PHONE }).where(eq(s.customer.id, "c100"))
  })

  it("keeps a picture-only text, counts the pictures and says so on the Home row", async () => {
    await receiveInboundText(db, { from: PHONE, body: "", sid: "SM7", numMedia: "2" }, NOW)
    expect((await rows("SM7"))[0]).toMatchObject({ body: "", mediaCount: 2 })
    expect((await alerts()).find((x) => x.key === "customer:c100")!.message).toMatch(/\(picture\)$/)
  })

  it("caps a very long body", async () => {
    await receiveInboundText(db, { from: PHONE, body: "a".repeat(5000), sid: "SM8" }, NOW)
    expect((await rows("SM8"))[0]!.body).toHaveLength(1600)
  })

  it("does not store a text with no sid, and never throws", async () => {
    const before = (await rows()).length
    expect(await receiveInboundText(db, { from: PHONE, body: "no sid" })).toMatchObject({ stored: false })
    expect(await receiveInboundText(db, { from: "", body: "" })).toMatchObject({ stored: false })
    expect((await rows()).length).toBe(before)
  })
})

describe("STOP and START", () => {
  it("still write a consent row, are stored already read, and raise no Home row or event", async () => {
    const alertsBefore = (await alerts()).length
    const eventsBefore = (await eventsOf(db, { kind: "message.received" })).length
    const stop = await receiveInboundText(db, { from: PHONE, body: "STOP", sid: "SMstop" }, NOW)
    expect(stop).toMatchObject({ outcome: "stop", stored: true })
    expect((await rows("SMstop"))[0]).toMatchObject({ keyword: "stop", readBy: "system" })
    expect((await rows("SMstop"))[0]!.readAt).not.toBeNull()
    const consents = await db.select().from(s.consent).where(and(eq(s.consent.customerId, "c100"), eq(s.consent.source, "reply")))
    expect(consents.map((c) => c.note)).toContain("STOP")
    // a repeat webhook adds neither a second consent row nor a second stored text
    await receiveInboundText(db, { from: PHONE, body: "STOP", sid: "SMstop" }, NOW)
    expect((await db.select().from(s.consent).where(and(eq(s.consent.customerId, "c100"), eq(s.consent.source, "reply")))).length).toBe(consents.length)
    expect(await rows("SMstop")).toHaveLength(1)
    const start = await receiveInboundText(db, { from: PHONE, body: "start", sid: "SMstart" }, NOW)
    expect(start).toMatchObject({ outcome: "start", stored: true })
    expect((await alerts()).length).toBe(alertsBefore)
    expect((await eventsOf(db, { kind: "message.received" })).length).toBe(eventsBefore)
  })
})
