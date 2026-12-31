// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { and, eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import type { PublicPrincipal } from "@/lib/auth/types"
import { receiveInboundText } from "@/lib/messaging/inbound-store"
import { callApi } from "../../core/call"
import { apiDb, ctxFor, customerPerson, eventsOf, ORG, owner, readKey, tech, writeKey } from "../../test-helpers"
import { messagesSend } from "../messages/handlers"
import { conversationsGet, conversationsList, conversationsMarkRead, conversationsMarkUnread } from "./handlers"

const PHONE = "+13035550142"
const UNKNOWN = "+17205550999"
const OTHER = "org-two-way"
let db: TestDb
const publicP: PublicPrincipal = { kind: "public", id: "checkout", organizationId: ORG, scopes: ["checkout"] }
const list = (p: Parameters<typeof ctxFor>[1], input: Record<string, unknown> = {}) => callApi(ctxFor(db, p), conversationsList, input as never)
const get = (p: Parameters<typeof ctxFor>[1], id: string, input: Record<string, unknown> = {}) => callApi(ctxFor(db, p), conversationsGet, { id, ...input } as never)
const read = (p: Parameters<typeof ctxFor>[1], id: string) => callApi(ctxFor(db, p), conversationsMarkRead, { id })
const unread = (p: Parameters<typeof ctxFor>[1], id: string) => callApi(ctxFor(db, p), conversationsMarkUnread, { id })
const alert = async (key: string) => (await db.select().from(s.adminAlert).where(and(eq(s.adminAlert.kind, "text-reply"), eq(s.adminAlert.key, key))))[0]
const inbound = (from: string, body: string, sid: string, at: string) => receiveInboundText(db, { from, body, sid }, new Date(at))

beforeAll(async () => {
  db = await apiDb()
  await db.update(s.customer).set({ phone: PHONE, email: "andrea@example.com" }).where(eq(s.customer.id, "c100"))
  await db.insert(s.customer).values({ id: "c-bob", organizationId: ORG, firstName: "Bob", lastName: "Brown", phone: "+13035550333" })
  await db.insert(s.person).values([
    { id: "person_tech_x", organizationId: ORG, name: "Tess Tech", initials: "TT", email: tech.email, role: "tech", truck: "Truck 9" },
    { id: "person_tech_y", organizationId: ORG, name: "Yan Tech", initials: "YT", email: "other.tech@example.com", role: "tech" },
  ])
  await db.update(s.person).set({ name: "Ryan Garner" }).where(eq(s.person.email, "owner@example.com"))
  const [v] = await db.select().from(s.visit).where(eq(s.visit.id, "p1-turn-on"))
  await db.update(s.visit).set({ personId: "person_tech_x" }).where(eq(s.visit.id, "p1-turn-on"))
  expect(v!.customerId).toBe("c100")
  await db.insert(s.organization).values({ id: OTHER, name: "Other", termsVersion: "1", settings: { windows: [], bufferPercentEarly: 0, bufferPercentLate: 0, fallTownOrder: [], springTownOrder: [], messages: [] } })
  await db.insert(s.inboundMessage).values({ organizationId: OTHER, fromPhone: PHONE, body: "other org", twilioSid: "SMother" })
  // an automatic text before anyone replies: not an inbox row yet
  await db.insert(s.messageLog).values({ organizationId: ORG, customerId: "c100", visitId: "p1-turn-on", kind: "date-set", key: "auto-1", channel: "sms", to: PHONE, body: "Trailhead: your spring turn-on is Tue, Apr 27", status: "sent", deliveryStatus: "delivered", createdAt: new Date("2027-04-20T10:00:00Z"), sentAt: new Date("2027-04-20T10:00:00Z") })
  await db.insert(s.messageLog).values({ organizationId: ORG, customerId: "c100", kind: "receipt", key: "rcpt-1", channel: "sms", to: PHONE, body: "Trailhead: Receipt: $145 for your spring turn-on", status: "sent", createdAt: new Date("2027-04-20T10:30:00Z"), sentAt: new Date("2027-04-20T10:30:00Z") })
  await db.insert(s.messageLog).values({ organizationId: ORG, customerId: "c100", kind: "date-set", key: "auto-mail", channel: "email", to: "andrea@example.com", subject: "x", body: "an email", status: "sent", createdAt: new Date("2027-04-20T10:40:00Z") })
})
afterAll(() => db.close())
beforeEach(() => {
  vi.stubEnv("TEXTS_PAUSED", "")
  vi.stubEnv("APP_URL", "https://trail.test")
})

