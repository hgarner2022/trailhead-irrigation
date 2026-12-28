// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"
import { and, eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { apiDb, eventsOf, ORG } from "@/api/test-helpers"
import { drain } from "@/lib/queue"
import { handlers } from "@/lib/queue/handlers"
import { handleInboundText } from "./inbound"
import { sendMessageRow, sendStaffMessage, type SendDeps } from "./send"
import { readTwilioHealth } from "./health"
import { sendTextNow, TwilioRejectedError, twilioSignature, validateTwilioSignature } from "./twilio"

let db: TestDb
let phoneCustomer: string
let phone: string
beforeAll(async () => {
  db = await apiDb()
  const [c] = await db.select().from(s.customer).where(eq(s.customer.id, "c100"))
  phoneCustomer = c!.id
  phone = "+13035550142"
  await db.update(s.customer).set({ phone, email: "andrea@example.com" }).where(eq(s.customer.id, "c100"))
})
afterAll(() => db.close())

const deps = (over: Partial<SendDeps> = {}): SendDeps & { email: ReturnType<typeof vi.fn>; sms: ReturnType<typeof vi.fn> } =>
  ({ email: vi.fn(async () => ({ id: "re_1" })), sms: vi.fn(async () => ({ id: "SM1" })), smsConfigured: () => true, ...over }) as never

async function row(channel: "email" | "sms", kind: string, key: string) {
  const [r] = await db.insert(s.messageLog).values({ organizationId: ORG, customerId: phoneCustomer, kind, key, channel, to: channel === "sms" ? phone : "andrea@example.com", subject: channel === "email" ? "Hello" : null, body: "Trailhead: hello", status: "queued" }).returning()
  return r!
}

describe("sendMessageRow", () => {
  it("sends an email through the email sender and stores its id", async () => {
    const d = deps()
    const r = await row("email", "receipt", "e1")
    expect(await sendMessageRow(db, r.id, { deps: d })).toBe("sent")
    expect(d.email).toHaveBeenCalledWith(expect.objectContaining({ to: "andrea@example.com", subject: "Hello", text: "Trailhead: hello" }))
    // the sender's display name is the company name Settings holds (the seed's here), handed to the sender with every customer email
    expect(d.email).toHaveBeenCalledWith(expect.objectContaining({ fromName: "Trailhead Lawn & Irrigation" }))
    const [after] = await db.select().from(s.messageLog).where(eq(s.messageLog.id, r.id))
    expect(after).toMatchObject({ status: "sent", providerId: "re_1" })
    expect(await sendMessageRow(db, r.id, { deps: d })).toBe("gone")
    expect(d.email).toHaveBeenCalledTimes(1)
  })

  it("sends a text through the text sender", async () => {
    const d = deps()
    const r = await row("sms", "date-set", "t1")
    expect(await sendMessageRow(db, r.id, { deps: d })).toBe("sent")
    expect(d.sms).toHaveBeenCalledWith({ to: phone, body: "Trailhead: hello" })
  })

  it("marks a text skipped with no-sms-sender and queues the same message by email, once", async () => {
    const d = deps({ smsConfigured: () => false })
    const r = await row("sms", "day-before", "t2")
    expect(await sendMessageRow(db, r.id, { deps: d })).toBe("skipped")
    const [skipped] = await db.select().from(s.messageLog).where(eq(s.messageLog.id, r.id))
    expect(skipped).toMatchObject({ status: "skipped", error: "no-sms-sender" })
    const emails = await db.select().from(s.messageLog).where(and(eq(s.messageLog.key, "t2~email"), eq(s.messageLog.channel, "email")))
    expect(emails).toHaveLength(1)
    expect(emails[0]).toMatchObject({ status: "queued", to: "andrea@example.com", body: "Trailhead: hello" })
    expect(d.sms).not.toHaveBeenCalled()
  })

  it("skips a text Twilio rejects (401) with sms-sender-rejected, emails the same message once, and records the health", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined)
    const d = deps({ sms: vi.fn(async () => { throw new TwilioRejectedError("401 20003") }) })
    const r = await row("sms", "day-before", "t3")
    expect(await sendMessageRow(db, r.id, { deps: d })).toBe("skipped")
    expect((await db.select().from(s.messageLog).where(eq(s.messageLog.id, r.id)))[0]).toMatchObject({ status: "skipped", error: "sms-sender-rejected" })
    const emails = await db.select().from(s.messageLog).where(and(eq(s.messageLog.key, "t3~email"), eq(s.messageLog.channel, "email")))
    expect(emails).toHaveLength(1)
    expect(emails[0]).toMatchObject({ status: "queued", to: "andrea@example.com" })
    expect((await readTwilioHealth(db, ORG))?.state).toBe("rejected")
    expect(warn).toHaveBeenCalledTimes(1)
    expect(JSON.stringify(warn.mock.calls)).not.toContain("tok")
    warn.mockRestore()
    const ok = await row("sms", "date-set", "t4")
    expect(await sendMessageRow(db, ok.id, { deps: deps() })).toBe("sent")
    expect((await readTwilioHealth(db, ORG))?.state).toBe("ok")
  })

  it("reads 401, 403 and error 20003 from Twilio's REST answer as a rejection, and a 500 as a plain failure", async () => {
    vi.stubEnv("TWILIO_ACCOUNT_SID", "ACx")
    vi.stubEnv("TWILIO_AUTH_TOKEN", "tok")
    vi.stubEnv("TWILIO_FROM", "+13035550000")
    const answer = (status: number, body: object) => vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(body), { status })))
    answer(401, { code: 20003, message: "Authentication Error - invalid username", status: 401 })
    await expect(sendTextNow({ to: phone, body: "hi" })).rejects.toBeInstanceOf(TwilioRejectedError)
    answer(403, { message: "Forbidden" })
    await expect(sendTextNow({ to: phone, body: "hi" })).rejects.toBeInstanceOf(TwilioRejectedError)
    answer(500, { message: "Server error" })
    await expect(sendTextNow({ to: phone, body: "hi" })).rejects.toThrow("Twilio failed: Server error")
    await expect(sendTextNow({ to: phone, body: "hi" })).rejects.not.toBeInstanceOf(TwilioRejectedError)
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it("asks Twilio to report each text's delivery to the status route", async () => {
    vi.stubEnv("TWILIO_ACCOUNT_SID", "ACtest")
    vi.stubEnv("TWILIO_AUTH_TOKEN", "tok")
    vi.stubEnv("TWILIO_FROM", "+13035550000")
    vi.stubEnv("APP_URL", "https://trail.test")
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ sid: "SMx" }), { status: 201 }))
    vi.stubGlobal("fetch", fetchMock)
    expect(await sendTextNow({ to: phone, body: "hi" })).toEqual({ id: "SMx" })
    const init = (fetchMock.mock.calls[0] as unknown as [string, { body: URLSearchParams }])[1]
    expect(init.body.get("StatusCallback")).toBe("https://trail.test/api/webhooks/twilio/status")
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it("still retries a text on a 500: the row stays queued and the error is thrown", async () => {
    const d = deps({ sms: vi.fn(async () => { throw new Error("Twilio failed: Server error") }) })
    const r = await row("sms", "day-before", "t5")
    await expect(sendMessageRow(db, r.id, { deps: d })).rejects.toThrow("Twilio failed")
    expect((await db.select().from(s.messageLog).where(eq(s.messageLog.id, r.id)))[0]).toMatchObject({ status: "queued" })
    expect(await db.select().from(s.messageLog).where(eq(s.messageLog.key, "t5~email"))).toHaveLength(0)
  })

  it("stores a provider error and throws so the queue retries, failing the row on the last attempt", async () => {
    const d = deps({ email: vi.fn(async () => { throw new Error("Resend down") }) })
    const r = await row("email", "receipt", "e2")
    await expect(sendMessageRow(db, r.id, { deps: d })).rejects.toThrow("Resend down")
    expect((await db.select().from(s.messageLog).where(eq(s.messageLog.id, r.id)))[0]).toMatchObject({ status: "queued", error: "Resend down" })
    await expect(sendMessageRow(db, r.id, { deps: d, final: true })).rejects.toThrow()
    expect((await db.select().from(s.messageLog).where(eq(s.messageLog.id, r.id)))[0]!.status).toBe("failed")
  })

  it("skips a marketing message without the opt-in", async () => {
    const d = deps()
    const [r] = await db.insert(s.messageLog).values({ organizationId: ORG, customerId: "c121", kind: "pre-sell", key: "m1", channel: "email", to: "x@example.com", subject: "Tips", body: "Tips", status: "queued" }).returning()
    await db.insert(s.consent).values({ organizationId: ORG, customerId: "c121", marketingOptIn: false, marketingChannels: [], source: "checkout" })
    expect(await sendMessageRow(db, r!.id, { deps: d })).toBe("skipped")
    expect(d.email).not.toHaveBeenCalled()
  })
})

