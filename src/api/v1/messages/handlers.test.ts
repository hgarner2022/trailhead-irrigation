// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"
import { and, eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { callApi } from "../../core/call"
import { adminKey, apiDb, ctxFor, customerPerson, eventsOf, ORG, readKey, writeKey } from "../../test-helpers"
import { eventWords } from "@/lib/events/words"
import { visitsGet, visitsMove } from "../visits/handlers"
import { loadVisit, visitOut } from "../visits/queries"
import { visitsMarkClosed } from "../visits/money"
import { visitsCancel, visitsMarkNotDone, visitsUpdate } from "../visits/office"
import { messagesList, messagesSend } from "./handlers"

let db: TestDb
beforeAll(async () => {
  db = await apiDb()
  await db.insert(s.messageLog).values([
    { organizationId: ORG, customerId: "c100", kind: "purchase-confirmation", key: "p1", channel: "email", to: "andrea@example.com", subject: "Your Season Pass", body: "Thanks", status: "sent", sentAt: new Date() },
    { organizationId: ORG, customerId: "c100", kind: "date-set", key: "v1", channel: "sms", to: "+13035550142", body: "Your turn-on is May 5", status: "delivered" },
    { organizationId: ORG, customerId: "c121", kind: "receipt", key: "p2", channel: "email", to: "x@example.com", body: "Receipt", status: "failed" },
  ])
})
afterAll(() => db.close())

describe("messages.list", () => {
  it("filters by customer and hides the address from a read key", async () => {
    const read = await callApi(ctxFor(db, readKey), messagesList, { customerId: "c100" })
    expect(read.data).toHaveLength(2)
    expect(JSON.stringify(read)).not.toContain("andrea@example.com")
    expect(JSON.stringify(read)).not.toContain("+13035550142")
    const write = await callApi(ctxFor(db, writeKey), messagesList, { customerId: "c100" })
    expect(write.data.map((m) => m.to).sort()).toEqual(["+13035550142", "andrea@example.com"])
  })
  it("carries the delivery report, and the error code only for a write key", async () => {
    await db.insert(s.messageLog).values({ organizationId: ORG, customerId: "c121", kind: "date-set", key: "dr1", channel: "sms", to: "+13035550199", body: "x", status: "sent", deliveryStatus: "undelivered", deliveryError: "30007" })
    const read = (await callApi(ctxFor(db, readKey), messagesList, { customerId: "c121" })).data.find((m) => m.kind === "date-set")!
    expect(read).toMatchObject({ deliveryStatus: "undelivered" })
    expect(read.deliveryError).toBeUndefined()
    const write = (await callApi(ctxFor(db, writeKey), messagesList, { customerId: "c121" })).data.find((m) => m.kind === "date-set")!
    expect(write).toMatchObject({ deliveryStatus: "undelivered", deliveryError: "30007" })
    await db.delete(s.messageLog).where(eq(s.messageLog.key, "dr1"))
  })
  it("pages and rejects a bad limit", async () => {
    const first = await callApi(ctxFor(db, readKey), messagesList, { limit: 2 })
    expect(first.data).toHaveLength(2)
    expect((await callApi(ctxFor(db, readKey), messagesList, { limit: 2, cursor: first.next_cursor! })).data).toHaveLength(1)
    await expect(callApi(ctxFor(db, readKey), messagesList, { limit: 500 })).rejects.toMatchObject({ code: "invalid" })
  })
  it("names the job an invoice text is about, from its invoice (the text is queued on the job, not a visit)", async () => {
    const [job] = await db.select().from(s.job).where(eq(s.job.customerId, "c100"))
    const [inv] = await db.insert(s.invoice).values({ organizationId: ORG, jobId: job!.id, customerId: "c100", number: "INV-2027-9100", amount: 145, total: 145, sentOn: "2027-05-07", dueOn: "2027-05-21", lines: [] }).returning()
    await db.insert(s.messageLog).values([
      { organizationId: ORG, customerId: "c100", kind: "invoice", key: `invoice-${inv!.id}`, channel: "sms", to: "+13035550142", body: "Your invoice", status: "sent" },
      { organizationId: ORG, customerId: "c100", kind: "invoice-reminder", key: `invoice-${inv!.id}-2027-05-10`, channel: "sms", to: "+13035550142", body: "A reminder", status: "sent" },
    ])
    const write = await callApi(ctxFor(db, writeKey), messagesList, { customerId: "c100" })
    expect(write.data.filter((m) => m.kind === "invoice" || m.kind === "invoice-reminder").map((m) => m.jobId)).toEqual([job!.id, job!.id])
    expect(write.data.find((m) => m.kind === "date-set")!.jobId).toBeNull()
  })
})

describe("messages.send", () => {
  beforeAll(() => { vi.stubEnv("APP_URL", "https://www.example.com") })
  it("enforces the scope and the kinds", async () => {
    await expect(callApi(ctxFor(db, readKey), messagesSend, { customerId: "c100", kind: "date-set" })).rejects.toMatchObject({ code: "forbidden" })
    await expect(callApi(ctxFor(db, writeKey), messagesSend, { customerId: "c100", kind: "on-my-way" })).rejects.toMatchObject({ code: "invalid" })
    await expect(callApi(ctxFor(db, writeKey), messagesSend, { customerId: "c100", kind: "receipt" })).rejects.toMatchObject({ code: "unprocessable" })
  })

  it("queues a canceled email through the gate and a repeat is its own message", async () => {
    const { eq } = await import("drizzle-orm")
    const [p] = await db.select().from(s.job).where(eq(s.job.customerId, "c100"))
    await db.update(s.job).set({ cancelledAt: new Date() }).where(eq(s.job.id, p!.id))
    await db.update(s.customer).set({ email: "andrea@example.com" }).where(eq(s.customer.id, "c100"))
    const sent = await callApi(ctxFor(db, writeKey), messagesSend, { customerId: "c100", kind: "cancelled" })
    expect(sent).toMatchObject({ kind: "cancelled", channel: "email", status: "queued", to: "andrea@example.com" })
    expect(sent.subject).toContain("is canceled")
    const queue = await db.select().from(s.queueItem).where(eq(s.queueItem.key, sent.id))
    expect(queue).toHaveLength(1)
    await callApi(ctxFor(db, writeKey), messagesSend, { customerId: "c100", kind: "cancelled" })
    expect((await db.select().from(s.messageLog).where(eq(s.messageLog.kind, "cancelled")))).toHaveLength(2)
  })

  it("sends on the way for a visit that is today, once per visit per day, as a text only", async () => {
    const { eq } = await import("drizzle-orm")
    await db.update(s.customer).set({ phone: "+17205550155", email: "andrea@example.com" }).where(eq(s.customer.id, "c100"))
    const [v] = await db.select().from(s.visit).where(eq(s.visit.customerId, "c100"))
    await db.update(s.visit).set({ status: "scheduled", scheduledOn: "2027-05-05", startTime: "08:00", personId: "person_truck-1" }).where(eq(s.visit.id, v!.id))
    const today = (day: string) => ctxFor(db, writeKey, `${day}T18:00:00Z`)
    await expect(callApi(today("2027-05-04"), messagesSend, { customerId: "c100", kind: "on-the-way", visitId: v!.id })).rejects.toMatchObject({ code: "unprocessable", message: "On my way is for a visit that is today" })
    await expect(callApi(today("2027-05-05"), messagesSend, { customerId: "c100", kind: "on-the-way" })).rejects.toMatchObject({ code: "invalid" })
    await expect(callApi(ctxFor(db, readKey), messagesSend, { customerId: "c100", kind: "on-the-way", visitId: v!.id })).rejects.toMatchObject({ code: "forbidden" })
    await db.update(s.visit).set({ status: "cancelled" }).where(eq(s.visit.id, v!.id))
    await expect(callApi(today("2027-05-05"), messagesSend, { customerId: "c100", kind: "on-the-way", visitId: v!.id })).rejects.toMatchObject({ code: "unprocessable" })
    await db.update(s.visit).set({ status: "scheduled" }).where(eq(s.visit.id, v!.id))
    const sent = await callApi(today("2027-05-05"), messagesSend, { customerId: "c100", kind: "on-the-way", visitId: v!.id })
    expect(sent).toMatchObject({ channel: "sms", kind: "on-the-way", status: "queued", visitId: v!.id, to: "+17205550155" })
    expect(sent.body).toMatch(/^Hey, this is Ryan with Trailhead Lawn & Irrigation\. I'm on the way to .+ for your .+\. See your visit: https:\/\/www\.example\.com\/l\/[a-z0-9]{8}(?: |$)/)
    expect(await db.select().from(s.queueItem).where(eq(s.queueItem.key, sent.id))).toHaveLength(1)
    await expect(callApi(today("2027-05-05"), messagesSend, { customerId: "c100", kind: "on-the-way", visitId: v!.id })).rejects.toMatchObject({ code: "conflict" })
    expect((await db.select().from(s.messageLog).where(eq(s.messageLog.kind, "on-the-way")))).toHaveLength(1)
  })

  it("On my way makes the visit Active: started_at is set once, with one line in the story, and only staff read it", async () => {
    const [v] = await db.select().from(s.visit).where(and(eq(s.visit.customerId, "c100"), eq(s.visit.scheduledOn, "2027-05-05")))
    // the test above pressed it at 18:00 UTC on May 5; the refused presses before it (not today, canceled, a read key) started nothing
    expect(v!.startedAt?.toISOString()).toBe("2027-05-05T18:00:00.000Z")
    const started = await eventsOf(db, { kind: "visit.started", visitId: v!.id })
    expect(started).toHaveLength(1)
    expect(started[0]).toMatchObject({ about: "visit", customerId: "c100", jobId: v!.jobId, detail: { day: "2027-05-05", texted: true } })
    expect(eventWords({ kind: "visit.started", detail: started[0]!.detail as Record<string, unknown>, who: "api" }).what).toMatch(/ active, On my way sent$/)
    // a second press (refused: already told) does not move the time or write a second line
    await expect(callApi(ctxFor(db, writeKey, "2027-05-05T20:30:00Z"), messagesSend, { customerId: "c100", kind: "on-the-way", visitId: v!.id })).rejects.toMatchObject({ code: "conflict" })
    expect((await db.select().from(s.visit).where(eq(s.visit.id, v!.id)))[0]!.startedAt?.toISOString()).toBe("2027-05-05T18:00:00.000Z")
    expect(await eventsOf(db, { kind: "visit.started", visitId: v!.id })).toHaveLength(1)
    // staff read it; the customer never does
    expect((await callApi(ctxFor(db, readKey), visitsGet, { id: v!.id })).startedAt).toBe("2027-05-05T18:00:00.000Z")
    expect(visitOut(ctxFor(db, customerPerson("c100")), await loadVisit(ctxFor(db, readKey), v!.id)).startedAt).toBeNull()
  })

  it("is Active even when no text can go: the refusal keeps its words and the story does not say a text was sent", async () => {
    const [v] = await db.select().from(s.visit).where(eq(s.visit.customerId, "c121"))
    await db.update(s.customer).set({ phone: null }).where(eq(s.customer.id, "c121"))
    await db.update(s.visit).set({ status: "scheduled", scheduledOn: "2027-05-06", startTime: "09:00", personId: "person_truck-1", startedAt: null }).where(eq(s.visit.id, v!.id))
    await expect(callApi(ctxFor(db, writeKey, "2027-05-06T15:12:00Z"), messagesSend, { customerId: "c121", kind: "on-the-way", visitId: v!.id })).rejects.toMatchObject({ code: "unprocessable", message: "This customer has no mobile to text, or replied STOP" })
    expect((await db.select().from(s.visit).where(eq(s.visit.id, v!.id)))[0]!.startedAt?.toISOString()).toBe("2027-05-06T15:12:00.000Z")
    const started = await eventsOf(db, { kind: "visit.started", visitId: v!.id })
    expect(started).toHaveLength(1)
    expect((started[0]!.detail as Record<string, unknown>).texted).toBeUndefined()
    expect(eventWords({ kind: "visit.started", detail: started[0]!.detail as Record<string, unknown>, who: "api" }).what).toMatch(/ active$/)
  })

  it("stops being Active when the visit leaves its day or its person, and Mark complete keeps the fact", async () => {
    const [v] = await db.select().from(s.visit).where(eq(s.visit.customerId, "c121"))
    const at = (iso: string) => ctxFor(db, adminKey, iso)
    const startedAt = async () => (await db.select().from(s.visit).where(eq(s.visit.id, v!.id)))[0]!.startedAt
    const press = async (day: string) => {
      await db.update(s.visit).set({ status: "scheduled", scheduledOn: day, startTime: null, personId: "person_truck-1", startedAt: new Date(`${day}T15:00:00Z`) }).where(eq(s.visit.id, v!.id))
    }
    // a new time on the same day with the same person keeps it
    await press("2027-05-06")
    await callApi(at("2027-05-06T15:30:00Z"), visitsMove, { id: v!.id, personId: "person_truck-1", scheduledOn: "2027-05-06", startTime: "11:00", confirm: true })
    expect(await startedAt()).not.toBeNull()
    // another day clears it
    await callApi(at("2027-05-06T15:30:00Z"), visitsMove, { id: v!.id, personId: "person_truck-1", scheduledOn: "2027-05-07", confirm: true })
    expect(await startedAt()).toBeNull()
    // another person clears it
    await press("2027-05-07")
    await callApi(at("2027-05-07T15:30:00Z"), visitsUpdate, { id: v!.id, personId: "person_truck-2" })
    expect(await startedAt()).toBeNull()
    // Not complete clears it
    await press("2027-05-07")
    await callApi(at("2027-05-07T16:10:00Z"), visitsMarkNotDone, { id: v!.id, reason: "no-water" })
    expect(await startedAt()).toBeNull()
    // Cancel clears it
    await press("2027-05-07")
    await callApi(at("2027-05-07T16:20:00Z"), visitsCancel, { id: v!.id })
    expect(await startedAt()).toBeNull()
    // Mark complete leaves it as a fact
    await press("2027-05-07")
    await callApi(at("2027-05-07T16:30:00Z"), visitsMarkClosed, { id: v!.id })
    expect(await startedAt()).not.toBeNull()
  })

  it("cannot send the retired renewal offer: the kind is not one the API takes", async () => {
    await db.insert(s.consent).values({ organizationId: ORG, customerId: "c100", marketingOptIn: true, marketingChannels: ["email"], source: "checkout" })
    await expect(callApi(ctxFor(db, writeKey), messagesSend, { customerId: "c100", kind: "renewal" as never })).rejects.toMatchObject({ code: "invalid" })
    expect(await db.select().from(s.messageLog).where(eq(s.messageLog.kind, "renewal"))).toHaveLength(0)
  })
})
