// @vitest-environment node
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { and, eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { apiDb, ORG } from "@/api/test-helpers"
import { buildDrive, estimateDriveTimes, pruneLoci } from "../drive-times"
import { driveMinutes, START_POINT, type OfferLocus } from "../offer"
import { buildChunks, elementsOf, mapboxDriveTimes, resetMapboxState, takeRequests, type Located } from "./mapbox"
import { MAPBOX_MATRIX_STOP_ELEMENTS as STOP, stopAtFor } from "./provider-limits"
import { monthKey, reserve } from "./provider-usage"

const reportError = vi.hoisted(() => vi.fn())
vi.mock("@/lib/sentry/report", () => ({ reportError }))

let db: TestDb
beforeAll(async () => {
  db = await apiDb()
})
afterAll(() => db.close())

const NOW = new Date("2026-12-14T17:00:00Z")
const at = (lat: number, lng: number, town: OfferLocus["town"] = "Erie"): OfferLocus => ({ town, point: { lat, lng } })
const A = at(40.05, -105.05)
const B = at(40.16, -105.1, "Longmont")
const C = at(39.93, -105.13, "Louisville")

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } })
/** A stub network that answers every request with 10 minutes (600 s) per pair and records what it was asked. */
function okStub() {
  const calls: string[] = []
  const f = vi.fn(async (url: string | URL | Request) => {
    const u = new URL(String(url))
    calls.push(u.pathname + u.search)
    const n = (u.searchParams.get("sources") ?? "").split(";").length
    const m = (u.searchParams.get("destinations") ?? "").split(";").length
    return json({ code: "Ok", durations: Array.from({ length: n }, () => Array.from({ length: m }, () => 600)) })
  })
  return { f: f as unknown as typeof fetch, calls }
}
const make = (f: typeof fetch, now = NOW) => mapboxDriveTimes({ db, organizationId: ORG, now: () => now, fetch: f })
const ask = (t: ReturnType<typeof make>, from = [A, B], to = [A, B, C]) => t.matrix({ from, to }, { timeoutMs: 200 })

beforeEach(async () => {
  resetMapboxState()
  reportError.mockClear()
  vi.stubEnv("MAPBOX_TOKEN", "sk.test-token")
  await db.delete(s.providerUsage)
  await db.delete(s.adminAlert).where(eq(s.adminAlert.kind, "provider-limit"))
})
afterEach(() => vi.unstubAllEnvs())

describe("Mapbox answers", () => {
  it("returns road minutes, not estimated, and puts the token only in the request", async () => {
    const { f, calls } = okStub()
    const got = await ask(make(f))
    expect(got.estimated).toBe(false)
    expect(got.source).toBe("mapbox")
    expect(got.minutes[0]![1]).toBe(10)
    expect(got.minutes[0]![0]).toBe(0)
    expect(calls[0]).toContain("/directions-matrix/v1/mapbox/driving/")
    expect(calls[0]).toContain("annotations=duration")
  })
  it("is off silently with no token: the estimate answers and nothing is called or counted", async () => {
    vi.stubEnv("MAPBOX_TOKEN", "")
    const { f } = okStub()
    const got = await ask(make(f))
    expect(f).not.toHaveBeenCalled()
    expect(got.estimated).toBe(true)
    expect(got.minutes[0]![1]).toBeCloseTo(driveMinutes(A, B))
    expect(await db.select().from(s.providerUsage)).toHaveLength(0)
    expect(reportError).not.toHaveBeenCalled()
  })
  it("a place with no point is the estimate and the result says so", async () => {
    const { f } = okStub()
    const got = await ask(make(f), [A], [B, { town: "Lafayette" }])
    expect(got.estimated).toBe(true)
    expect(got.minutes[0]![0]).toBe(10)
  })
  it("a null duration (no route) is the estimate for that pair", async () => {
    const f = vi.fn(async () => json({ code: "Ok", durations: [[null, 600]] })) as unknown as typeof fetch
    const got = await make(f).matrix({ from: [A], to: [B, C] }, { timeoutMs: 200 })
    expect(got.estimated).toBe(true)
    expect(got.minutes[0]![0]).toBeCloseTo(driveMinutes(A, B))
    expect(got.minutes[0]![1]).toBe(10)
  })
})