describe("the message queue handler", () => {
  it("drains a queued row through the handler (stubbed senders: Resend is not configured, so it fails and retries)", async () => {
    vi.stubEnv("RESEND_API_KEY", "")
    const r = await row("email", "receipt", "q1")
    const { enqueue } = await import("@/lib/queue")
    await enqueue(db, ORG, "message", r.id, { messageId: r.id })
    const result = await drain(db, { message: handlers.message! })
    expect(result.failed).toBeGreaterThanOrEqual(1)
    expect((await db.select().from(s.messageLog).where(eq(s.messageLog.id, r.id)))[0]!.error).toContain("RESEND_API_KEY")
  })
})

describe("inbound STOP and START", () => {
  it("appends one consent row per word, ignores everything else and a replay", async () => {
    const count = async () => (await db.select().from(s.consent).where(eq(s.consent.customerId, phoneCustomer))).length
    const before = await count()
    expect(await handleInboundText(db, phone, "Can you come earlier?")).toBe("ignored")
    expect(await count()).toBe(before)
    expect(await handleInboundText(db, phone, " stop ")).toBe("stop")
    expect(await handleInboundText(db, phone, "STOP")).toBe("stop")
    expect(await count()).toBe(before + 1)
    const { currentConsent } = await import("./consent")
    expect((await currentConsent(db, phoneCustomer)).smsStopped).toBe(true)
    expect(await handleInboundText(db, phone, "START")).toBe("start")
    expect((await currentConsent(db, phoneCustomer)).smsStopped).toBe(false)
    // Each consent row a reply appends is a `consent` event about the customer, by the system: STOP, then START; the replay and the stray text write none.
    expect(await eventsOf(db, { kind: "consent", customerId: phoneCustomer })).toMatchObject([
      { about: "customer", aboutId: phoneCustomer, jobId: null, who: "system", detail: { source: "reply", note: "STOP", marketingChannels: expect.not.arrayContaining(["sms"]) } },
      { about: "customer", who: "system", detail: { source: "reply", note: "START" } },
    ])
  })
})