describe("conversations.list", () => {
  it("is empty before anyone replies, even for a customer who got automatic texts", async () => {
    expect(await list(owner)).toEqual({ data: [], next_cursor: null, unreadCount: 0 })
  })

  it("lists a customer's conversation and an unknown number's, newest first, unread, never another organization's", async () => {
    await inbound(PHONE, "Can you come Tuesday instead?", "SM1", "2027-04-20T11:00:00Z")
    await inbound(UNKNOWN, "Is this the sprinkler guy?", "SM2", "2027-04-20T12:00:00Z")
    const r = await list(owner)
    expect(r.unreadCount).toBe(2)
    expect(r.data.map((c) => c.id)).toEqual([`phone:${UNKNOWN}`, "customer:c100"])
    expect(r.data[0]).toMatchObject({ customerId: null, name: "Unknown", unknown: true, phone: UNKNOWN, unread: true, count: 1, last: { preview: "Is this the sprinkler guy?", direction: "in" } })
    expect(r.data[1]).toMatchObject({ customerId: "c100", name: "Andrea Dalton", unknown: false, phone: PHONE, street: expect.any(String), unread: true, unreadCount: 1, last: { preview: "Can you come Tuesday instead?", direction: "in" } })
    // the automatic texts (not the email) are in the count: date-set, receipt, reply
    expect(r.data[1]!.count).toBe(3)
  })

  it("filters to unread, and searches by name, street or phone digits", async () => {
    const street = (await list(owner)).data.find((c) => c.customerId === "c100")!.street!
    expect((await list(owner, { q: "andrea" })).data.map((c) => c.id)).toEqual(["customer:c100"])
    expect((await list(owner, { q: street.split(" ")[1]!.toLowerCase() })).data.map((c) => c.id)).toContain("customer:c100")
    expect((await list(owner, { q: "(303) 555-0142" })).data.map((c) => c.id)).toEqual(["customer:c100"])
    expect((await list(owner, { q: "720555" })).data.map((c) => c.id)).toEqual([`phone:${UNKNOWN}`])
    expect((await list(owner, { q: "nobody" })).data).toEqual([])
    expect((await list(owner, { unread: true })).data).toHaveLength(2)
  })

  it("pages with a cursor", async () => {
    const first = await list(owner, { limit: 1 })
    expect(first.data).toHaveLength(1)
    expect(first.next_cursor).not.toBeNull()
    const second = await list(owner, { limit: 1, cursor: first.next_cursor! })
    expect(second.data.map((c) => c.id)).toEqual(["customer:c100"])
    expect(second.next_cursor).toBeNull()
  })

  it("is for people and keys with the read scope: a customer and the checkout visitor are refused", async () => {
    await expect(list(customerPerson("c100"))).rejects.toMatchObject({ code: "forbidden" })
    await expect(list(publicP)).rejects.toMatchObject({ code: "forbidden" })
    await expect(get(customerPerson("c100"), "customer:c100")).rejects.toMatchObject({ code: "forbidden" })
    await expect(get(publicP, "customer:c100")).rejects.toMatchObject({ code: "forbidden" })
  })
})

