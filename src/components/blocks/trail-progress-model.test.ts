import { describe, expect, it } from "vitest"
import { easingOf, msOf, sunRays, sunRise, trailAt, trailHop, trailPath, trailPoints, trailShare } from "./trail-progress-model"

describe("the trail step bar's geometry", () => {
  it("has one waypoint per step, left edge to right edge, climbing to the summit", () => {
    const points = trailPoints(7)
    expect(points).toHaveLength(7)
    expect(points[0].x).toBe(0)
    expect(points[6].x).toBe(100)
    expect(points[6].y).toBeLessThan(points[0].y)
    for (const p of points) {
      expect(p.y).toBeGreaterThan(0)
      expect(p.y).toBeLessThan(100)
    }
  })
  it("puts a whole step on its waypoint and a part step between the two, on the drawn curve", () => {
    const points = trailPoints(7)
    expect(trailAt(points, 1)).toEqual(points[0])
    expect(trailAt(points, 7)).toEqual(points[6])
    expect(trailAt(points, 99)).toEqual(points[6])
    const mid = trailAt(points, 2.5)
    expect(mid.x).toBeCloseTo((points[1].x + points[2].x) / 2)
    expect(mid.y).toBeCloseTo((points[1].y + points[2].y) / 2)
    expect(trailPath(points).match(/C/g)).toHaveLength(6)
  })
  it("counts the share walked from the first step to the last", () => {
    expect(trailShare(7, 1)).toBe(0)
    expect(trailShare(7, 4)).toBe(0.5)
    expect(trailShare(7, 7)).toBe(1)
  })
  it("reads the theme's easing and time", () => {
    const ease = easingOf("cubic-bezier(0.2, 0, 0, 1)")
    expect(ease(0)).toBe(0)
    expect(ease(1)).toBe(1)
    expect(ease(0.5)).toBeGreaterThan(0.5)
    expect(easingOf("nonsense")(0.3)).toBe(0.3)
    expect(msOf("900ms")).toBe(900)
    expect(msOf(" 0.9s")).toBe(900)
    expect(msOf("")).toBe(0)
  })
  it("lands every hop on a waypoint and fans five rays over the sun", () => {
    for (const step of [1, 2, 7]) expect(trailHop(step)).toBeCloseTo(0)
    expect(trailHop(2.5)).toBeCloseTo(1)
    const rays = sunRays(44, 22, 15, 20)
    expect(rays).toHaveLength(5)
    expect(rays[2]).toEqual([44, 7, 44, 2])
    for (const [, y1, , y2] of rays) expect(y2).toBeLessThan(y1)
  })

  it("keeps the sun down until the last two steps", () => {
    for (const step of [1, 2, 3, 4, 5]) expect(sunRise(7, step)).toBe(0)
    expect(sunRise(7, 6)).toBe(0.75)
    expect(sunRise(7, 7)).toBe(1)
    expect(sunRise(6, 4)).toBe(0)
    expect(sunRise(6, 5)).toBe(0.75)
  })
})
