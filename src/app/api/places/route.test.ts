// @vitest-environment node
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { and, eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { PLACES_CALLS_PER_CALLER_PER_MINUTE, resetPublicRate } from "@/api/core/public-rate"
import { apiDb, ORG } from "@/api/test-helpers"
import { GOOGLE_PLACES_STOP_CALLS } from "@/lib/scheduling/server/provider-limits"
import { monthKey } from "@/lib/scheduling/server/provider-usage"

// The month's counter is a row in the in-memory test database; Google is a stubbed fetch.
const held = vi.hoisted(() => ({ db: null as unknown }))
vi.mock("@/db", () => ({ db: () => held.db }))

import { GET } from "./route"

let db: TestDb
beforeAll(async () => {
  db = await apiDb()
  held.db = db
})
afterAll(() => db.close())
beforeEach(async () => {
  resetPublicRate()
  await db.delete(s.providerUsage)
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const used = async () => (await db.select().from(s.providerUsage).where(and(eq(s.providerUsage.organizationId, ORG), eq(s.providerUsage.product, "google-places"), eq(s.providerUsage.month, monthKey(new Date())))))[0]

const call = (query: string, headers: Record<string, string> = {}) => GET(new Request(`https://x.test/api/places?${query}`, { headers }))
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } })

const prediction = (placeId: string, main: string, secondary: string) => ({
  placePrediction: { placeId, text: { text: `${main}, ${secondary}` }, structuredFormat: { mainText: { text: main }, secondaryText: { text: secondary } } },
})

const details = {
  id: "ChIJbriggs",
  formattedAddress: "480 Briggs St, Erie, CO 80516, USA",
  addressComponents: [
    { longText: "480", shortText: "480", types: ["street_number"] },
    { longText: "Briggs Street", shortText: "Briggs St", types: ["route"] },
    { longText: "Erie", shortText: "Erie", types: ["locality", "political"] },
    { longText: "Weld County", shortText: "Weld County", types: ["administrative_area_level_2", "political"] },
    { longText: "Colorado", shortText: "CO", types: ["administrative_area_level_1", "political"] },
    { longText: "United States", shortText: "US", types: ["country", "political"] },
    { longText: "80516", shortText: "80516", types: ["postal_code"] },
  ],
}