describe("conversations.get", () => {
  it("keeps a typed text that practice mode did not send, read as Not sent, and leaves automatic skipped texts out", async () => {
    const sent = await callApi(ctxFor(db, owner, "2027-04-20T13:00:00Z"), messagesSend, { customerId: "c100", kind: "note", text: "Yes, Tuesday works." })
    await db.update(s.messageLog).set({ createdAt: new Date("2027-04-20T13:00:00Z"), status: "skipped", error: "contact nobody" }).where(eq(s.messageLog.id, sent.id))
    const [receipt] = await db.select({ id: s.messageLog.id, status: s.messageLog.status }).from(s.messageLog).where(eq(s.messageLog.kind, "receipt"))
    await db.update(s.messageLog).set({ status: "skipped" }).where(eq(s.messageLog.id, receipt!.id))
    const t = await get(owner, "customer:c100")
    expect(t.messages.at(-1)).toMatchObject({ direction: "out", kind: "note", delivery: { label: "Not sent", trouble: false } })
    expect(t.messages.map((m) => m.kind)).not.toContain("receipt")
    // put the shared rows back for the tests after this one
    await db.update(s.messageLog).set({ status: receipt!.status }).where(eq(s.messageLog.id, receipt!.id))
    await db.delete(s.messageLog).where(eq(s.messageLog.id, sent.id))
  })

  it("returns the thread oldest first with who sent each text, delivery in words and what it is about, and no emails", async () => {
    const sent = await callApi(ctxFor(db, owner, "2027-04-20T13:00:00Z"), messagesSend, { customerId: "c100", kind: "note", text: "Yes, Tuesday works." })
    // the send stamps the real clock; the test fixes it to the day it pretends to be
    await db.update(s.messageLog).set({ createdAt: new Date("2027-04-20T13:00:00Z") }).where(eq(s.messageLog.id, sent.id))
    const t = await get(owner, "customer:c100")
    expect(t.messages.map((m) => m.body)).toEqual([
      "Trailhead: your spring turn-on is Tue, Apr 27",
      "Trailhead: Receipt: $145 for your spring turn-on",
      "Can you come Tuesday instead?",
      expect.stringContaining("Yes, Tuesday works."),
    ])
    expect(t.messages[0]).toMatchObject({ direction: "out", sender: "Trailhead", kind: "date-set", delivery: { label: "Delivered" }, about: { type: "visit", id: "p1-turn-on" } })
    expect(t.messages[2]).toMatchObject({ direction: "in", sender: "Andrea", kind: null, delivery: null, mediaCount: 0, keyword: null })
    expect(t.messages[3]).toMatchObject({ direction: "out", sender: "Ryan", kind: "note", delivery: { label: "Queued" } })
    expect(t.truncated).toBe(false)
    expect(t.conversation).toMatchObject({ id: "customer:c100", count: 4 })
  })

  it("reading it does not mark the conversation read, and it keeps the newest texts when limited", async () => {
    await unread(owner, "customer:c100")
    const t = await get(owner, "customer:c100", { limit: 2 })
    expect(t.messages).toHaveLength(2)
    expect(t.truncated).toBe(true)
    expect(t.conversation.unread).toBe(true)
  })

  it("shows an unknown number's thread, and names a reply from a keyword", async () => {
    const t = await get(owner, `phone:${UNKNOWN}`)
    expect(t.conversation).toMatchObject({ unknown: true, name: "Unknown" })
    expect(t.messages).toMatchObject([{ direction: "in", sender: "Unknown" }])
  })

  it("is not found for a bad id, a number with no texts, or another organization's text", async () => {
    await expect(get(owner, "nonsense")).rejects.toMatchObject({ code: "not_found" })
    await expect(get(owner, "phone:+19995550000")).rejects.toMatchObject({ code: "not_found" })
    await expect(get(owner, "customer:c-bob")).rejects.toMatchObject({ code: "not_found" })
    expect((await list(owner)).data.some((c) => c.last.preview === "other org")).toBe(false)
  })

  it("puts a not-delivered text in the words of its report", async () => {
    await db.insert(s.messageLog).values({ organizationId: ORG, customerId: "c100", kind: "note", key: "bad-1", channel: "sms", to: PHONE, body: "Trailhead: did you get this", status: "sent", deliveryStatus: "undelivered", deliveryError: "30007", createdAt: new Date("2027-04-20T14:00:00Z"), sentAt: new Date("2027-04-20T14:00:00Z"), sentBy: "owner@example.com" })
    const m = (await get(owner, "customer:c100")).messages.at(-1)!
    expect(m.delivery).toEqual({ label: "Not delivered", reason: "Filtered by the carrier", trouble: true })
  })
})

