// @vitest-environment node
import { describe, expect, it } from "vitest"
import { SERVICE_LIST } from "@/lib/services"
import { serviceJsonLd, localBusinessJsonLd } from "@/lib/seo"
import { catalogueOf, rowOfDef, type ServiceRowLike } from "./rows"
import { DEFAULT_PRICES, REPAIR_HOURLY_RATE, pricesOf } from "./prices"
import { DEFAULT_COMPANY_DETAILS, companyOf } from "@/lib/settings/company"
import { LLMS_TEMPLATE, PRICING_MD_TEMPLATE } from "@/lib/site/published-text"
import { driftOf, llmsLines, llmsText, pricingMdLines, pricingMdText } from "./published"

const edited = (edit: (r: ServiceRowLike) => ServiceRowLike) => pricesOf(catalogueOf(SERVICE_LIST.map(rowOfDef).map(edit)))

describe("/pricing.md and /llms.txt are written from the price module and the company's details", () => {
  it("every managed line is in the template exactly once, as its prefix", () => {
    for (const [template, lines] of [[PRICING_MD_TEMPLATE, pricingMdLines(DEFAULT_PRICES)], [LLMS_TEMPLATE, llmsLines(DEFAULT_PRICES)]] as const)
      for (const { prefix } of lines) expect(template.split("\n").filter((l) => l.startsWith(prefix)), prefix).toEqual([prefix])
  })
  it("the served text holds every managed line, written whole", () => {
    expect(driftOf(pricingMdText(DEFAULT_PRICES), pricingMdLines(DEFAULT_PRICES))).toEqual([])
    expect(driftOf(llmsText(DEFAULT_PRICES), llmsLines(DEFAULT_PRICES))).toEqual([])
  })
  it("a price changed in the rows changes the served text", () => {
    const p = edited((r) => (r.kind === "blowout" ? { ...r, price: 105 } : r))
    expect(llmsText(p)).toContain("$105 for up to 6 zones")
    expect(pricingMdText(p)).toContain("| Winterization (Sprinkler Blowout) | **$105** (up to 6 zones)")
    expect(pricingMdText(p)).not.toContain("**$95**")
  })
  it("a phone or email saved in Settings changes the served text", () => {
    const c = companyOf({ phone: "+13035550188", email: "office@example.com" })
    for (const text of [pricingMdText(DEFAULT_PRICES, c), llmsText(DEFAULT_PRICES, c)]) {
      expect(text).toContain("(303) 555-0188")
      expect(text).toContain("office@example.com")
      expect(text).not.toContain(DEFAULT_COMPANY_DETAILS.phoneDisplay)
      expect(text).not.toContain(DEFAULT_COMPANY_DETAILS.email)
    }
  })
  it("no longer contradicts itself on repairs or offers a free consultation", () => {
    const md = pricingMdText(DEFAULT_PRICES)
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
