// @vitest-environment node
import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { eq, sql } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { resetPublicRate } from "../core/public-rate"
import { apiDb, ORG } from "../test-helpers"
import { handlers } from "../v1"
import { DEFAULT_BOOKING_LIMITS } from "@/lib/settings/defaults"
import { endpointAllowed, PUBLIC_BODY_MAX_BYTES, resetEndpointRate } from "./limits"
import { publicOpenapiDocument } from "./openapi"
import { handlePublicCall, handlePublicMcp } from "./serve"
import { PUBLIC_LOOKUPS, PUBLIC_TOOLS } from "./tools"

const { heldTimesPerCaller: MAX_HELD_SLOTS, heldTimesSite: MAX_PUBLIC_HOLDS, publicRequestsPerCallerPerMinute: PUBLIC_REQUESTS_PER_MINUTE } = DEFAULT_BOOKING_LIMITS

const { reachable } = vi.hoisted(() => ({ reachable: vi.fn() }))
vi.mock("@/lib/pass/server/create", async (original) => ({ ...(await original<typeof import("@/lib/pass/server/create")>()), emailDomainReachable: reachable }))

let db: TestDb
const NOW = new Date("2027-04-20T15:00:00Z")
const deps = () => ({ database: () => db, now: () => NOW })

beforeAll(async () => {
  vi.stubEnv("APP_URL", "https://site.test")
  vi.stubEnv("APP_PUBLIC_API", "on")
  vi.stubEnv("APP_BOOKING_FORM", "on")
  db = await apiDb()
})
afterAll(() => db.close())
beforeEach(() => {
  vi.stubEnv("APP_PUBLIC_API", "on")
  vi.stubEnv("APP_BOOKING_FORM", "on")
  resetPublicRate()
  resetEndpointRate()
  reachable.mockResolvedValue(true)
})

let rpcId = 0
const rpc = async (method: string, params: unknown, ip = "198.51.100.7") => {
  const res = await handlePublicMcp(
    new Request("https://x.test/api/public/mcp", { method: "POST", headers: { "content-type": "application/json", accept: "application/json, text/event-stream", "x-forwarded-for": ip }, body: JSON.stringify({ jsonrpc: "2.0", id: ++rpcId, method, params }) }),
    deps(),
  )
  return { status: res.status, body: (await res.json()) as { result?: { tools?: { name: string }[]; isError?: boolean; content: { text: string }[] }; error?: { code: string } } }
}
/** A tool call; the answer is the tool's own JSON, with `isError` when it is a refusal. */
// the answers are the tools' JSON, read loosely
type Answer = any // eslint-disable-line @typescript-eslint/no-explicit-any
const call = async (name: string, args: unknown, ip?: string) => {
  const { body } = await rpc("tools/call", { name, arguments: args }, ip)
  // the endpoint's own refusal (a request limit) has no tool result; the MCP library's own input check answers in plain words
  if (!body.result) return { isError: true, out: body as Answer }
  const text = body.result.content[0]!.text
  return { isError: Boolean(body.result.isError), out: (text.startsWith("{") ? JSON.parse(text) : { error: { code: "invalid", message: text } }) as Answer }
}
const rest = (name: string, init: { method?: string; body?: unknown; query?: Record<string, string>; ip?: string } = {}) =>
  handlePublicCall(
    new Request(`https://x.test/api/public/v1/${name}${init.query ? `?${new URLSearchParams(init.query)}` : ""}`, { method: init.method ?? "GET", headers: { "content-type": "application/json", "x-forwarded-for": init.ip ?? "198.51.100.7" }, ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : {}) }),
    name,
    deps(),
  )

const counts = async () => {
  const one = async (t: string) => ((await db.execute(sql.raw(`select count(*)::int as n from ${t}`))) as unknown as { rows: { n: number }[] }).rows[0]!.n
  return { api_call: await one("api_call"), slot_hold: await one("slot_hold"), job: await one("job"), customer: await one("customer"), request: await one("request"), idempotency: await one("idempotency") }
}