describe("GET /api/places", () => {
  it("answers no suggestions and a 404 for details while the key is unset, without calling Google", async () => {
    const fetchFn = vi.fn()
    vi.stubGlobal("fetch", fetchFn)
    const found = await call("q=480+Briggs")
    expect(found.status).toBe(200)
    expect(await found.json()).toEqual([])
    expect((await call("id=ChIJbriggs")).status).toBe(404)
    expect(fetchFn).not.toHaveBeenCalled()
  })

  it("answers no suggestions for a short query without calling Google", async () => {
    vi.stubEnv("GOOGLE_PLACES_KEY", "k")
    const fetchFn = vi.fn()
    vi.stubGlobal("fetch", fetchFn)
    expect(await (await call("q=48")).json()).toEqual([])
    expect(await (await call("q=")).json()).toEqual([])
    expect(await (await call("")).json()).toEqual([])
    expect(fetchFn).not.toHaveBeenCalled()
  })

  it("turns Google's predictions into suggestions, five at most, with the city and state from the secondary text and no zip yet", async () => {
    vi.stubEnv("GOOGLE_PLACES_KEY", "k")
    vi.stubEnv("APP_URL", "https://preview.test/")
    const fetchFn = vi.fn(async (url: string, init: RequestInit) => {
      expect(url).toBe("https://places.googleapis.com/v1/places:autocomplete")
      expect(init.method).toBe("POST")
      expect(init.headers).toMatchObject({ "X-Goog-Api-Key": "k", Referer: "https://preview.test/" })
      const body = JSON.parse(init.body as string)
      expect(body).toEqual({
        input: "480 Briggs",
        includedRegionCodes: ["us"],
        includedPrimaryTypes: ["street_address", "premise", "subpremise"],
        locationBias: { circle: { center: { latitude: 40.05, longitude: -105.05 }, radius: 40000 } },
      })
      return json({
        suggestions: [
          prediction("ChIJa", "480 Briggs St", "Erie, CO, USA"),
          { queryPrediction: { text: { text: "480 briggs" } } },
          prediction("ChIJb", "480 Briggs Ave", "Louisville, KY, USA"),
          prediction("ChIJc", "480 Briggs Ct", "Longmont, CO, USA"),
          prediction("ChIJd", "480 Briggs Dr", "Lafayette, CO, USA"),
          prediction("ChIJe", "480 Briggs Ln", "Firestone, CO, USA"),
          prediction("ChIJf", "480 Briggs Pl", "Broomfield, CO, USA"),
          prediction("ChIJg", "480 Briggs Way", "Erie, CO, USA"),
        ],
      })
    })
    vi.stubGlobal("fetch", fetchFn)
    const response = await call("q=480+Briggs")
    expect(response.headers.get("cache-control")).toBe("no-store")
    const found = await response.json()
    expect(found).toHaveLength(5)
    expect(found[0]).toEqual({ id: "ChIJa", label: "480 Briggs St, Erie, CO, USA", line1: "480 Briggs St", town: "Erie", state: "CO", zip: "" })
    expect(found[1]).toMatchObject({ id: "ChIJb", town: "Louisville", state: "KY" })
    expect(fetchFn).toHaveBeenCalledTimes(1)
  })

  it("answers the whole address for a place id, with the zip", async () => {
    vi.stubEnv("GOOGLE_PLACES_KEY", "k")
    const fetchFn = vi.fn(async (url: string, init: RequestInit) => {
      expect(url).toBe("https://places.googleapis.com/v1/places/ChIJbriggs")
      expect(init.headers).toMatchObject({ "X-Goog-Api-Key": "k", "X-Goog-FieldMask": "id,formattedAddress,addressComponents,location", Referer: "https://www.trailheadirrigation.com/" })
      return json(details)
    })
    vi.stubGlobal("fetch", fetchFn)
    const response = await call("id=ChIJbriggs")
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ id: "ChIJbriggs", label: "480 Briggs Street, Erie, CO 80516", line1: "480 Briggs Street", town: "Erie", state: "CO", zip: "80516" })
  })

  it("answers 404 for an id Google does not know or that is not a place id", async () => {
    vi.stubEnv("GOOGLE_PLACES_KEY", "k")
    const fetchFn = vi.fn(async () => json({ error: { code: 404 } }, 404))
    vi.stubGlobal("fetch", fetchFn)
    expect((await call("id=ChIJnope")).status).toBe(404)
    expect((await call("id=../../etc")).status).toBe(404)
    expect(fetchFn).toHaveBeenCalledTimes(1)
  })

  it("answers nothing and warns once, without the key or the query, when Google answers an error or the call fails", async () => {
    vi.stubEnv("GOOGLE_PLACES_KEY", "secret-key")
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {})
    vi.stubGlobal("fetch", vi.fn(async () => json({ error: "denied" }, 403)))
    expect(await (await call("q=480+Briggs+St")).json()).toEqual([])
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0]?.join(" ")).not.toMatch(/secret-key|Briggs/)
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("fetch failed") }))
    expect(await (await call("q=480+Briggs+St")).json()).toEqual([])
    expect((await call("id=ChIJbriggs")).status).toBe(404)
    expect(warn).toHaveBeenCalledTimes(3)
    expect(warn.mock.calls.flat().join(" ")).not.toMatch(/secret-key|Briggs/)
  })
  it("counts one unit for each call to Google and nothing for a call that never reaches it", async () => {
    const fetchFn = vi.fn(async () => json({ suggestions: [] }))
    vi.stubGlobal("fetch", fetchFn)
    await call("q=480+Briggs")
    expect(await used()).toBeUndefined()
    vi.stubEnv("GOOGLE_PLACES_KEY", "k")
    await call("q=48")
    expect(await used()).toBeUndefined()
    await call("q=480+Briggs")
    await call("id=ChIJbriggs")
    expect(await used()).toMatchObject({ used: 2, stopAt: GOOGLE_PLACES_STOP_CALLS })
    expect(fetchFn).toHaveBeenCalledTimes(2)
  })

  it("past the month's stop it answers as it does with no key, calls Google no more and raises no Home row", async () => {
    vi.stubEnv("GOOGLE_PLACES_KEY", "k")
    vi.stubEnv("GOOGLE_PLACES_STOP_CALLS", "2")
    const fetchFn = vi.fn(async () => json({ suggestions: [prediction("ChIJa", "480 Briggs St", "Erie, CO, USA")] }))
    vi.stubGlobal("fetch", fetchFn)
    expect(await (await call("q=480+Briggs")).json()).toHaveLength(1)
    expect(await (await call("q=480+Briggs+St")).json()).toHaveLength(1)
    const third = await call("q=480+Briggs+Str")
    expect(third.status).toBe(200)
    expect(await third.json()).toEqual([])
    expect((await call("id=ChIJbriggs")).status).toBe(404)
    expect(fetchFn).toHaveBeenCalledTimes(2)
    expect(await used()).toMatchObject({ used: 2, stopAt: 2 })
    expect(await db.select().from(s.adminAlert).where(eq(s.adminAlert.kind, "provider-limit"))).toEqual([])
  })

  it("a counter that cannot be read refuses: no call to Google", async () => {
    vi.stubEnv("GOOGLE_PLACES_KEY", "k")
    const fetchFn = vi.fn()
    vi.stubGlobal("fetch", fetchFn)
    held.db = new Proxy({}, { get() { throw new Error("database down") } })
    try {
      expect(await (await call("q=480+Briggs")).json()).toEqual([])
    } finally {
      held.db = db
    }
    expect(fetchFn).not.toHaveBeenCalled()
  })

  it("brakes one client address at sixty lookups a minute, answering none, and leaves another address alone", async () => {
    vi.stubEnv("GOOGLE_PLACES_KEY", "k")
    const fetchFn = vi.fn(async () => json({ suggestions: [prediction("ChIJa", "480 Briggs St", "Erie, CO, USA")] }))
    vi.stubGlobal("fetch", fetchFn)
    const from = { "x-forwarded-for": "203.0.113.60" }
    for (let i = 0; i < PLACES_CALLS_PER_CALLER_PER_MINUTE; i++) await call("q=480+Briggs", from)
    const refused = await call("q=480+Briggs", from)
    expect(refused.status).toBe(200)
    expect(await refused.json()).toEqual([])
    expect((await call("id=ChIJbriggs", from)).status).toBe(404)
    expect(fetchFn).toHaveBeenCalledTimes(PLACES_CALLS_PER_CALLER_PER_MINUTE)
    expect(await (await call("q=480+Briggs", { "x-forwarded-for": "203.0.113.61" })).json()).toHaveLength(1)
    expect((await used())?.used).toBe(PLACES_CALLS_PER_CALLER_PER_MINUTE + 1)
  })
})