describe("every failure is the estimate and never blocks", () => {
  const expectEstimate = async (f: typeof fetch) => {
    const got = await ask(make(f))
    expect(got.estimated).toBe(true)
    expect(got.source).toBe("estimate")
    expect(got.minutes[0]![1]).toBeCloseTo(driveMinutes(A, B))
    return got
  }
  it("a fetch that throws", async () => {
    await expectEstimate((async () => {
      throw new Error("boom")
    }) as unknown as typeof fetch)
    expect(reportError).toHaveBeenCalledTimes(1)
  })
  it("a timeout", async () => {
    const f = ((_u: string, init: RequestInit) => new Promise((_r, rej) => init.signal!.addEventListener("abort", () => rej(new Error("aborted"))))) as unknown as typeof fetch
    await expectEstimate(f)
  })
  for (const status of [401, 403, 429, 500]) {
    it(`an HTTP ${status}`, async () => {
      await expectEstimate((async () => json({ message: "no" }, status)) as unknown as typeof fetch)
      expect(reportError).toHaveBeenCalledTimes(1)
      // the report carries no URL, token or coordinate
      expect(JSON.stringify(reportError.mock.calls)).not.toMatch(/sk\.test-token|access_token|40\.05/)
    })
  }
  it("a bad body", async () => {
    await expectEstimate((async () => json({ code: "Ok", durations: "nope" })) as unknown as typeof fetch)
    await expectEstimate((async () => new Response("<html>", { status: 200 })) as unknown as typeof fetch)
    await expectEstimate((async () => json({ code: "Ok", durations: [[1]] })) as unknown as typeof fetch)
  })
  it("a 401 raises one Home row once; it reports once an hour", async () => {
    const f = (async () => json({}, 401)) as unknown as typeof fetch
    await ask(make(f))
    await ask(make(f))
    const rows = await db.select().from(s.adminAlert).where(eq(s.adminAlert.kind, "provider-limit"))
    expect(rows).toHaveLength(1)
    expect(rows[0]!.message).toBe("Mapbox is not answering. Estimated drive times are in use.")
    expect(reportError).toHaveBeenCalledTimes(1)
  })
  it("buildDrive over a failing provider never throws and says estimated", async () => {
    const f = (async () => json({}, 429)) as unknown as typeof fetch
    const built = await buildDrive(make(f), [START_POINT, A, B])
    expect(built.estimated).toBe(true)
    expect(built.drive(A, B)).toBeCloseTo(driveMinutes(A, B))
  })
})

describe("the request builder", () => {
  const pts = (n: number): Located[] => Array.from({ length: n }, (_, i) => ({ key: `p${i}`, lng: -105 + i / 100, lat: 40 + i / 100 }))
  it("never sends more than 25 coordinates a request, whatever the size", () => {
    for (const n of [2, 5, 12, 13, 24, 25, 26, 60, 400]) {
      for (const c of buildChunks(pts(n), pts(n))) expect(c.coords.length).toBeLessThanOrEqual(25)
    }
  })
  it("covers every pair exactly once", () => {
    const seen = new Set<string>()
    const from = pts(30)
    const to = pts(14)
    for (const c of buildChunks(from, to)) for (const i of c.sources) for (const j of c.destinations) seen.add(`${c.coords[i]!.key}>${c.coords[j]!.key}`)
    for (const a of from) for (const b of to) expect(seen.has(`${a.key}>${b.key}`)).toBe(true)
  })
  it("pads a one-element request to two (Mapbox refuses a single element)", () => {
    const [c] = buildChunks(pts(1).map((p) => ({ ...p, key: "a" })), [{ key: "b", lng: -105.2, lat: 40.2 }])
    expect(elementsOf(c!)).toBeGreaterThanOrEqual(2)
  })
  it("a matrix needing more than five requests is the estimate with no call", async () => {
    const { f } = okStub()
    const many = Array.from({ length: 80 }, (_, i) => at(40 + i / 1000, -105 - i / 1000))
    const got = await make(f).matrix({ from: many, to: many }, { timeoutMs: 200 })
    expect(f).not.toHaveBeenCalled()
    expect(got.estimated).toBe(true)
  })
  it("pruning keeps the start, the customer and the nearest four stops a day, at most 25 places", () => {
    const stops = Array.from({ length: 200 }, (_, i) => ({ locus: at(40 + i / 500, -105 - i / 500), day: `2026-12-${String(15 + (i % 9)).padStart(2, "0")}` }))
    const out = pruneLoci([START_POINT], A, stops)
    expect(out.length).toBeLessThanOrEqual(25)
    expect(out[0]).toEqual(START_POINT)
    expect(pruneLoci([START_POINT], A, stops.slice(0, 3)).length).toBeLessThanOrEqual(5)
  })
})

