// @vitest-environment node
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { CONTACT_POSTS_PER_CALLER_PER_MINUTE, resetPublicRate } from "@/api/core/public-rate"
import { apiDb } from "@/api/test-helpers"

// The email goes through Resend, which is replaced so the route runs on its own. The post is also kept as a request (Hannah, Dec 8 2026): held outside Customers, Jobs
// and the schedule, so a form post still makes no customer and no job until a person acts. The database is the in-memory test one.
const held = vi.hoisted(() => ({ send: vi.fn(), db: null as unknown, reachable: vi.fn() }))
vi.mock("resend", () => ({ Resend: class { emails = { send: held.send } } }))
vi.mock("@/db", () => ({ db: () => held.db }))
vi.mock("@/lib/pass/server/create", async (original) => ({ ...(await original<typeof import("@/lib/pass/server/create")>()), emailDomainReachable: held.reachable }))

import { POST } from "./route"

let db: TestDb
beforeAll(async () => {
  vi.stubEnv("APP_URL", "https://site.test")
  db = await apiDb()
  held.db = db
})
afterAll(() => db.close())
beforeEach(() => {
  held.send.mockReset()
  held.send.mockResolvedValue({ error: null })
  held.reachable.mockResolvedValue(true)
  resetPublicRate()
})
afterEach(() => vi.restoreAllMocks())

const form = (fields: Record<string, string>, headers: Record<string, string> = {}) => {
  const data = new FormData()
  for (const [k, v] of Object.entries(fields)) data.set(k, v)
  return new Request("https://x.test/api/contact", { method: "POST", body: data, headers })
}
const inquiry = { name: "Maya Rowan", email: "Maya.Rowan@Example.com", phone: "970-555-0119", address: "88 Briggs Street, Erie, CO 80516", service: "Full Irrigation Installs", message: "Four zones, new build" }
const requests = () => db.select().from(s.request)

