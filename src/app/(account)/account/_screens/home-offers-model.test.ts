import { DEFAULT_TIMING } from "@/lib/settings/season-windows"
import { describe, expect, it } from "vitest"
import { bookingCatalogue, CATALOGUE } from "@/lib/booking/services"
import { SERVICE_LIST } from "@/lib/services"
import { firstLine, homeOffers, MAX_OFFERS, passOfferFacts } from "./home-offers-model"
import { blowoutDoneJob as blowoutDone, oneOffJob, passJob, passJobAllDone as passAllDone, repairJob } from "./account-fixtures"
import type { PortalJobType } from "@/api/v1/portal/schemas"

const keys = (today: string, jobs: PortalJobType[], pass?: { status: "active" | "pending" | "cancelled" | "lapsed"; season: number } | null) => {
  const r = homeOffers({ today, catalogue: CATALOGUE, jobs, pass })
  return { offers: r.offers.map((o) => o.key), sellPass: r.sellPass }
}

describe("homeOffers, by season, for a new customer", () => {
  it("offers the spring turn-on then repair in spring, with the pass sell card", () => {
    expect(keys("2027-04-02", [])).toEqual({ offers: ["spring-turn-on", "repair"], sellPass: true })
  })
  it("offers the fall blowout then repair in the fall", () => {
    expect(keys("2027-10-02", [])).toEqual({ offers: ["fall-blowout", "repair"], sellPass: true })
    expect(keys("2027-11-20", []).offers).toEqual(["fall-blowout", "repair"])
  })
  it("offers repair alone off season (winter and summer)", () => {
    expect(keys("2027-01-15", []).offers).toEqual(["repair"])
    expect(keys("2027-07-15", []).offers).toEqual(["repair"])
  })
  it("reads a service's bookable dates from Settings before the months", () => {
    const rows = SERVICE_LIST.map((r) => (r.kind === "blowout" ? { ...r, bookableFrom: "08-15", bookableTo: "11-15" } : r))
    const cat = bookingCatalogue(rows)
    expect(homeOffers({ today: "2027-08-20", catalogue: cat, jobs: [] }).offers.map((o) => o.key)).toEqual(["fall-blowout", "repair"])
    expect(homeOffers({ today: "2027-11-20", catalogue: cat, jobs: [] }).offers.map((o) => o.key)).toEqual(["repair"])
  })
})

describe("homeOffers, by customer", () => {
  it("a returning one-off customer is not offered the blowout they had this fall", () => {
    expect(keys("2027-11-02", [repairJob, blowoutDone])).toEqual({ offers: ["repair"], sellPass: true })
  })
  it("a pass holder with every visit done is offered repair only and no sell card", () => {
    expect(keys("2027-10-20", [passAllDone])).toEqual({ offers: ["repair"], sellPass: false })
    expect(keys("2027-11-20", [passAllDone], { status: "active", season: 2027 })).toEqual({ offers: ["repair"], sellPass: false })
  })
  it("a pass holder with a visit waiting for a day sees that visit, not offers", () => {
    expect(keys("2027-05-02", [{ ...passJob, visits: [passAllDone.visits[0]!, passJob.visits[1]!] }])).toEqual({ offers: [], sellPass: false })
  })
  it("a customer with a visit coming up gets no offers", () => {
    expect(keys("2027-04-14", [oneOffJob])).toEqual({ offers: [], sellPass: false })
  })
  it("someone who canceled this season's pass is not sold one again on Home", () => {
    expect(keys("2027-06-02", [{ ...passAllDone, canceled: true, stage: "cancelled", visits: [] }]).sellPass).toBe(false)
  })
  it("a service turned off in Settings is not offered, and with nothing on offer the list is empty", () => {
    const cat = bookingCatalogue(SERVICE_LIST, { repair: "off", "spring-turn-on": "off" })
    expect(homeOffers({ today: "2027-04-02", catalogue: cat, jobs: [] }).offers).toEqual([])
  })
})

describe("the card's words come from the catalogue", () => {
  it("names the service, its first sentence and its price rule, and links its own page", () => {
    const [turnOn, repair] = homeOffers({ today: "2027-04-02", catalogue: CATALOGUE, jobs: [] }).offers
    expect(turnOn).toMatchObject({ name: "Spring turn-on", line: "Complete system activation and check.", href: "/spring-turn-on", icon: "spring-turn-on" })
    expect(turnOn!.price).toMatch(/^\$\d+ up to \d+ zones, then \$\d+ a zone$/)
    expect(repair).toMatchObject({ name: "Sprinkler repair", line: "A visit to find the fault and fix what can be fixed on the spot.", href: "/sprinkler-repair", price: "$145 an hour" })
  })
  it("never offers more than three", () => {
    expect(homeOffers({ today: "2027-04-02", catalogue: CATALOGUE, jobs: [] }).offers.length).toBeLessThanOrEqual(MAX_OFFERS)
  })
  it("firstLine keeps a sentence with no colon whole", () => {
    expect(firstLine("One. Two.")).toBe("One.")
    expect(firstLine(undefined)).toBe("")
  })
  it("offers a service open all year by the window Settings holds, not by months in code", () => {
    const timing = { ...DEFAULT_TIMING, windows: { ...DEFAULT_TIMING.windows, "turn-on": { opens: "02-20", closes: "03-31" }, blowout: { opens: "08-10", closes: "09-20" } } }
    const at = (today: string) => homeOffers({ today, timing, catalogue: CATALOGUE, jobs: [] }).offers.map((o) => o.key)
    expect(at("2027-01-15")).toEqual(["spring-turn-on", "repair"])
    expect(at("2027-04-14")).toEqual(["repair"])
    expect(at("2027-08-02")).toEqual(["fall-blowout", "repair"])
    expect(at("2027-10-14")).toEqual(["repair"])
  })
})

describe("passOfferFacts", () => {
  const property = { zones: 7 } as never
  it("gives the zones of the one property, the first name and the season a pass bought today is for", () => {
    expect(passOfferFacts({ firstName: "Dana", properties: [property] }, "2027-04-02")).toEqual({ zones: 7, firstName: "Dana", season: 2027 })
    expect(passOfferFacts({ firstName: "Dana", properties: [property] }, "2027-11-20").season).toBe(2028)
  })
  it("gives no zones when the account does not know them, or holds two yards", () => {
    expect(passOfferFacts({ firstName: "Dana", properties: [{ zones: null } as never] }, "2027-04-02").zones).toBeNull()
    expect(passOfferFacts({ firstName: "Dana", properties: [{ zones: 0 } as never] }, "2027-04-02").zones).toBeNull()
    expect(passOfferFacts({ firstName: "Dana", properties: [property, property] }, "2027-04-02").zones).toBeNull()
    expect(passOfferFacts({ firstName: "Dana", properties: [] }, "2027-04-02").zones).toBeNull()
  })
})
