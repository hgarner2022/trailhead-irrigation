// @vitest-environment node
// A message goes once and is never lost: what the sender and the queue do when the database, the function or the provider fails halfway (backend check, Dec 23 2026).
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"
import { and, eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { Database } from "@/db/types"
import type { TestDb } from "@/db/test-db"
import { apiDb, ORG } from "@/api/test-helpers"
import { claimNext, CLAIM_MINUTES, drain, enqueue, MAX_ATTEMPTS } from "@/lib/queue"
import { retryQueueTasks } from "@/lib/admin/queue-retry"
import { SendRefusedError } from "./refused"
import { sendMessageRow, sendStaffMessage, type SendDeps } from "./send"
import { sameWords } from "./twilio"

let db: TestDb
const phone = "+13035550142"
beforeAll(async () => {
  db = await apiDb()
  await db.update(s.customer).set({ phone, email: "andrea@example.com" }).where(eq(s.customer.id, "c100"))
})
afterAll(() => db.close())

type Fake = SendDeps & { email: ReturnType<typeof vi.fn>; sms: ReturnType<typeof vi.fn>; findTexts: ReturnType<typeof vi.fn> }
const deps = (over: Partial<SendDeps> = {}) => ({ email: vi.fn(async () => ({ id: "re_1" })), sms: vi.fn(async () => ({ id: "SM1" })), findTexts: vi.fn(async () => []), smsConfigured: () => true, ...over }) as unknown as Fake

let n = 0
async function row(channel: "email" | "sms", over: Partial<typeof s.messageLog.$inferInsert> = {}) {
  n++
  const [r] = await db.insert(s.messageLog).values({ organizationId: ORG, customerId: "c100", kind: "date-set", key: `once-${n}`, channel, to: channel === "sms" ? phone : "andrea@example.com", subject: channel === "email" ? "Hello" : null, body: `Trailhead: hello ${n}`, status: "queued", ...over }).returning()
  return r!
}
const read = async (id: string) => (await db.select().from(s.messageLog).where(eq(s.messageLog.id, id)))[0]!

/** The same database, except that writing "sent" on a message fails while `down()` says so: the provider has the message and the row does not know. */
function losesTheAnswer(down: () => boolean): Database {
  return new Proxy(db, {
    get(target, prop) {
      const value = Reflect.get(target, prop)
      if (prop !== "update") return typeof value === "function" ? value.bind(target) : value
      return (table: unknown) => {
        const builder = target.update(table as never) as unknown as { set: (v: Record<string, unknown>) => unknown }
        return { set: (v: Record<string, unknown>) => { if (table === s.messageLog && v.status === "sent" && down()) throw new Error("database went away"); return builder.set(v) } }
      }
    },
  }) as unknown as Database
}

describe("the write fails just after the provider took the message", () => {
  it("an email carries the same idempotency key on the retry, so Resend sends it once", async () => {
    const d = deps()
    const r = await row("email")
    let down = true
    const flaky = losesTheAnswer(() => down)
    await expect(sendMessageRow(flaky, r.id, { deps: d })).rejects.toThrow("database went away")
    down = false
    expect(await sendMessageRow(flaky, r.id, { deps: d })).toBe("sent")
    const keys = d.email.mock.calls.map((c) => (c[0] as { idempotencyKey?: string }).idempotencyKey)
    expect(keys).toEqual([`message-${r.id}`, `message-${r.id}`])
  })

  it("a text is found in Twilio's own list on the retry and is not sent again", async () => {
    const r = await row("sms")
    let down = true
    const flaky = losesTheAnswer(() => down)
    const d = deps({ findTexts: vi.fn(async () => [{ id: "SM1" }]) as never })
    await expect(sendMessageRow(flaky, r.id, { deps: d })).rejects.toThrow("database went away")
    down = false
    expect(await sendMessageRow(flaky, r.id, { deps: d })).toBe("sent")
    expect(d.sms).toHaveBeenCalledTimes(1)
    expect(await read(r.id)).toMatchObject({ status: "sent", providerId: "SM1" })
  })

  it("a short failure is written again at once, with no second send", async () => {
    const r = await row("sms")
    let failures = 1
    const d = deps({ sms: vi.fn(async () => ({ id: "SM-short" })) as never })
    expect(await sendMessageRow(losesTheAnswer(() => failures-- > 0), r.id, { deps: d })).toBe("sent")
    expect(d.sms).toHaveBeenCalledTimes(1)
  })

  it("the health note failing never makes a sent text look unsent", async () => {
    const r = await row("sms")
    const broken = new Proxy(db, {
      get(target, prop) {
        const value = Reflect.get(target, prop)
        if (prop !== "update") return typeof value === "function" ? value.bind(target) : value
        return (table: unknown) => { if (table === s.organization) throw new Error("no"); return target.update(table as never) }
      },
    }) as unknown as Database
    await db.update(s.organization).set({ settings: { ...(await db.select().from(s.organization).where(eq(s.organization.id, ORG)))[0]!.settings, integrations: { twilio: { state: "rejected", at: "2027-01-01T00:00:00.000Z" } } } }).where(eq(s.organization.id, ORG))
    const d = deps({ sms: vi.fn(async () => ({ id: "SM-health" })) as never })
    expect(await sendMessageRow(broken, r.id, { deps: d })).toBe("sent")
    expect(await read(r.id)).toMatchObject({ status: "sent", providerId: "SM-health" })
  })
})

describe("a text whose first try has no known end", () => {
  const lost = async () => {
    const r = await row("sms")
    await expect(sendMessageRow(db, r.id, { deps: deps({ sms: vi.fn(async () => { throw new Error("fetch failed") }) as never }) })).rejects.toThrow("fetch failed")
    return r
  }
  it("is sent when Twilio has no such text", async () => {
    const d = deps({ sms: vi.fn(async () => ({ id: "SM-late" })) as never })
    const r = await lost()
    expect(await sendMessageRow(db, r.id, { deps: d })).toBe("sent")
    expect(d.findTexts).toHaveBeenCalledTimes(1)
    expect(d.sms).toHaveBeenCalledTimes(1)
  })
  it("is not mistaken for another message's text with the same words", async () => {
    await row("sms", { status: "sent", providerId: "SM-other" })
    const r = await lost()
    const d = deps({ findTexts: vi.fn(async () => [{ id: "SM-other" }]) as never, sms: vi.fn(async () => ({ id: "SM-own" })) as never })
    expect(await sendMessageRow(db, r.id, { deps: d })).toBe("sent")
    expect(await read(r.id)).toMatchObject({ providerId: "SM-own" })
  })
  it("is never sent blind while Twilio cannot say: it waits, then fails where the office sees it", async () => {
    const r = await lost()
    const d = deps({ findTexts: vi.fn(async () => { throw new Error("Twilio failed: 503") }) as never })
    await expect(sendMessageRow(db, r.id, { deps: d })).rejects.toThrow("Twilio failed: 503")
    await expect(sendMessageRow(db, r.id, { deps: d, final: true })).rejects.toThrow("Twilio failed: 503")
    expect(d.sms).not.toHaveBeenCalled()
    expect((await read(r.id)).status).toBe("failed")
  })
  it("needs no look when Twilio itself refused the first try", async () => {
    const r = await row("sms")
    await expect(sendMessageRow(db, r.id, { deps: deps({ sms: vi.fn(async () => { throw new SendRefusedError("Twilio failed: Bad number") }) as never }) })).rejects.toThrow("Bad number")
    const d = deps({ sms: vi.fn(async () => ({ id: "SM-again" })) as never })
    expect(await sendMessageRow(db, r.id, { deps: d })).toBe("sent")
    expect(d.findTexts).not.toHaveBeenCalled()
  })
  it("reads the same words past what a trial account puts in front, and other words as another text", () => {
    expect(sameWords("Sent from your Twilio trial account - Trailhead: hello.", "Trailhead: hello.")).toBe(true)
    expect(sameWords("Trailhead: goodbye.", "Trailhead: hello.")).toBe(false)
  })
})

describe("an email older than Resend remembers its key", () => {
  const T0 = new Date("2027-04-20T15:00:00Z")
  it("is not sent again when nobody knows how the first try ended, and is when Resend refused it", async () => {
    const unknown = await row("email")
    await expect(sendMessageRow(db, unknown.id, { now: T0, deps: deps({ email: vi.fn(async () => { throw new Error("fetch failed") }) as never }) })).rejects.toThrow()
    const refused = await row("email")
    await expect(sendMessageRow(db, refused.id, { now: T0, deps: deps({ email: vi.fn(async () => { throw new SendRefusedError("Resend failed: Bad key") }) as never }) })).rejects.toThrow()
    const later = new Date(T0.getTime() + 25 * 3_600_000)
    const d = deps()
    await expect(sendMessageRow(db, unknown.id, { now: later, deps: d })).rejects.toThrow("fetch failed")
    expect(d.email).not.toHaveBeenCalled()
    expect(await sendMessageRow(db, refused.id, { now: later, deps: d })).toBe("sent")
  })
})

it("two senders on one row: one sends", async () => {
  const r = await row("sms")
  const d = deps({ sms: vi.fn(async () => ({ id: "SM-race" })) as never })
  expect((await Promise.all([sendMessageRow(db, r.id, { deps: d }), sendMessageRow(db, r.id, { deps: d })])).sort()).toEqual(["gone", "sent"])
  expect(d.sms).toHaveBeenCalledTimes(1)
})

describe("a note to the office", () => {
  it("carries the queue item's key by email, and looks before it texts a second time", async () => {
    const d = deps({ findTexts: vi.fn(async () => [{ id: "SM9" }]) as never })
    await sendStaffMessage({ kind: "admin-alert", to: "ryan@example.com", data: { origin: "https://x.test", title: "T", detail: "D", path: "/admin" } }, d, { key: "q1" })
    expect(d.email).toHaveBeenCalledWith(expect.objectContaining({ idempotencyKey: "message-q1" }))
    await sendStaffMessage({ kind: "", to: phone, data: {}, channel: "sms", body: "Trailhead: x" }, d, { key: "q2", since: new Date() })
    expect(d.sms).not.toHaveBeenCalled()
    await sendStaffMessage({ kind: "", to: phone, data: {}, channel: "sms", body: "Trailhead: x" }, d, { key: "q2" })
    expect(d.sms).toHaveBeenCalledTimes(1)
  })
})

describe("the function is killed while it works", () => {
  const T0 = new Date("2027-04-20T15:00:00Z")
  const later = (m: number) => new Date(T0.getTime() + m * 60_000)
  const item = async (key: string) => (await db.select().from(s.queueItem).where(eq(s.queueItem.key, key)))[0]!
  it("the claimed item runs again after the wait, not before", async () => {
    await enqueue(db, ORG, "geocode", "killed-1", {}, T0)
    expect(await claimNext(db, ["geocode"], T0)).toMatchObject({ key: "killed-1", attempts: 1 })
    expect(await claimNext(db, ["geocode"], later(CLAIM_MINUTES - 1))).toBeUndefined()
    expect(await drain(db, { geocode: async () => {} }, () => later(CLAIM_MINUTES + 1))).toEqual({ done: 1, failed: 0 })
    expect(await item("killed-1")).toMatchObject({ status: "done", attempts: 2 })
  })
  it("killed on its last try, it is failed with the words Home already shows", async () => {
    await enqueue(db, ORG, "geocode", "killed-2", {}, T0)
    await db.update(s.queueItem).set({ status: "claimed", claimedAt: T0, attempts: MAX_ATTEMPTS }).where(eq(s.queueItem.key, "killed-2"))
    const run = vi.fn(async () => {})
    await drain(db, { geocode: run }, () => later(CLAIM_MINUTES + 1))
    expect(run).not.toHaveBeenCalled()
    expect(await item("killed-2")).toMatchObject({ status: "failed", lastError: "no error recorded" })
  })
  it("a charge is never run again by the clock: it fails and waits for a person", async () => {
    await enqueue(db, ORG, "pass-charge", "killed-3", { visitId: "v", retry: true }, T0)
    await claimNext(db, ["pass-charge"], T0)
    const run = vi.fn(async () => {})
    await drain(db, { "pass-charge": run }, () => later(CLAIM_MINUTES + 1))
    expect(run).not.toHaveBeenCalled()
    expect(await item("killed-3")).toMatchObject({ status: "failed", lastError: "no error recorded" })
  })
  it("Home's Retry sends a message that had given up", async () => {
    const r = await row("email", { status: "failed", error: "Resend failed: Bad key" })
    await enqueue(db, ORG, "message", r.id, { messageId: r.id }, T0)
    await db.update(s.queueItem).set({ status: "failed", lastError: "Resend failed: Bad key", attempts: MAX_ATTEMPTS }).where(eq(s.queueItem.key, r.id))
    expect(await retryQueueTasks(db, ORG, [(await item(r.id)).id])).toBe(1)
    const d = deps()
    expect(await sendMessageRow(db, r.id, { deps: d })).toBe("sent")
  })
})

describe("a booking that asked for text and email, with no text sender", () => {
  const visitData = (id: string, day: string) => ({ origin: "https://x.test", firstName: "Andrea", accountUrl: "https://x.test/account", signInUrl: "https://x.test/account/sign-in", serviceName: "sprinkler repair", visit: { id, name: "repair", day, startTime: "09:00", who: null, address: "1 A St", location: "1 A St, Erie", icsUrl: "https://x.test/i" } })
  const twins = (key: string) => db.select().from(s.messageLog).where(and(eq(s.messageLog.customerId, "c100"), eq(s.messageLog.key, `${key}~email`)))
  it("gets the confirmation email and not a second one from the date text", async () => {
    const [v] = await db.select().from(s.visit).limit(1)
    await row("email", { kind: "booking-confirmation", key: v!.id, visitId: v!.id, data: visitData(v!.id, "2027-05-04") })
    const text = await row("sms", { visitId: v!.id, key: `${v!.id}-2027-05-04`, data: visitData(v!.id, "2027-05-04") })
    expect(await sendMessageRow(db, text.id, { deps: deps({ smsConfigured: () => false }) })).toBe("skipped")
    expect(await twins(text.key)).toEqual([])
    // a later day is news: it still goes by email
    const moved = await row("sms", { visitId: v!.id, key: `${v!.id}-2027-05-06`, data: visitData(v!.id, "2027-05-06") })
    await sendMessageRow(db, moved.id, { deps: deps({ smsConfigured: () => false }) })
    expect(await twins(moved.key)).toHaveLength(1)
  })
})
