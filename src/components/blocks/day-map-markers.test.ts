import { describe, expect, it } from "vitest"
import { placeLabels, type LabelSpot } from "./day-map-markers"

const spot = (id: string, x: number, y: number, rank = 2, w = 70): LabelSpot => ({ id, x, y, w, h: 22, rank })

describe("placeLabels", () => {
  it("puts a lone label on the right of its pin", () => {
    expect(placeLabels([spot("a", 100, 100)], { w: 375, h: 260 }).get("a")).toBe("right")
  })
  it("moves a label to the left when the right edge would clip it", () => {
    expect(placeLabels([spot("a", 330, 100)], { w: 375, h: 260 }).get("a")).toBe("left")
  })
  it("leaves off the label of a pin whose neighbour is closer than a label is wide, keeping the focused one", () => {
    const out = placeLabels([spot("focus", 100, 100, 0), spot("near", 130, 104, 2), spot("far", 250, 200, 2)], { w: 375, h: 260 })
    expect(out.get("focus")).not.toBe("none")
    expect(out.get("near")).toBe("none")
    expect(out.get("far")).toBe("right")
  })
  it("never lets two shown labels overlap", () => {
    const spots = [spot("a", 100, 100, 1), spot("b", 120, 100), spot("c", 140, 110), spot("d", 60, 100)]
    const out = placeLabels(spots, { w: 375, h: 260 })
    const shown = spots.filter((s) => out.get(s.id) !== "none")
    const box = (s: LabelSpot) => (out.get(s.id) === "right" ? [s.x + 20, s.x + 20 + s.w] : [s.x - 20 - s.w, s.x - 20])
    for (const p of shown) for (const q of shown) if (p.id < q.id && Math.abs(p.y - q.y) < 22) expect(box(p)[1] <= box(q)[0] || box(q)[1] <= box(p)[0]).toBe(true)
  })
})