describe("Twilio's signature", () => {
  it("validates what it signed and nothing else", () => {
    const params = { From: "+13035550142", Body: "STOP" }
    const sig = twilioSignature("https://example.com/api/webhooks/twilio", params, "tok")
    expect(validateTwilioSignature("https://example.com/api/webhooks/twilio", params, sig, "tok")).toBe(true)
    expect(validateTwilioSignature("https://example.com/api/webhooks/twilio", { ...params, Body: "START" }, sig, "tok")).toBe(false)
    expect(validateTwilioSignature("https://example.com/api/webhooks/twilio", params, null, "tok")).toBe(false)
  })
})

describe("a text to the office (queueStaffText)", () => {
  const deps = (configured: boolean) => {
    const sms = vi.fn(async () => ({ id: "sid" }))
    const email = vi.fn(async () => ({ id: "eid" }))
    return { sms, email, deps: { sms, email, smsConfigured: () => configured } as unknown as SendDeps }
  }
  it("goes through the text sender with no opt-out line and no email", async () => {
    const d = deps(true)
    await sendStaffMessage({ kind: "", to: "+19705550199", data: {}, channel: "sms", body: "Trailhead: Andrea Smith canceled Spring turn-on." }, d.deps)
    expect(d.sms).toHaveBeenCalledWith({ to: "+19705550199", body: "Trailhead: Andrea Smith canceled Spring turn-on." })
    expect(d.email).not.toHaveBeenCalled()
  })
  it("is skipped quietly while no text sender is set up, so the Home row and the email remain the record", async () => {
    const d = deps(false)
    await expect(sendStaffMessage({ kind: "", to: "+19705550199", data: {}, channel: "sms", body: "x" }, d.deps)).resolves.toBe(false)
    expect(d.sms).not.toHaveBeenCalled()
  })
})