describe("elements per search", () => {
  const stopsOf = (n: number) => Array.from({ length: n }, (_, i) => at(40 + i / 200, -105.2 + i / 200))
  for (const places of [5, 10, 25]) {
    it(`${places} places ask at most 3 x places elements, and read stop to stop from the estimate`, async () => {
      const { f, calls } = okStub()
      const stops = stopsOf(places - 2)
      const list = [START_POINT, B, ...stops]
      const built = await buildDrive(make(f), list, 1500, { place: B, starts: [START_POINT] })
      const urls = calls.map((c) => new URL(`https://x${c}`))
      const elements = urls.reduce((n, u) => n + u.searchParams.get("sources")!.split(";").length * u.searchParams.get("destinations")!.split(";").length, 0)
      expect(elements).toBeLessThanOrEqual(3 * places + 2)
      expect(elements).toBe(2 * (places - 2) + 1)
      expect(urls.every((u) => u.pathname.split("/").pop()!.split(";").length <= 25)).toBe(true)
      // customer pairs are road times (10 minutes in the stub); stop to stop is the estimate
      expect(built.drive(B, stops[0]!)).toBe(10)
      expect(built.drive(stops[0]!, B)).toBe(10)
      expect(built.drive(START_POINT, B)).toBe(10)
      expect(built.drive(stops[0]!, stops[1]!)).toBeCloseTo(driveMinutes(stops[0]!, stops[1]!))
      expect(built.roadTimes).toBe(true)
      const [row] = await db.select().from(s.providerUsage)
      expect(row!.used).toBe(elements)
    })
  }
  it("two people's start points ask 2N+S elements: each start to the customer, never start to stop", async () => {
    const { f, calls } = okStub()
    const stops = stopsOf(4)
    const other = at(40.17, -105.1)
    const built = await buildDrive(make(f), [START_POINT, other, B, ...stops], 1500, { place: B, starts: [START_POINT, other, START_POINT] })
    const urls = calls.map((c) => new URL(`https://x${c}`))
    const elements = urls.reduce((n, u) => n + u.searchParams.get("sources")!.split(";").length * u.searchParams.get("destinations")!.split(";").length, 0)
    expect(elements).toBe(2 * 4 + 2)
    expect(built.drive(START_POINT, B)).toBe(10)
    expect(built.drive(other, B)).toBe(10)
    expect(built.drive(other, stops[0]!)).toBeCloseTo(driveMinutes(other, stops[0]!))
  })
  it("pruning keeps every distinct start point and still at most 25 places", () => {
    const stops = Array.from({ length: 200 }, (_, i) => ({ locus: at(40 + i / 500, -105 - i / 500), day: `2026-12-${String(15 + (i % 9)).padStart(2, "0")}` }))
    const other = at(40.17, -105.1)
    const out = pruneLoci([START_POINT, other, START_POINT], C, stops)
    expect(out.length).toBeLessThanOrEqual(25)
    expect(out.slice(0, 3)).toEqual([START_POINT, other, C])
  })
  it("roadTimes is false when Mapbox failed, so the office line shows", async () => {
    const built = await buildDrive(make((async () => json({}, 429)) as unknown as typeof fetch), [START_POINT, B, C], 1500, { place: B, starts: [START_POINT] })
    expect(built.roadTimes).toBe(false)
  })
  it("the month's stop refuses at 80,000", async () => {
    await reserve(db, ORG, "mapbox-matrix", STOP, NOW)
    const { f } = okStub()
    const built = await buildDrive(make(f), [START_POINT, B, C], 1500, { place: B, starts: [START_POINT] })
    expect(f).not.toHaveBeenCalled()
    expect(built.roadTimes).toBe(false)
  })
})

describe("the minute bucket", () => {
  it("allows 50 requests, refuses the 51st, and refills over the minute", () => {
    const t0 = 1_000_000
    expect(takeRequests("o", 50, t0)).toBe(true)
    expect(takeRequests("o", 1, t0)).toBe(false)
    expect(takeRequests("o", 1, t0 + 1_300)).toBe(true)
    expect(takeRequests("o", 50, t0 + 120_000)).toBe(true)
  })
  it("a refused bucket is the estimate with no call", async () => {
    const { f } = okStub()
    const t = make(f)
    for (let i = 0; i < 50; i++) takeRequests(ORG, 1, NOW.getTime())
    const got = await ask(t)
    expect(f).not.toHaveBeenCalled()
    expect(got.estimated).toBe(true)
  })
})

