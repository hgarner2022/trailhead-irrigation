import { describe, expect, it } from "vitest"
import { DEFAULT_SERVICE_AREA_DETAILS as AREA } from "@/lib/settings/service-area"
import { typedPlace } from "@/lib/places"
import { FIXTURE_PLACES } from "@/lib/places/fixture"
import { NO_ADDRESS, addressOfPlace, addressProblems, changeLines, noProblems, streetLine, townLine, withZip, type PropertyAddress } from "./address-fields-model"

const HOME: PropertyAddress = { street: "480 Briggs St", town: "Erie", zip: "80516" }

describe("a property's address in the office", () => {
  it("takes a full address, and one with no ZIP (properties saved before ZIP codes were kept)", () => {
    expect(noProblems(addressProblems(HOME, AREA))).toBe(true)
    expect(noProblems(addressProblems({ ...HOME, zip: "" }, AREA))).toBe(true)
  })
  it("says what is missing under each field", () => {
    expect(addressProblems(NO_ADDRESS, AREA)).toEqual({ street: "Add the street.", town: "Choose the town." })
    expect(addressProblems({ ...HOME, zip: "805" }, AREA)).toEqual({ zip: "A zip code is five digits." })
    expect(addressProblems({ ...HOME, town: "Longmont" }, AREA)).toEqual({ town: "ZIP 80516 is in Erie." })
    expect(addressProblems({ ...HOME, zip: "80302" }, AREA).zip).toMatch(/^We don't serve 80302 yet\./)
  })
  it("refuses a street the customer already has, however it is written, and allows it in another town", () => {
    expect(addressProblems({ ...HOME, street: "480 briggs street" }, AREA, [HOME])).toEqual({ street: "This customer already has 480 Briggs St." })
    expect(noProblems(addressProblems({ street: "480 Briggs St", town: "Longmont", zip: "80501" }, AREA, [HOME]))).toBe(true)
  })
  it("a ZIP we serve names the town; another leaves it", () => {
    expect(withZip(NO_ADDRESS, "80026", AREA).town).toBe("Lafayette")
    expect(withZip(HOME, "8002", AREA).town).toBe("Erie")
  })
  it("a pick outside the towns fills the street and says so", () => {
    const got = addressOfPlace(FIXTURE_PLACES.find((p) => p.town === "Boulder")!, AREA)
    expect(got.address.town).toBe("")
    expect(got.outside).toMatch(/^We don't serve Boulder yet\./)
    expect(addressOfPlace(typedPlace("480 Briggs St", "Erie", "80516"), AREA)).toEqual({ address: HOME, outside: null })
  })
  it("says what a change does to the visits", () => {
    expect(changeLines({ ahead: 1, past: 0 })).toBe("1 visit ahead moves to this address. Nobody is notified.")
    expect(changeLines({ ahead: 2, past: 1 })).toBe("2 visits ahead move to this address. Nobody is notified. The 1 visit already complete will show it too.")
  })
  it("a missing address has no town to show", () => {
    expect([streetLine(NO_ADDRESS), townLine({ ...NO_ADDRESS, town: "Erie" })]).toEqual(["Address needed", ""])
  })
})