describe("read state, shared by the team", () => {
  it("marking read clears it for everyone and the Home row; marking unread brings both back", async () => {
    // the owner's reply already read c100 (answering a customer reads their conversation); make a new reply
    await inbound(PHONE, "One more thing", "SM3", "2027-04-20T15:00:00Z")
    expect((await alert("customer:c100"))!.resolvedAt).toBeNull()
    expect((await list(tech)).data[0]!.unread).toBe(true)
    expect(await read(writeKey, "customer:c100")).toEqual({ id: "customer:c100", unread: false, unreadCount: 0 })
    expect((await get(owner, "customer:c100")).conversation.unread).toBe(false)
    expect((await list(owner, { unread: true })).data.map((c) => c.id)).toEqual([`phone:${UNKNOWN}`])
    expect((await alert("customer:c100"))!.resolvedAt).not.toBeNull()
    const [row] = await db.select().from(s.inboundMessage).where(eq(s.inboundMessage.twilioSid, "SM3"))
    expect(row).toMatchObject({ readBy: "api" })
    // twice is fine
    await read(owner, "customer:c100")
    await unread(owner, "customer:c100")
    expect((await get(owner, "customer:c100")).conversation).toMatchObject({ unread: true, unreadCount: 1 })
    expect((await alert("customer:c100"))!.resolvedAt).toBeNull()
  })

  it("an opt-out word counts as unread, reading it clears the Home row, and it can be marked unread again", async () => {
    const before = (await list(owner)).unreadCount
    await receiveInboundText(db, { from: "+13035550333", body: "Cancel", sid: "SMbob" }, new Date("2027-04-20T16:00:00Z"))
    expect((await list(owner)).unreadCount).toBe(before + 1)
    const t = await get(owner, "customer:c-bob")
    expect(t.messages.find((m) => m.direction === "in")).toMatchObject({ body: "Cancel", keyword: "stop" })
    expect(t.conversation).toMatchObject({ unread: true, unreadCount: 1 })
    expect(await alert("customer:c-bob")).toMatchObject({ resolvedAt: null, message: expect.stringMatching(/ texted: Cancel$/) })
    await read(owner, "customer:c-bob")
    expect((await list(owner)).unreadCount).toBe(before)
    expect((await alert("customer:c-bob"))!.resolvedAt).not.toBeNull()
    await unread(owner, "customer:c-bob")
    expect((await alert("customer:c-bob"))).toMatchObject({ resolvedAt: null, message: expect.stringMatching(/ texted: Cancel$/) })
    await read(owner, "customer:c-bob")
  })

  it("is for staff: a tech, a read key, a customer and the checkout visitor cannot mark", async () => {
    for (const p of [tech, readKey, customerPerson("c100"), publicP]) {
      await expect(read(p, "customer:c100")).rejects.toMatchObject({ code: "forbidden" })
      await expect(unread(p, "customer:c100")).rejects.toMatchObject({ code: "forbidden" })
    }
    await expect(read(owner, "customer:nope")).rejects.toMatchObject({ code: "not_found" })
    await expect(read(owner, "bad")).rejects.toMatchObject({ code: "not_found" })
  })
})

describe("a tech", () => {
  it("sees only the conversations of customers they have had a visit with, with their phone and street, without receipt texts", async () => {
    const r = await list(tech)
    expect(r.data.map((c) => c.id)).toEqual(["customer:c100"])
    expect(r.data[0]).toMatchObject({ phone: expect.any(String), street: expect.any(String) })
    const t = await get(tech, "customer:c100")
    expect(t.conversation).toMatchObject({ phone: expect.any(String), street: expect.any(String) })
    expect(t.messages.some((m) => m.kind === "receipt")).toBe(false)
    expect(t.messages.length).toBeGreaterThan(0)
    await expect(get(tech, `phone:${UNKNOWN}`)).rejects.toMatchObject({ code: "not_found" })
    await expect(get(tech, "customer:c-bob")).rejects.toMatchObject({ code: "not_found" })
    expect((await list(tech, { q: "555-0142" })).data.map((c) => c.id)).toEqual(["customer:c100"])
  })

  it("never reads a text about a colleague's visit, which carries that customer's signed link", async () => {
    const at = new Date("2027-04-21T10:00:00Z")
    await db.insert(s.messageLog).values({ organizationId: ORG, customerId: "c100", visitId: "p1-blowout", kind: "date-set", key: "colleague-1", channel: "sms", to: PHONE, body: "Your blowout is Oct 5. https://trail.test/l/abc", status: "sent", createdAt: at, sentAt: at })
    expect((await get(tech, "customer:c100")).messages.some((m) => m.body.includes("/l/abc"))).toBe(false)
    expect((await list(tech)).data[0]!.last.preview).not.toContain("blowout")
    expect((await get(owner, "customer:c100")).messages.some((m) => m.body.includes("/l/abc"))).toBe(true)
    await db.delete(s.messageLog).where(eq(s.messageLog.key, "colleague-1"))
  })

  it("a tech with no visits sees nothing", async () => {
    expect((await list({ ...tech, email: "other.tech@example.com" })).data).toEqual([])
  })
})

