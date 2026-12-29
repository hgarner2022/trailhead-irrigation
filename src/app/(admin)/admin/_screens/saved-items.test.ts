import { describe, expect, it } from "vitest"
import type { ServiceItem } from "@/lib/admin/types"
import { SERVICE_LIST } from "@/lib/services"
import { findSaved, savedItemsOf } from "./saved-items"

const services = SERVICE_LIST as readonly ServiceItem[]
const by = (items: ReturnType<typeof savedItemsOf>, name: string) => items.find((i) => i.name === name)

describe("savedItemsOf: the services in Settings as Add a line lists them", () => {
  it("lists a service sold by zone band once, by its line name, in the band and at the price of this yard", () => {
    const base = services.find((s) => s.key === "turn-on-8")!
    expect(savedItemsOf(services).filter((i) => i.name === "Spring turn-on")).toHaveLength(1)
    expect(by(savedItemsOf(services), "Spring turn-on")).toMatchObject({ key: "turn-on-8", price: base.price })
    expect(by(savedItemsOf(services, 10), "Spring turn-on")).toMatchObject({ key: "turn-on-12", price: base.price! + 2 * base.extraZonePrice! })
    expect(by(savedItemsOf(services, 40), "Spring turn-on")!.price).toBe(base.price! + 32 * base.extraZonePrice!)
  })
  it("follows Settings: a new price, a service added there, and one turned off", () => {
    const changed = services.map((s) => (s.key === "repair" ? { ...s, price: 160, taxable: true } : s.key === "lights" ? { ...s, active: false } : s))
    const added: ServiceItem = { key: "drip-check", name: "Drip check", description: null, kind: "other", price: 80, slotMinutes: 60, quoteOnly: false }
    const items = savedItemsOf([...changed, added])
    expect(items.find((i) => i.key === "repair")).toMatchObject({ price: 160, priceWords: "$160 an hour", taxable: true })
    expect(by(items, "Drip check")).toMatchObject({ key: "drip-check", price: 80, taxable: false })
    expect(items.find((i) => i.key === "lights")).toBeUndefined()
  })
  it("never gives two items the same name, and leaves the price out of a service that has none", () => {
    const items = savedItemsOf(services)
    expect(new Set(items.map((i) => i.name)).size).toBe(items.length)
    expect(items.map((i) => i.name)).toEqual(expect.arrayContaining(["Spring turn-on", "Mid-season inspection", "Fall blowout"]))
    expect(items.find((i) => i.key === "install")).not.toHaveProperty("price")
  })
  it("leads with the season's visits and repair, then the rest by name, whatever order Settings gives", () => {
    const names = savedItemsOf([...services].reverse()).map((i) => i.name)
    expect(names.slice(0, 5)).toEqual(["Spring turn-on", "Fall blowout", "Mid-season inspection", "Sprinkler repair visit", "Larger sprinkler repair"])
    expect(names.slice(5)).toEqual([...names.slice(5)].sort((a, b) => a.localeCompare(b)))
  })
  it("finds an item by any words of its name", () => {
    expect(findSaved(savedItemsOf(services), "turn spring").map((i) => i.name)).toEqual(["Spring turn-on"])
    expect(findSaved(savedItemsOf(services), "trench")).toEqual([])
  })
})
