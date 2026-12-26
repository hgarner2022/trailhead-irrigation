import { describe, expect, it } from "vitest"
import { SERVICES, SERVICE_LIST, priceRuleWords, serviceCost, serviceFor } from "./services"
import { MAX_ZONES, MIN_ZONES, SEASON_PASS_VISITS, visitPrice } from "./season-pass"
import { RACHIO_PRICING } from "./rachio-data"

describe("SERVICES", () => {
  it("prices the blowout from the site's pass prices", () => {
    expect(SERVICES.blowout.price).toBe(visitPrice(SEASON_PASS_VISITS[2], 6))
  })

  it("costs every zone count exactly as the site does", () => {
    for (let zones = MIN_ZONES; zones <= MAX_ZONES; zones++) {
      expect(serviceCost(serviceFor("turn-on", zones)!, zones)).toBe(visitPrice(SEASON_PASS_VISITS[0], zones))
      expect(serviceCost(serviceFor("inspection", zones)!, zones)).toBe(visitPrice(SEASON_PASS_VISITS[1], zones))
      expect(serviceCost(SERVICES.blowout, zones)).toBe(visitPrice(SEASON_PASS_VISITS[2], zones))
    }
  })

  it("picks the slot length by band", () => {
    expect(serviceFor("turn-on", 8)!.slotMinutes).toBe(60)
    expect(serviceFor("turn-on", 12)!.slotMinutes).toBe(90)
    expect(serviceFor("turn-on", 13)!.slotMinutes).toBe(120)
    expect(SERVICES.blowout.slotMinutes).toBe(30)
    expect(SERVICES.repair.slotMinutes).toBe(60)
    // the owner, Dec 26 2026: a repair and a water efficiency visit are one hour; the larger repair we quote keeps two
    expect(SERVICES["water-efficiency"]!.slotMinutes).toBe(60)
    expect(SERVICES["repair-large"]!.slotMinutes).toBe(120)
    expect(SERVICES.consult.slotMinutes).toBe(30)
  })

  it("takes the Rachio and repair prices from the site", () => {
    expect(SERVICES["rachio-install-8"].price).toBe(RACHIO_PRICING.controller8Zone)
    expect(SERVICES["rachio-install-16"].price).toBe(RACHIO_PRICING.controller16Zone)
    expect(SERVICES.repair.price).toBe(145)
  })

  it("has ten bookable services, installs and water efficiency are quote-only, the consultation is off online and water efficiency and drip keeps its $145", () => {
    expect(SERVICE_LIST.filter((s) => s.bookable)).toHaveLength(10)
    expect(SERVICES.install.quoteOnly).toBe(true)
    expect(SERVICES.install.bookable).toBe(false)
    expect(serviceCost(SERVICES.install, 8)).toBeUndefined()
    expect(SERVICES.consult.bookable).toBe(false)
    expect(SERVICES["water-efficiency"]!.price).toBe(145)
    expect(SERVICES["water-efficiency"]!.bookable).toBe(false)
    expect(SERVICES["water-efficiency"]!.quoteOnly).toBe(true)
  })

  it("has unique keys", () => {
    expect(new Set(SERVICE_LIST.map((s) => s.key)).size).toBe(SERVICE_LIST.length)
  })
})

describe("priceRuleWords, the one price rule", () => {
  it("reads an hourly rate as the site does: $145 an hour", () => {
    expect(priceRuleWords(SERVICES.repair!)).toBe("$145 an hour")
    expect(priceRuleWords({ price: 1450, priceUnit: "hour" })).toBe("$1,450 an hour")
  })
  it("reads a fixed price with its zones rule, or alone", () => {
    expect(priceRuleWords(SERVICES.blowout)).toBe("$95 up to 6 zones, then $10 a zone")
    expect(priceRuleWords({ price: 145, priceUnit: "fixed" })).toBe("$145")
    expect(priceRuleWords({ price: 145 })).toBe("$145")
  })
  it("an hourly rate never carries a zones rule, and no price has no words", () => {
    expect(priceRuleWords({ price: 145, includedZones: 6, extraZonePrice: 10, priceUnit: "hour" })).toBe("$145 an hour")
    expect(priceRuleWords({ price: undefined, priceUnit: "hour" })).toBeUndefined()
  })
  it("prices the repairs by the hour and every other default service as fixed", () => {
    expect(SERVICE_LIST.filter((s) => s.priceUnit === "hour").map((s) => s.key)).toEqual(["repair", "repair-large"])
  })
})