describe("replying", () => {
  it("records who typed the text, and answering reads the conversation and clears its Home row", async () => {
    await inbound(PHONE, "Thanks, see you then", "SM9", "2027-04-21T09:00:00Z")
    expect((await get(owner, "customer:c100")).conversation.unread).toBe(true)
    const sent = await callApi(ctxFor(db, owner, "2027-04-21T09:05:00Z"), messagesSend, { customerId: "c100", kind: "note", text: "See you Tuesday" })
    const [row] = await db.select().from(s.messageLog).where(eq(s.messageLog.id, sent.id))
    expect(row).toMatchObject({ channel: "sms", kind: "note", sentBy: "owner@example.com", status: "queued" })
    expect(row!.body).toContain("See you Tuesday")
    expect((await get(owner, "customer:c100")).conversation.unread).toBe(false)
    expect((await alert("customer:c100"))!.resolvedAt).not.toBeNull()
  })

  it("refuses a customer who replied STOP, and a customer with no mobile, in the existing words", async () => {
    await expect(callApi(ctxFor(db, owner), messagesSend, { customerId: "c-bob", kind: "note", text: "hello" })).rejects.toMatchObject({ code: "unprocessable", message: "This customer replied STOP, so no texts can go until they reply START." })
    await db.insert(s.customer).values({ id: "c-nophone", organizationId: ORG, firstName: "No", lastName: "Phone" })
    await expect(callApi(ctxFor(db, owner), messagesSend, { customerId: "c-nophone", kind: "note", text: "hello" })).rejects.toMatchObject({ message: "This customer has no mobile number to text." })
  })

  it("while texts are paused the reply goes by email, so it is not in the text thread, and still reads the conversation", async () => {
    vi.stubEnv("TEXTS_PAUSED", "on")
    await inbound(PHONE, "Hello again", "SM10", "2027-04-22T09:00:00Z")
    const before = (await get(owner, "customer:c100")).messages.length
    const sent = await callApi(ctxFor(db, owner, "2027-04-22T09:05:00Z"), messagesSend, { customerId: "c100", kind: "note", text: "Hi from email" })
    expect(sent.channel).toBe("email")
    expect((await get(owner, "customer:c100")).messages).toHaveLength(before)
  })

  it("has no way to answer a number no customer has: the send needs a customer", async () => {
    await expect(callApi(ctxFor(db, owner), messagesSend, { customerId: `phone:${UNKNOWN}`, kind: "note", text: "hi" })).rejects.toMatchObject({ code: "not_found" })
  })
})

