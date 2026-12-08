// @vitest-environment node
import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import { SERVICE_LIST } from "@/lib/services"
import { serviceJsonLd, localBusinessJsonLd } from "@/lib/seo"
import { catalogueOf, rowOfDef, type ServiceRowLike } from "./rows"
import { DEFAULT_PRICES, REPAIR_HOURLY_RATE, pricesOf } from "./prices"
import { applyManaged, driftOf, llmsLines, pricingMdLines } from "./published"

const read = (path: string) => readFileSync(fileURLToPath(new URL(`../../../public/${path}`, import.meta.url)), "utf8")
const edited = (edit: (r: ServiceRowLike) => ServiceRowLike) => pricesOf(catalogueOf(SERVICE_LIST.map(rowOfDef).map(edit)))

describe("public/pricing.md and public/llms.txt say what the price module says", () => {
  // If this fails, a default price changed in code (or someone edited a price line by hand): run `npm run sync-pricing`.
  it("pricing.md has every managed price line, exactly", () => {
    expect(driftOf(read("pricing.md"), pricingMdLines(DEFAULT_PRICES))).toEqual([])
  })
  it("llms.txt has every managed price line, exactly", () => {
    expect(driftOf(read("llms.txt"), llmsLines(DEFAULT_PRICES))).toEqual([])
  })
  it("a price changed in the rows changes the lines, and the files would then be out of sync", () => {
    const p = edited((r) => (r.kind === "blowout" ? { ...r, price: 105 } : r))
    expect(driftOf(read("pricing.md"), pricingMdLines(p)).length).toBeGreaterThan(0)
    const rewritten = applyManaged(read("llms.txt"), llmsLines(p))
    expect(rewritten).toContain("$105 for up to 6 zones")
    expect(driftOf(rewritten, llmsLines(p))).toEqual([])
  })
  it("no longer contradicts itself on repairs or offers a free consultation", () => {
    const md = read("pricing.md")
    expect(md).not.toMatch(/free consultation/i)
    expect(md).not.toContain("We provide a quote based on the scope")
    expect(md.match(new RegExp(`\\$${REPAIR_HOURLY_RATE} per hour plus parts`, "g"))?.length).toBe(2)
  })
})

describe("the price module", () => {
  it("reads today's published numbers from the default rows", () => {
    expect(DEFAULT_PRICES).toMatchObject({
      turnOn: { price: 145, includedZones: 8, extraZonePrice: 10 },
      inspection: { price: 145, includedZones: 8, extraZonePrice: 10 },
      blowout: { price: 95, includedZones: 6, extraZonePrice: 10 },
      seasonPassFrom: 240,
      inspectionFrom: 145,
      repair: { visit: 145, hourly: 145 },
      rachio: { controller8Zone: 350, controller16Zone: 420 },
      minutes: { turnOn: 60, blowout: 30, repair: 120 },
      turnOnBandZones: 8,
    })
  })
  it("the JSON-LD follows a price saved in Settings", () => {
    const p = edited((r) => (r.kind === "turn-on" ? { ...r, price: 155 } : r.key === "repair" ? { ...r, price: 165 } : r))
    const services = serviceJsonLd(p) as { "@id": string; offers?: { priceSpecification: { price: string; description: string } } }[]
    const turnOn = services.find((s) => s["@id"].endsWith("spring-turn-on"))!
    expect(turnOn.offers?.priceSpecification).toMatchObject({ price: "155", description: "$155 for up to 8 zones, +$10 per additional zone" })
    expect(services.find((s) => s["@id"].endsWith("sprinkler-repair"))!.offers?.priceSpecification.price).toBe("165")
    // the defaults keep the strings the page has always carried
    const blowout = (serviceJsonLd() as typeof services).find((s) => s["@id"].endsWith("sprinkler-winterization"))!
    expect(blowout.offers?.priceSpecification).toMatchObject({ price: "95", description: "$95 for up to 6 zones, +$10 per additional zone" })
    expect(localBusinessJsonLd().priceRange).toBe("$95 - $6,000")
  })
})