describe("the counter", () => {
  it("stops at 80 percent of the free allowance", () => {
    expect(stopAtFor("mapbox-matrix")).toBe(STOP)
    expect(STOP).toBe(80_000)
  })
  it("refuses the call that would pass the limit, counts what it reserved, and raises one row", async () => {
    expect(await reserve(db, ORG, "mapbox-matrix", STOP - 10, NOW)).toBe(true)
    expect(await reserve(db, ORG, "mapbox-matrix", 10, NOW)).toBe(true)
    expect(await reserve(db, ORG, "mapbox-matrix", 1, NOW)).toBe(false)
    expect(await reserve(db, ORG, "mapbox-matrix", 1, NOW)).toBe(false)
    const [row] = await db.select().from(s.providerUsage)
    expect(row!.used).toBe(STOP)
    expect(row!.pausedAt).not.toBeNull()
    const alerts = await db.select().from(s.adminAlert).where(eq(s.adminAlert.kind, "provider-limit"))
    expect(alerts).toHaveLength(1)
    expect(alerts[0]!.key).toBe("mapbox-matrix-2026-12")
    expect(alerts[0]!.message).toBe("Mapbox drive times paused for December: the free allowance is nearly used. Estimated times are in use.")
  })
  it("two parallel reserves cannot both pass the limit", async () => {
    await reserve(db, ORG, "mapbox-matrix", STOP - 1_000, NOW)
    const got = await Promise.all(Array.from({ length: 6 }, () => reserve(db, ORG, "mapbox-matrix", 600, NOW)))
    expect(got.filter(Boolean)).toHaveLength(1)
    const [row] = await db.select().from(s.providerUsage)
    expect(row!.used).toBe(STOP - 400)
  })
  it("a request bigger than the stop is refused outright", async () => {
    expect(await reserve(db, ORG, "mapbox-matrix", STOP + 1, NOW)).toBe(false)
  })
  it("the month turn starts a new count and clears the old row", async () => {
    await reserve(db, ORG, "mapbox-matrix", STOP, NOW)
    await reserve(db, ORG, "mapbox-matrix", 1, NOW)
    const next = new Date("2027-01-02T17:00:00Z")
    expect(monthKey(next)).toBe("2027-01")
    expect(await reserve(db, ORG, "mapbox-matrix", 5, next)).toBe(true)
    expect(await db.select().from(s.providerUsage).where(and(eq(s.providerUsage.month, "2027-01")))).toHaveLength(1)
    expect(await reserve(db, ORG, "mapbox-matrix", STOP, next)).toBe(false)
    const open = (await db.select().from(s.adminAlert).where(eq(s.adminAlert.kind, "provider-limit"))).filter((r) => r.resolvedAt === null)
    expect(open.map((r) => r.key)).toEqual(["mapbox-matrix-2027-01"])
  })
  it("a month in Mountain time, not UTC", () => {
    expect(monthKey(new Date("2027-01-01T03:00:00Z"))).toBe("2026-12")
  })
  it("a refused reserve means the estimate answers and no call is made", async () => {
    await reserve(db, ORG, "mapbox-matrix", STOP, NOW)
    const { f } = okStub()
    const got = await ask(make(f))
    expect(f).not.toHaveBeenCalled()
    expect(got.estimated).toBe(true)
    expect(got.minutes[0]![1]).toBeCloseTo(driveMinutes(A, B))
  })
  it("elements are reserved before the call and stay counted when the call fails", async () => {
    await ask(make((async () => json({}, 429)) as unknown as typeof fetch))
    const [row] = await db.select().from(s.providerUsage)
    expect(row!.used).toBe(6)
  })
})

describe("an offer is never blocked by Mapbox", () => {
  it("loadOffers answers the same days with the stub failing, the counter full, or the token missing", async () => {
    const { loadOffers } = await import("./offers")
    const req = { organizationId: ORG, kind: "repair", town: "Erie" as const, point: { lat: 40.05, lng: -105.05 }, today: "2026-12-14", noticeFrom: null }
    const base = await loadOffers(db, { ...req, driveTimes: estimateDriveTimes })
    vi.stubGlobal("fetch", async () => json({}, 429))
    const failing = await loadOffers(db, req)
    await reserve(db, ORG, "mapbox-matrix", STOP, new Date())
    const full = await loadOffers(db, req)
    vi.unstubAllGlobals()
    vi.stubEnv("MAPBOX_TOKEN", "")
    const off = await loadOffers(db, req)
    for (const got of [failing, full, off]) expect(got.map((o) => o.day)).toEqual(base.map((o) => o.day))
    expect(base.length).toBeGreaterThan(0)
  })
})