describe("POST /api/contact", () => {
  it("sends Ryan one email with the visitor's words and answers success", async () => {
    const res = await POST(form({ ...inquiry, email: "maya.email-only@example.com" }))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ success: true })
    expect(held.send).toHaveBeenCalledTimes(1)
    const sent = held.send.mock.calls[0]![0]
    expect(sent).toMatchObject({ to: "ryan@trailheadirrigation.com", replyTo: "maya.email-only@example.com", subject: "New Contact: Full Irrigation Installs — Maya Rowan" })
    expect(sent.text).toContain("Address: 88 Briggs Street, Erie, CO 80516")
    expect(sent.text).toContain("Four zones, new build")
  })

  it("also keeps the post as a request: held outside Customers and Jobs, one Home row, the one contact email to the office, nothing to the person", async () => {
    const customers = (await db.select().from(s.customer)).length
    const jobs = (await db.select().from(s.job)).length
    const res = await POST(form({ ...inquiry, email: "maya.saved@example.com" }, { "x-forwarded-for": "198.51.100.7" }))
    expect(res.status).toBe(200)
    const [saved] = (await requests()).filter((r) => r.email === "maya.saved@example.com")
    expect(saved).toMatchObject({ firstName: "Maya", lastName: "Rowan", phone: "+19705550119", street: "88 Briggs Street", town: "Erie", zip: "80516", serviceName: "Full Irrigation Installs", words: "Four zones, new build", source: "contact-form", seenAt: null, archivedAt: null, becameQuoteId: null, customerId: null })
    expect((await db.select().from(s.customer)).length).toBe(customers)
    expect((await db.select().from(s.job)).length).toBe(jobs)
    const [alert] = await db.select().from(s.adminAlert).where(eq(s.adminAlert.key, saved!.id))
    expect(alert).toMatchObject({ kind: "quote-request", message: "New request from Maya Rowan, Full Irrigation Installs, Erie." })
    // the contact email to Ryan is the one email the office gets: the request's own alert email is not queued for a contact post
    expect(held.send).toHaveBeenCalledTimes(1)
    expect((await db.select().from(s.queueItem)).some((q) => q.key.includes(`new-request:${saved!.id}`))).toBe(false)
    // nothing is queued for the person: no message to a stranger (decision 2)
    expect((await db.select().from(s.messageLog)).filter((m) => m.to === "maya.saved@example.com")).toEqual([])
  })

  it("says what was left out when the address and message are empty", async () => {
    await POST(form({ ...inquiry, email: "maya.blank@example.com", address: "", message: "" }))
    const sent = held.send.mock.calls[0]![0]
    expect(sent.text).toContain("Address: (Not provided)")
    expect(sent.text).toContain("(No message provided)")
    expect((await requests()).find((r) => r.email === "maya.blank@example.com")).toMatchObject({ street: null, words: null })
  })

  it("a failure to save never stops the email to Ryan", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    const broken = held.db
    held.db = new Proxy({}, { get() { throw new Error("database down") } })
    try {
      const res = await POST(form({ ...inquiry, email: "maya.down@example.com" }))
      expect(res.status).toBe(200)
      expect(held.send).toHaveBeenCalledTimes(1)
    } finally {
      held.db = broken
    }
  })

  it("past three posts an hour from one email the fourth is a 429: no fourth request is kept and no fourth email goes", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    const statuses: number[] = []
    for (let i = 0; i < 4; i++) {
      resetPublicRate()
      statuses.push((await POST(form({ ...inquiry, email: "maya.many@example.com", address: `${i} Different St` }))).status)
    }
    expect(statuses).toEqual([200, 200, 200, 429])
    expect(held.send).toHaveBeenCalledTimes(3)
    expect((await requests()).filter((r) => r.email === "maya.many@example.com")).toHaveLength(3)
  })

  it("past three posts an hour for one address the fourth is a 429 with the brake's sentence, and nothing more is kept or sent", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    let last: Response | undefined
    for (let i = 0; i < 4; i++) {
      resetPublicRate()
      last = await POST(form({ ...inquiry, email: `maya.same${i}@example.com`, address: "9 Same Address Way" }))
    }
    expect(last!.status).toBe(429)
    expect(await last!.json()).toEqual({ error: "Too many requests. Wait a minute and try again." })
    expect(held.send).toHaveBeenCalledTimes(3)
    expect((await requests()).filter((r) => r.street === "9 Same Address Way")).toHaveLength(3)
  })

  it("one client address is braked before anything is kept or sent: five posts a minute, the sixth a 429", async () => {
    // the save is made to fail (not a limit), so only the brake on the address is counted here
    vi.spyOn(console, "error").mockImplementation(() => {})
    const working = held.db
    held.db = new Proxy({}, { get() { throw new Error("database down") } })
    try {
      const from = { "x-forwarded-for": "203.0.113.50" }
      for (let i = 0; i < CONTACT_POSTS_PER_CALLER_PER_MINUTE; i++) expect((await POST(form({ ...inquiry, email: `maya.flood${i}@example.com` }, from))).status).toBe(200)
      const refused = await POST(form({ ...inquiry, email: "maya.flood9@example.com" }, from))
      expect(refused.status).toBe(429)
      expect(await refused.json()).toEqual({ error: "Too many requests. Wait a minute and try again." })
      expect(held.send).toHaveBeenCalledTimes(CONTACT_POSTS_PER_CALLER_PER_MINUTE)
      // another address is not held by it
      expect((await POST(form({ ...inquiry, email: "maya.other@example.com" }, { "x-forwarded-for": "203.0.113.51" }))).status).toBe(200)
    } finally {
      held.db = working
    }
  })

  it("a post that fills the hidden field is answered as a success and nothing is kept or sent", async () => {
    const before = (await requests()).length
    const res = await POST(form({ ...inquiry, website: "http://spam.test" }))
    expect(res.status).toBe(200)
    expect(held.send).not.toHaveBeenCalled()
    expect((await requests()).length).toBe(before)
  })

  it("an email whose mail server cannot be found is not kept, and still goes to Ryan", async () => {
    held.reachable.mockResolvedValue(false)
    vi.spyOn(console, "error").mockImplementation(() => {})
    await POST(form({ ...inquiry, email: "maya.nomx@nowhere.invalid" }))
    expect(held.send).toHaveBeenCalledTimes(1)
    expect((await requests()).some((r) => r.email === "maya.nomx@nowhere.invalid")).toBe(false)
  })

  it("a missing field is a 400 and sends nothing", async () => {
    expect((await POST(form({ name: "Maya", email: "m@example.com" }))).status).toBe(400)
    expect(held.send).not.toHaveBeenCalled()
  })

  it("a failed send is a 500", async () => {
    held.send.mockResolvedValue({ error: { message: "no" } })
    vi.spyOn(console, "error").mockImplementation(() => {})
    const res = await POST(form({ ...inquiry, email: "maya.fail@example.com" }))
    expect(res.status).toBe(500)
    expect(await res.json()).toEqual({ error: "Failed to send message" })
  })
})