describe("a day-before text or a reminder that comes round late", () => {
  // Wednesday May 5 2027, 9 am Mountain: the customer hour, the day before the visit.
  const HOUR = new Date("2027-05-05T15:00:00Z")
  const VISIT = "p4-turn-on"
  const place = (set: Partial<typeof s.visit.$inferInsert>) => db.update(s.visit).set({ status: "scheduled", scheduledOn: "2027-05-06", ...set }).where(eq(s.visit.id, VISIT))
  async function timed(kind: string, key: string, day = "2027-05-06") {
    const [r] = await db.insert(s.messageLog).values({ organizationId: ORG, customerId: phoneCustomer, visitId: VISIT, kind, key, channel: "sms", to: phone, body: "Trailhead: hello", data: { visit: { id: VISIT, day } }, status: "queued" }).returning()
    return r!
  }
  const after = async (id: string) => (await db.select().from(s.messageLog).where(eq(s.messageLog.id, id)))[0]!
  const stale = async (r: { id: string; key: string }, now: Date) => {
    const d = deps()
    expect(await sendMessageRow(db, r.id, { deps: d, now })).toBe("skipped")
    expect(d.sms).not.toHaveBeenCalled()
    expect(d.email).not.toHaveBeenCalled()
    expect(await after(r.id)).toMatchObject({ status: "skipped", error: "stale" })
    // nothing goes in its place
    expect(await db.select().from(s.messageLog).where(eq(s.messageLog.key, `${r.key}~email`))).toHaveLength(0)
  }

  it("goes the day before, at the customer hour and on a retry that evening", async () => {
    await place({})
    const d = deps()
    expect(await sendMessageRow(db, (await timed("day-before", "st-1")).id, { deps: d, now: HOUR })).toBe("sent")
    // 11:30 pm Mountain the same day: still the day before
    expect(await sendMessageRow(db, (await timed("day-before", "st-2")).id, { deps: d, now: new Date("2027-05-06T05:30:00Z") })).toBe("sent")
    expect(d.sms).toHaveBeenCalledTimes(2)
  })

  it("is not sent on the visit's own morning (a retry at 4 am Mountain would say tomorrow)", async () => {
    await place({})
    await stale(await timed("day-before", "st-3"), new Date("2027-05-06T10:00:00Z"))
  })

  it("is not sent when the visit was moved to another day, canceled, or is gone from the schedule", async () => {
    await place({ scheduledOn: "2027-05-10" })
    await stale(await timed("day-before", "st-4"), HOUR)
    await place({ status: "cancelled" })
    await stale(await timed("day-before", "st-5"), HOUR)
    await place({ status: "scheduled", scheduledOn: null })
    await stale(await timed("day-before", "st-6"), HOUR)
  })

  it("the reminder follows the same rule: sent while the day it names is ahead, not once it has come or moved", async () => {
    await place({ scheduledOn: "2027-05-12" })
    const d = deps()
    expect(await sendMessageRow(db, (await timed("date-confirm", "st-7", "2027-05-12")).id, { deps: d, now: HOUR })).toBe("sent")
    await stale(await timed("date-confirm", "st-8", "2027-05-12"), new Date("2027-05-12T15:00:00Z"))
    await stale(await timed("date-confirm", "st-9", "2027-05-13"), HOUR)
  })

  it("leaves every other kind, and a row with no visit, alone", async () => {
    await place({ status: "cancelled" })
    const d = deps()
    expect(await sendMessageRow(db, (await timed("date-set", "st-10")).id, { deps: d, now: HOUR })).toBe("sent")
    expect(await sendMessageRow(db, (await row("sms", "day-before", "st-11")).id, { deps: d, now: HOUR })).toBe("sent")
  })
})
