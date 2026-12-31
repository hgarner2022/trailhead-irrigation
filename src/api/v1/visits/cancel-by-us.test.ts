// @vitest-environment node
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest"
import { eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { callApi } from "../../core/call"
import { apiDb, ctxFor, eventsOf, ORG, owner, writeKey } from "../../test-helpers"
import { eventWords } from "@/lib/events/words"

const wordsOfEvent = (e: Parameters<typeof eventWords>[0]) => eventWords(e).what
import { visitsCancel, visitsCreate } from "./office"

// "Visit canceled by us" (docs/plans/2026-11-20-customer-messages-inventory.md row 8): a cancel tells no one unless `notify`; then one message by text, or by email when
// there is no mobile, a STOP or texts are paused; a customer nobody can reach is not told and the cancel still goes through.

let db: TestDb
beforeAll(async () => {
  vi.stubEnv("APP_URL", "https://site.test")
  db = await apiDb()
})
afterAll(() => db.close())
afterEach(async () => {
  vi.stubEnv("TEXTS_PAUSED", "")
  await db.delete(s.consent).where(eq(s.consent.id, "stop-cancel"))
})

const as = (p: Parameters<typeof ctxFor>[1] = writeKey) => ctxFor(db, p)
const setContact = (phone: string | null, email: string | null) => db.update(s.customer).set({ phone, email }).where(eq(s.customer.id, "c100"))
const visit = async (day = "2027-05-10") => (await callApi(as(), visitsCreate, { customerId: "c100", kind: "repair", scheduledOn: day, price: 145 }))
const told = async (visitId: string) => (await db.select().from(s.messageLog)).filter((m) => m.visitId === visitId && m.kind === "visit-cancelled-by-us")

describe("visits.cancel, telling the customer", () => {
  it("sends nothing by default", async () => {
    await setContact("+13035550111", "andrea@example.com")
    const v = await visit()
    await callApi(as(), visitsCancel, { id: v.id })
    expect(await told(v.id)).toHaveLength(0)
    expect((await db.select().from(s.messageLog)).filter((m) => m.visitId === v.id && m.kind === "visit-cancelled")).toHaveLength(0)
    expect(wordsOfEvent((await eventsOf(db, { kind: "visit.cancelled", visitId: v.id }))[0]!)).not.toMatch(/told/)
  })

  it("sends one text with the money line, Ryan's line, the phone and the visit's link when notify is true", async () => {
    await setContact("+13035550111", "andrea@example.com")
    const v = await visit()
    await callApi(as(), visitsCancel, { id: v.id, notify: true, note: "Rain on Tuesday" })
    const rows = await told(v.id)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ channel: "sms", status: "queued", to: "+13035550111" })
    expect(rows[0]!.body).toMatch(/^Hey, this is Ryan with Trailhead Lawn & Irrigation\. Your sprinkler repair at .+ on Mon, May 10 is canceled, and nothing was charged\. Rain on Tuesday\. Text or call Ryan at \(970\) 692-7270\. See your visit: https:\/\/site\.test\/l\/[a-z0-9]{8}/)
    const story = (await eventsOf(db, { kind: "visit.cancelled", visitId: v.id }))[0]!
    expect(story.detail).toMatchObject({ told: "sms", note: "Rain on Tuesday" })
    expect(wordsOfEvent(story)).toMatch(/canceled, customer told by text$/)
  })

  it("says the money that stays when the job holds a payment", async () => {
    await setContact("+13035550111", "andrea@example.com")
    const v = await visit("2027-05-11")
    await db.insert(s.charge).values({ id: "pay-cancel-by-us", organizationId: ORG, jobId: v.jobId, visitId: v.id, customerId: "c100", amount: 145, status: "succeeded", method: "cash", paidOn: "2027-05-01" } as never)
    await callApi(as(), visitsCancel, { id: v.id, notify: true })
    expect((await told(v.id))[0]!.body).toContain("The $145 you paid stays as it is.")
  })

  it("goes by email with no mobile, and says Ryan's line in the email too", async () => {
    await setContact(null, "andrea@example.com")
    const v = await visit("2027-05-12")
    await callApi(as(), visitsCancel, { id: v.id, notify: true, note: "Rain on Tuesday" })
    const rows = await told(v.id)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ channel: "email", to: "andrea@example.com", subject: expect.stringMatching(/^Canceled: your sprinkler repair/) })
    expect(rows[0]!.body).toContain("Rain on Tuesday.")
    expect((await eventsOf(db, { kind: "visit.cancelled", visitId: v.id }))[0]!.detail).toMatchObject({ told: "email" })
  })

  it("goes by email when the customer replied STOP, and when texts are paused", async () => {
    await setContact("+13035550111", "andrea@example.com")
    await db.insert(s.consent).values({ id: "stop-cancel", organizationId: ORG, customerId: "c100", source: "reply", note: "STOP", marketingOptIn: false, marketingChannels: [], recordedAt: new Date("2030-01-01T00:00:00Z") })
    const a = await visit("2027-05-13")
    await callApi(as(), visitsCancel, { id: a.id, notify: true })
    expect((await told(a.id))[0]).toMatchObject({ channel: "email" })
    await db.delete(s.consent).where(eq(s.consent.id, "stop-cancel"))
    vi.stubEnv("TEXTS_PAUSED", "on")
    const b = await visit("2027-05-14")
    await callApi(as(), visitsCancel, { id: b.id, notify: true })
    expect((await told(b.id))[0]).toMatchObject({ channel: "email" })
  })

  it("tells nobody and is not an error when the customer has neither a mobile nor an email", async () => {
    await setContact(null, null)
    const v = await visit("2027-05-17")
    await expect(callApi(as(), visitsCancel, { id: v.id, notify: true })).resolves.toMatchObject({ status: "cancelled" })
    expect(await told(v.id)).toHaveLength(0)
    expect(wordsOfEvent((await eventsOf(db, { kind: "visit.cancelled", visitId: v.id }))[0]!)).not.toMatch(/told/)
  })

  it("refuses a note without notify, and changes nothing", async () => {
    await setContact("+13035550111", "andrea@example.com")
    const v = await visit("2027-05-18")
    await expect(callApi(as(), visitsCancel, { id: v.id, note: "Rain" })).rejects.toMatchObject({ code: "invalid" })
    expect((await db.select().from(s.visit).where(eq(s.visit.id, v.id)))[0]!.status).toBe("scheduled")
    await expect(callApi(as(), visitsCancel, { id: v.id, notify: true, note: "x".repeat(141) })).rejects.toMatchObject({ code: "invalid" })
  })

  it("a retry sends one: the second cancel is refused and the row is keyed to the visit", async () => {
    await setContact("+13035550111", "andrea@example.com")
    const v = await visit("2027-05-19")
    await callApi(as(), visitsCancel, { id: v.id, notify: true })
    await expect(callApi(as(), visitsCancel, { id: v.id, notify: true })).rejects.toMatchObject({ code: "unprocessable" })
    expect(await told(v.id)).toHaveLength(1)
    expect((await told(v.id))[0]!.key).toBe(v.id)
  })

  it("lets the owner's own session tell the customer too", async () => {
    await setContact("+13035550111", "andrea@example.com")
    const v = await visit("2027-05-20")
    await callApi(as(owner), visitsCancel, { id: v.id, notify: true })
    expect(await told(v.id)).toHaveLength(1)
  })
})
