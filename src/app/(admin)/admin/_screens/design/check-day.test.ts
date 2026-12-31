import { describe, expect, it } from "vitest"
import { checkDay, checkWords } from "./check-day"
import { TOMORROW, checkWorld } from "./town-hint-world"

const read = (messy: boolean) => {
  const w = checkWorld(messy)
  return checkDay(TOMORROW, w.people[0]!, w.visits, w.meta)
}

describe("checkDay", () => {
  it("flags the tight gap and the town come back to, and offers an order that drives less", () => {
    const c = read(true)
    expect(c.tight).toBe(1)
    expect(c.back).toBe(2)
    expect(checkWords([c])).toBe("1 tight gap, doubles back twice")
    expect(c.better!.driving).toBeLessThan(c.driving)
    expect(c.better!.stops.map((s) => s.town)).toEqual(["Erie", "Erie", "Longmont", "Longmont"])
  })
  it("says nothing of a day with neither", () => {
    const c = read(false)
    expect(checkWords([c])).toBeNull()
    expect(c.better).toBeNull()
  })
})