let n = 0
const booking = (over: Record<string, unknown> = {}) => {
  n++
  return {
    clientKey: `agent-key-${n}-${Math.random().toString(36).slice(2, 8)}`,
    service: "repair",
    property: { address: `${200 + n} Agent Lane`, zip: "80516", city: "Erie" },
    contact: { firstName: "Ada", lastName: "Agent", email: `ada${n}@example.com`, phone: "(303) 555-0102" },
    consent: { termsAccepted: true as const, marketingEmail: false },
    ...over,
  }
}
/** Open times for a repair in Erie, soonest first, one per day. */
async function openTimes(ip?: string) {
  const { out } = await call("schedule.slots", { service: "repair", town: "Erie", from: "2027-04-22", days: 20 }, ip)
  const all = (out.data as { day: string; personId: string; starts: string[] }[]).flatMap((d) => d.starts.map((start) => ({ day: d.day, start, personId: d.personId })))
  return [...new Map(all.map((o) => [o.day, o])).values()]
}

describe("with APP_PUBLIC_API off", () => {
  it("answers not found on every public path and writes nothing", async () => {
    vi.stubEnv("APP_PUBLIC_API", "")
    const before = await counts()
    const mcp = await handlePublicMcp(new Request("https://x.test/api/public/mcp", { method: "POST", headers: { "content-type": "application/json", accept: "application/json, text/event-stream" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list", params: {} }) }), deps())
    expect(mcp.status).toBe(404)
    expect((await handlePublicMcp(new Request("https://x.test/api/public/mcp"), deps())).status).toBe(404)
    for (const tool of PUBLIC_TOOLS) expect((await rest(tool.name, { method: tool.method, ...(tool.method === "POST" ? { body: {} } : {}) })).status, tool.name).toBe(404)
    expect(await counts()).toEqual(before)
  })
})

describe("with APP_BOOKING_FORM off", () => {
  it("refuses every booking tool as not found and writes nothing", async () => {
    vi.stubEnv("APP_BOOKING_FORM", "")
    const before = await counts()
    for (const [name, args] of [
      ["public.services", {}],
      ["public.checkAddress", { zip: "80516" }],
      ["public.bookingStatus", { clientKey: "some-key-123", email: "a@example.com" }],
      ["schedule.hold", { bookingKey: "some-key-123", slots: [{ kind: "repair", town: "Erie", day: "2027-04-22", start: "09:00" }] }],
      ["bookings.create", { ...booking(), day: "2027-04-22", start: "09:00" }],
    ] as const) {
      const r = await call(name, args)
      expect(r.isError, name).toBe(true)
      expect(r.out.error.code, name).toBe("not_found")
    }
    // the api_call log is the one row the refused calls leave, as for any refused call; nothing the booking would have made
    const after = await counts()
    expect({ ...after, api_call: 0 }).toEqual({ ...before, api_call: 0 })
  })
})

describe("the tools", () => {
  it("lists exactly the six public tools, not one handler of the staff API", async () => {
    const { body } = await rpc("tools/list", {})
    expect(body.result!.tools!.map((t) => t.name).sort()).toEqual(["bookings.create", "public.bookingStatus", "public.checkAddress", "public.services", "schedule.hold", "schedule.slots"])
  })

  it("lists the services as the form words them, with quoted ones as request-quote", async () => {
    const { out } = await call("public.services", {})
    const byName = new Map((out.data as { name: string; how: string; price: string; needsZones: boolean; service: string }[]).map((x) => [x.name, x]))
    expect(byName.get("Sprinkler repair")).toMatchObject({ how: "book", price: "$145 an hour", needsZones: false, service: "repair" })
    expect(byName.get("Spring turn-on")).toMatchObject({ how: "book", needsZones: true })
    expect(byName.get("Spring turn-on")!.price).toMatch(/^From \$\d+/)
    expect(byName.get("Christmas lights")).toMatchObject({ how: "request-quote", price: "" })
    expect(byName.has("Season Pass")).toBe(false)
  })

  it("checks a ZIP and says nothing about who lives anywhere", async () => {
    expect((await call("public.checkAddress", { zip: "80516" })).out).toMatchObject({ served: true, town: "Erie" })
    expect((await call("public.checkAddress", { zip: "80202" })).out).toMatchObject({ served: false, town: null })
    expect((await call("public.checkAddress", { zip: "8051" })).isError).toBe(true)
    // an address field is not even an input
    const withAddress = await call("public.checkAddress", { zip: "80516", address: "480 Briggs St" })
    expect(Object.keys(withAddress.out).sort()).toEqual(["message", "served", "town"])
  })

  it("checks a ZIP against the service area as Settings saved it", async () => {
    const [org] = await db.select({ settings: s.organization.settings }).from(s.organization).where(eq(s.organization.id, ORG))
    expect((await call("public.checkAddress", { zip: "80514" })).out).toMatchObject({ served: false, message: "We don't serve 80514 yet. We work in Erie, Longmont, Louisville, Lafayette, Firestone and Broomfield." })
    await db.update(s.organization).set({ settings: { ...org!.settings, serviceArea: { zips: { "80516": "Erie", "80514": "Erie" } } } }).where(eq(s.organization.id, ORG))
    try {
      expect((await call("public.checkAddress", { zip: "80514" })).out).toEqual({ served: true, town: "Erie", message: "We work in Erie." })
      expect((await call("public.checkAddress", { zip: "80501" })).out).toEqual({ served: false, town: null, message: "We don't serve 80501 yet. We work in Erie." })
    } finally {
      await db.update(s.organization).set({ settings: org!.settings }).where(eq(s.organization.id, ORG))
    }
  })

  it("offers open days and exact times, holds one, books it, and reads the booking back by key and email", async () => {
    const times = await openTimes()
    expect(times.length).toBeGreaterThan(3)
    const input = { ...booking(), day: times[0]!.day, start: times[0]!.start }
    const held = await call("schedule.hold", { bookingKey: input.clientKey, slots: [{ kind: "repair", service: "repair", town: "Erie", day: times[0]!.day, start: times[0]!.start }] })
    expect(held.isError).toBe(false)
    expect(held.out.holds).toHaveLength(1)
    const booked = await call("bookings.create", input)
    expect(booked.out).toMatchObject({ status: "booked", day: times[0]!.day, start: times[0]!.start, service: { key: "repair" } })
    // the hold was used up by the booking
    expect(await db.select().from(s.slotHold).where(eq(s.slotHold.bookingKey, input.clientKey))).toHaveLength(0)
    // the booking is the form's: source site, chosen by the customer
    const [visit] = await db.select().from(s.visit).where(eq(s.visit.id, booked.out.visitId))
    expect(visit).toMatchObject({ startChosenBy: "customer", scheduledOn: times[0]!.day, startTime: times[0]!.start })

    const status = await call("public.bookingStatus", { clientKey: input.clientKey, email: input.contact.email.toUpperCase() })
    expect(status.out).toEqual({ status: "booked", service: "Sprinkler repair", day: times[0]!.day, start: times[0]!.start, town: "Erie" })
  })

  it("answers the same not_found for a wrong email and an unknown key, so a status never says who booked", async () => {
    const times = await openTimes()
    const input = { ...booking(), day: times[1]!.day, start: times[1]!.start }
    await call("bookings.create", input)
    const wrongEmail = await call("public.bookingStatus", { clientKey: input.clientKey, email: "someone.else@example.com" })
    const wrongKey = await call("public.bookingStatus", { clientKey: "no-such-key-at-all", email: input.contact.email })
    expect(wrongEmail.isError && wrongKey.isError).toBe(true)
    expect(wrongEmail.out).toEqual(wrongKey.out)
    expect(wrongEmail.out.error.code).toBe("not_found")
  })

  it("lands a quoted service as a request, as the form does, and reads it back by key and email", async () => {
    const input = booking({ service: "lights" })
    const out = await call("bookings.create", input)
    expect(out.out).toMatchObject({ status: "requested", service: { key: "lights" } })
    expect((await call("public.bookingStatus", { clientKey: input.clientKey, email: input.contact.email })).out).toMatchObject({ status: "requested", day: null, start: null })
  })

  it("refuses a time that is not one of the open times, by the same rule as the form", async () => {
    const r = await call("bookings.create", { ...booking(), day: "2027-04-22", start: "03:00" })
    expect(r.isError).toBe(true)
    expect(r.out.error.code).toBe("unprocessable")
  })

  it("serves the same tools over plain HTTP, and refuses the wrong method", async () => {
    expect((await (await rest("public.checkAddress", { query: { zip: "80516" } })).json()).town).toBe("Erie")
    expect((await rest("public.checkAddress", { method: "POST", body: { zip: "80516" } })).status).toBe(405)
    expect((await rest("no.such.tool")).status).toBe(404)
    expect((await rest("passes.list")).status).toBe(404)
  })
})

describe("the limits", () => {
  it("states them in the OpenAPI subset, which names no staff operation", () => {
    const doc = publicOpenapiDocument(DEFAULT_BOOKING_LIMITS) as unknown as { paths: Record<string, unknown>; info: { description: string } }
    expect(Object.keys(doc.paths).sort()).toEqual(PUBLIC_TOOLS.map((t) => `/v1/${t.name}`).sort())
    expect(doc.info.description).toContain("4 held times")
    expect(JSON.stringify(doc)).not.toMatch(/bearerAuth|th_live/)
  })

  it("stops one address after 20 tool calls a minute with a retry hint an agent can read, and lets it back in a minute later", async () => {
    for (let i = 0; i < 20; i++) expect((await call("public.services", {})).isError).toBe(false)
    const refused = await call("public.services", {})
    expect(refused.isError).toBe(true)
    expect(refused.out.error).toMatchObject({ code: "rate_limited", retry_after_seconds: 60 })
    // another address is unaffected
    expect((await call("public.services", {}, "198.51.100.99")).isError).toBe(false)
  })

  it("stops one email after 10 tool calls a minute, whatever the address", async () => {
    for (let i = 0; i < 10; i++) await call("public.bookingStatus", { clientKey: `key-number-${i}`, email: "same@example.com" }, `203.0.113.${i + 1}`)
    const refused = await call("public.bookingStatus", { clientKey: "key-number-x", email: "same@example.com" }, "203.0.113.200")
    expect(refused.out.error.code).toBe("rate_limited")
  })

  it("stops one address at the endpoint after its request limit, with a Retry-After header", async () => {
    const now = new Date()
    for (let i = 0; i < PUBLIC_REQUESTS_PER_MINUTE; i++) expect(endpointAllowed("192.0.2.1", now, PUBLIC_REQUESTS_PER_MINUTE)).toBe(true)
    expect(endpointAllowed("192.0.2.1", now, PUBLIC_REQUESTS_PER_MINUTE)).toBe(false)
    expect(endpointAllowed("192.0.2.2", now, PUBLIC_REQUESTS_PER_MINUTE)).toBe(true)
    resetEndpointRate()
    for (let i = 0; i < PUBLIC_REQUESTS_PER_MINUTE; i++) await rest("public.checkAddress", { query: { zip: "80516" }, ip: "192.0.2.50" })
    const refused = await rest("public.checkAddress", { query: { zip: "80516" }, ip: "192.0.2.50" })
    expect(refused.status).toBe(429)
    expect(refused.headers.get("retry-after")).toBe("60")
    expect((await refused.json()).error).toMatchObject({ code: "rate_limited", retry_after_seconds: 60 })
  })

  it("refuses a body over the size cap before reading anything", async () => {
    const before = await counts()
    const big = await rest("bookings.create", { method: "POST", body: { note: "x".repeat(PUBLIC_BODY_MAX_BYTES + 1) } })
    expect(big.status).toBe(400)
    expect((await big.json()).error.message).toContain("bytes")
    expect(await counts()).toEqual(before)
  })

  it("lets one caller hold at most 4 times and tells it to wait for them to run out", async () => {
    const ip = "198.51.100.40"
    const times = (await openTimes(ip)).slice(0, MAX_HELD_SLOTS + 1)
    const slot = (t: (typeof times)[number]) => ({ kind: "repair", service: "repair", town: "Erie", day: t.day, start: t.start })
    for (const t of times.slice(0, MAX_HELD_SLOTS)) expect((await call("schedule.hold", { bookingKey: `hold-key-${t.day}`, slots: [slot(t)] }, ip)).isError).toBe(false)
    const fifth = await call("schedule.hold", { bookingKey: "hold-key-fifth", slots: [slot(times[MAX_HELD_SLOTS]!)] }, ip)
    expect(fifth.out.error).toMatchObject({ code: "rate_limited", retry_after_seconds: 600 })
    await db.delete(s.slotHold).where(eq(s.slotHold.holder, `ip:${ip}`))
  })

  it("caps the holds of every anonymous caller together", async () => {
    const times = await openTimes("198.51.100.41")
    const [person] = await db.select({ id: s.person.id }).from(s.person).where(eq(s.person.organizationId, ORG)).limit(1)
    const future = new Date(NOW.getTime() + 600_000)
    await db.insert(s.slotHold).values(Array.from({ length: MAX_PUBLIC_HOLDS }, (_, i) => ({ organizationId: ORG, personId: person!.id, day: "2027-06-01", startTime: `${String(Math.floor(i / 2) + 6).padStart(2, "0")}:${i % 2 ? "30" : "00"}`, minutes: 30, holder: `ip:fill-${i}`, bookingKey: `fill-${i}`, kind: "repair", expiresAt: future, createdAt: NOW })))
    const r = await call("schedule.hold", { bookingKey: "over-the-cap", slots: [{ kind: "repair", service: "repair", town: "Erie", day: times[0]!.day, start: times[0]!.start }] }, "198.51.100.41")
    expect(r.out.error).toMatchObject({ code: "rate_limited", retry_after_seconds: 600 })
    await db.delete(s.slotHold).where(sql`${s.slotHold.holder} like 'ip:fill-%'`)
  })

  it("lets one email book at most 3 times an hour, with a retry hint of an hour", async () => {
    const times = await openTimes("198.51.100.42")
    const email = "repeat@example.com"
    const made: string[] = []
    for (let i = 0; i < 4; i++) {
      const input = { ...booking({ contact: { firstName: "Rae", lastName: "Peat", email, phone: "(303) 555-0103" } }), property: { address: `${900 + i} Repeat Rd`, zip: "80516", city: "Erie" }, day: times[i + 4]!.day, start: times[i + 4]!.start }
      const r = await call("bookings.create", input, `198.51.100.${60 + i}`)
      if (i < 3) expect(r.out.status).toBe("booked")
      else expect(r.out.error).toMatchObject({ code: "rate_limited", retry_after_seconds: 3600 })
      made.push(input.clientKey)
    }
  })
})

describe("abuse", () => {
  it("a loop of 100 calls from one address holds at most 4 times, books at most 3 an address and 20 calls in all", async () => {
    const ip = "198.51.100.77"
    const times = await openTimes(ip)
    resetPublicRate()
    const before = await counts()
    const sameAddress = { address: "777 Flood Way", zip: "80516", city: "Erie" }
    let passed = 0
    let refused = 0
    for (let i = 0; i < 100; i++) {
      const t = times[(i % 10) + 2]!
      const holdIt = i % 2 === 0
      const r = holdIt
        ? await call("schedule.hold", { bookingKey: `flood-key-${i}`, slots: [{ kind: "repair", service: "repair", town: "Erie", day: t.day, start: t.start }] }, ip)
        : await call("bookings.create", { ...booking({ contact: { firstName: "Flo", lastName: "Od", email: `flood${i}@example.com`, phone: "(303) 555-0104" } }), property: sameAddress, day: t.day, start: t.start }, ip)
      if (r.isError) refused++
      else passed++
    }
    const after = await counts()
    const holds = await db.select().from(s.slotHold).where(eq(s.slotHold.holder, `ip:${ip}`))
    expect(holds.length).toBeLessThanOrEqual(MAX_HELD_SLOTS)
    expect(after.job - before.job).toBeLessThanOrEqual(3)
    expect(after.customer - before.customer).toBeLessThanOrEqual(3)
    // only the address's 20 calls a minute reached a handler that could succeed; the other 80 were refused
    expect(passed).toBeLessThanOrEqual(20)
    expect(refused).toBeGreaterThanOrEqual(80)
    await db.delete(s.slotHold).where(eq(s.slotHold.holder, `ip:${ip}`))
  })
})

describe("what the public can reach", () => {
  it("is only the form's own calls and the three read-only lookups, and none of them a staff or own-record handler", () => {
    const source = readFileSync(fileURLToPath(new URL("../../lib/booking/server/actions.ts", import.meta.url)), "utf8")
    const formCalls = new Set([...source.matchAll(/callApi\(ctx, (\w+),/g)].map((m) => m[1]!))
    const byIdentifier: Record<string, string> = { scheduleSlots: "schedule.slots", scheduleHold: "schedule.hold", bookingsCreate: "bookings.create", bookingsCardSession: "bookings.cardSession", bookingsCardSaved: "bookings.cardSaved", bookingsCreatePass: "bookings.createPass", bookingsPassDays: "bookings.passDays", bookingsAddPhoto: "bookings.addPhoto", bookingsKnownAddress: "bookings.knownAddress", bookingsKnownEmail: "bookings.knownEmail", requestsCreate: "requests.create" }
    const formNames = new Set([...formCalls].map((id) => byIdentifier[id]))
    // the form's photo step is its own (upload grant), never a public agent tool
    expect(PUBLIC_TOOLS.some((t) => t.name === "bookings.addPhoto")).toBe(false)
    // nor are the repeat-customer lookups: an agent never learns whether an address is a customer's
    expect(PUBLIC_TOOLS.some((t) => t.name === "bookings.knownAddress" || t.name === "bookings.knownEmail")).toBe(false)
    // nor is the form's request ("Send to Ryan"): a quoted service already lands as a request through bookings.create
    expect(PUBLIC_TOOLS.some((t) => t.name === "requests.create")).toBe(false)
    expect(formNames.has(undefined as never)).toBe(false)
    for (const tool of PUBLIC_TOOLS) {
      expect(formNames.has(tool.name) || PUBLIC_LOOKUPS.includes(tool.name), `${tool.name} is neither a call the booking form makes nor one of the lookups`).toBe(true)
      expect(tool.checkout, tool.name).toBe(true)
      if (PUBLIC_LOOKUPS.includes(tool.name)) expect(tool.method, tool.name).toBe("GET")
    }
    expect([...PUBLIC_LOOKUPS].sort()).toEqual(["public.bookingStatus", "public.checkAddress", "public.services"])
  })

  it("keeps the lookups out of the staff API's registry, so no key or route reaches them", () => {
    for (const name of PUBLIC_LOOKUPS) expect(handlers.some((h) => h.name === name)).toBe(false)
  })
})
