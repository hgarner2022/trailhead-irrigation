import { afterEach, describe, expect, it, vi } from "vitest"
import { askJevDays, askJevTime, JEV_VISITS, withJevDays, withJevTime, type JevDay } from "./jev"
import { suggestionOfOffers, type OfferedDay } from "./schedule-offers"

const offer = (day: string, start: string, best = false): OfferedDay => ({ day, best, start, end: `${String(Number(start.slice(0, 2)) + 1).padStart(2, "0")}:00`, personId: "p1", personName: "Ryan Garner", added: 2 })
const pick = (visitId: string, day: string, start: string): JevDay => ({ visitId, ...offer(day, start) })
const offers = { a: [offer("2027-04-27", "09:00", true), offer("2027-04-28", "09:00")], b: [offer("2027-04-28", "11:00", true), offer("2027-04-27", "09:00")] }

afterEach(() => vi.unstubAllGlobals())

describe("Jev's marks", () => {
  it("moves a visit's recommended day to Jev's", () => {
    const out = withJevDays(offers, [pick("a", "2027-04-28", "09:00")])
    expect(suggestionOfOffers(out.a)!.words).toBe("Recommended: Wed, Apr 28 at 9:00 am · Ryan")
    expect(out.b).toEqual(offers.b)
  })
  it("drops one the engine no longer offers, one for a visit not listed, and one that is another row's recommended time", () => {
    expect(withJevDays(offers, [pick("a", "2027-04-28", "10:00"), pick("z", "2027-04-28", "09:00"), pick("b", "2027-04-27", "09:00")])).toEqual(offers)
  })
  it("adds a time past the short list after the listed ones, once", () => {
    const rows = [{ id: "x", day: "2027-04-27", start: "09:00", end: "10:00", personId: "p1", personName: "Ryan Garner", addedMinutes: 0, score: 3 }]
    const out = withJevTime(rows, { ...offer("2027-04-30", "09:00"), id: "y" })
    expect(out.map((r) => [r.id, r.score])).toEqual([["x", 3], ["y", 4]])
    expect(withJevTime(rows, { ...offer("2027-04-27", "09:00"), id: "x" })).toBe(rows)
    expect(withJevTime(rows, null)).toBe(rows)
  })
  it("a refusal, a broken answer or no network is no pick; at most twenty visits are named", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 404 })))
    expect(await askJevTime({ town: "Erie", serviceKey: "repair" })).toBeNull()
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("offline") }))
    expect(await askJevDays(["a"])).toEqual([])
    const fetched = vi.fn(async (_url: string, _init: RequestInit) => Response.json({ picks: [] }))
    vi.stubGlobal("fetch", fetched)
    await askJevDays(Array.from({ length: 30 }, (_, i) => `v${i}`))
    expect(JSON.parse(String(fetched.mock.calls[0]![1].body)).visitIds).toHaveLength(JEV_VISITS)
  })
})
