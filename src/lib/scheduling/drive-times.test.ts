import { describe, expect, it } from "vitest"
import { buildDrive, estimateDriveTimes, locusKey, type DriveTimes } from "./drive-times"
import { driveMinutes, type OfferLocus } from "./offer"

const briggs: OfferLocus = { town: "Erie", point: { lat: 40.0503, lng: -105.0498 } }
const longmont: OfferLocus = { town: "Longmont" }
const erie: OfferLocus = { town: "Erie" }

describe("DriveTimes, the one implementation: the straight-line estimate", () => {
  it("answers the same minutes as driveMinutes and marks every result estimated", async () => {
    const got = await estimateDriveTimes.matrix({ from: [briggs, erie], to: [longmont, briggs] }, { timeoutMs: 1500 })
    expect(got.estimated).toBe(true)
    expect(got.source).toBe("estimate")
    expect(got.minutes[0]![0]).toBe(driveMinutes(briggs, longmont))
    expect(got.minutes[1]![1]).toBe(driveMinutes(erie, briggs))
  })
})

describe("buildDrive: the lookup the offer rule reads", () => {
  it("is the estimate, marked estimated, with no network", async () => {
    const built = await buildDrive(estimateDriveTimes, [briggs, longmont, erie])
    expect(built.estimated).toBe(true)
    expect(built.drive(briggs, longmont)).toBe(driveMinutes(briggs, longmont))
  })
  it("reads a second implementation's minutes, and keeps its own estimated flag", async () => {
    const road: DriveTimes = { matrix: async (req) => ({ minutes: req.from.map(() => req.to.map(() => 11)), source: "mapbox", estimated: false }) }
    const built = await buildDrive(road, [briggs, longmont])
    expect(built).toMatchObject({ estimated: false, source: "mapbox" })
    expect(built.drive(briggs, longmont)).toBe(11)
  })
  it("a provider that throws is answered by the estimate, and says so; a place it was not asked about is the estimate too", async () => {
    const broken: DriveTimes = { matrix: async () => { throw new Error("timeout") } }
    const built = await buildDrive(broken, [briggs, longmont])
    expect(built.estimated).toBe(true)
    expect(built.drive(briggs, longmont)).toBe(driveMinutes(briggs, longmont))
    expect(built.drive(erie, { town: "Firestone" })).toBe(driveMinutes(erie, { town: "Firestone" }))
  })
  it("two places at the same point are one place", () => {
    expect(locusKey(briggs)).toBe(locusKey({ town: "Erie", point: { lat: 40.0503, lng: -105.0498 } }))
    expect(locusKey(longmont)).not.toBe(locusKey(erie))
  })
})