describe("a tech sending texts", () => {
  const asTech = (at = "2027-05-05T18:00:00Z") => ctxFor(db, tech, at)
  it("may text a customer on their own visit, and the thread shows their first name and reads it", async () => {
    await inbound(PHONE, "Gate is open", "SM-t1", "2027-05-05T15:00:00Z")
    expect((await get(owner, "customer:c100")).conversation.unread).toBe(true)
    const sent = await callApi(asTech(), messagesSend, { customerId: "c100", kind: "note", text: "Thanks, on my way soon" })
    const [row] = await db.select().from(s.messageLog).where(eq(s.messageLog.id, sent.id))
    expect(row).toMatchObject({ channel: "sms", kind: "note", sentBy: tech.email, status: "queued" })
    // Under the tech-scope model a tech holds write and sees the number of a customer they may text (docs/ROLES.md), so the answer carries it.
    expect(sent).toHaveProperty("to")
    const thread = await get(tech, "customer:c100")
    expect(thread.messages.find((m) => m.id === sent.id)!.sender).toBe("Tess")
    expect(thread.conversation.unread).toBe(false)
  })

  it("keeps the STOP refusal, the paused switch and the first-text rules", async () => {
    await inbound(PHONE, "STOP", "SM-t2", "2027-05-05T16:00:00Z")
    await expect(callApi(asTech(), messagesSend, { customerId: "c100", kind: "note", text: "hello" })).rejects.toMatchObject({ code: "unprocessable", message: "This customer replied STOP, so no texts can go until they reply START." })
    await inbound(PHONE, "START", "SM-t3", "2027-05-05T16:01:00Z")
    vi.stubEnv("TEXTS_PAUSED", "on")
    expect((await callApi(asTech(), messagesSend, { customerId: "c100", kind: "note", text: "by email then" })).channel).toBe("email")
    vi.stubEnv("TEXTS_PAUSED", "")
  })

  it("sends On my way for their own visit today, once a day, and may not for another person's visit", async () => {
    await db.update(s.visit).set({ status: "scheduled", scheduledOn: "2027-05-05", startTime: "08:00" }).where(eq(s.visit.id, "p1-turn-on"))
    const sent = await callApi(asTech(), messagesSend, { customerId: "c100", kind: "on-the-way", visitId: "p1-turn-on" })
    expect(sent).toMatchObject({ channel: "sms", kind: "on-the-way", status: "queued" })
    await expect(callApi(asTech(), messagesSend, { customerId: "c100", kind: "on-the-way", visitId: "p1-turn-on" })).rejects.toMatchObject({ code: "conflict" })
    await db.update(s.visit).set({ personId: "person_truck-1" }).where(eq(s.visit.id, "p1-turn-on"))
    await expect(callApi(asTech(), messagesSend, { customerId: "c100", kind: "on-the-way", visitId: "p1-turn-on" })).rejects.toMatchObject({ code: "not_found" })
    // with no visit of theirs left, the customer is not theirs either, and it answers as for a customer that does not exist
    await expect(callApi(asTech(), messagesSend, { customerId: "c100", kind: "note", text: "hello" })).rejects.toMatchObject({ code: "not_found", message: "Customer not found" })
    await db.update(s.visit).set({ personId: "person_tech_x" }).where(eq(s.visit.id, "p1-turn-on"))
  })

  it("cannot message a customer who is not theirs, nor send any other kind, nor mark a thread read or unread", async () => {
    await expect(callApi(asTech(), messagesSend, { customerId: "c-bob", kind: "note", text: "hello" })).rejects.toMatchObject({ code: "not_found", message: "Customer not found" })
    await expect(callApi(asTech(), messagesSend, { customerId: "nope", kind: "note", text: "hello" })).rejects.toMatchObject({ code: "not_found", message: "Customer not found" })
    for (const kind of ["date-set", "date-moved", "day-before", "receipt", "cancelled", "purchase-confirmation"] as const) {
      await expect(callApi(asTech(), messagesSend, { customerId: "c100", kind })).rejects.toMatchObject({ code: "forbidden" })
    }
    await expect(callApi(asTech(), messagesSend, { customerId: `phone:${UNKNOWN}`, kind: "note", text: "hi" })).rejects.toMatchObject({ code: "not_found" })
    await expect(read(tech, "customer:c100")).rejects.toMatchObject({ code: "forbidden" })
    await expect(unread(tech, "customer:c100")).rejects.toMatchObject({ code: "forbidden" })
  })

  it("a read key still cannot send", async () => {
    await expect(callApi(ctxFor(db, readKey), messagesSend, { customerId: "c100", kind: "note", text: "hi" })).rejects.toMatchObject({ code: "forbidden" })
  })
})

describe("events", () => {
  it("a reply is one message.received event on the customer, in the customer's story and never a tech's", async () => {
    const ev = await eventsOf(db, { kind: "message.received", customerId: "c100" })
    expect(ev.length).toBeGreaterThan(0)
    const { eventsList } = await import("../events/handlers")
    const asOwner = await callApi(ctxFor(db, owner), eventsList, { customerId: "c100" })
    expect(asOwner.data.some((e) => e.kind === "message.received")).toBe(true)
    const asTech = await callApi(ctxFor(db, tech), eventsList, { customerId: "c100" })
    expect(asTech.data.some((e) => e.kind === "message.received")).toBe(false)
  })
})
