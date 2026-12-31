import { describe, expect, it } from "vitest"
import { outOfAreaMessage, serviceability, zipCityMismatch, typedPlace } from "@/lib/places"
import { DEFAULT_SERVICE_AREA_DETAILS, firstZipOf, parseZipList, serviceAreaOf, serviceAreaProblem, withTownZips, zipFieldWords, zipListWords, zipsOfTown } from "./service-area"
import { DEFAULT_REVIEW_COUNT, reviewCountOf, reviewCountProblem } from "./reviews"

describe("serviceAreaOf", () => {
  it("reads the seed when nothing is saved: the ten ZIP codes, the six cities and the sentence the screens said before", () => {
    const area = serviceAreaOf()
    expect(Object.keys(area.zips)).toHaveLength(10)
    expect(area.towns).toEqual(["Erie", "Longmont", "Louisville", "Lafayette", "Firestone", "Broomfield"])
    expect(area.sentence).toBe("We work in Erie, Longmont, Louisville, Lafayette, Firestone and Broomfield.")
    expect(zipsOfTown(area, "Longmont")).toEqual(["80501", "80503", "80504"])
    expect(firstZipOf(area, "Broomfield")).toBe("80020")
  })
  it("reads a saved area, and the seed for one that breaks the rule", () => {
    const area = serviceAreaOf({ zips: { "80516": "Erie", "80514": "Erie", "80026": "Lafayette" } })
    expect(area.towns).toEqual(["Erie", "Lafayette"])
    expect(area.sentence).toBe("We work in Erie and Lafayette.")
    expect(serviceAreaOf({ zips: {} })).toEqual(DEFAULT_SERVICE_AREA_DETAILS)
    expect(serviceAreaOf({ zips: { "8051": "Erie" } })).toEqual(DEFAULT_SERVICE_AREA_DETAILS)
    expect(serviceAreaOf({ zips: { "80302": "Boulder" } as never })).toEqual(DEFAULT_SERVICE_AREA_DETAILS)
    expect(serviceAreaProblem({ "8051": "Erie" })).toBe("A ZIP code is five digits.")
  })
  it("decides serviceability from the saved ZIP codes", () => {
    const area = serviceAreaOf({ zips: { "80516": "Erie", "80514": "Erie" } })
    expect(serviceability({ town: "Dacono", state: "CO", zip: "80514" }, area)).toEqual({ ok: true, town: "Erie" })
    expect(serviceability({ town: "Longmont", state: "CO", zip: "80501" }, area)).toEqual({ ok: false, place: "Longmont" })
    expect(serviceability({ town: "Longmont", state: "CO", zip: "" }, area)).toEqual({ ok: false, place: "Longmont" })
    expect(outOfAreaMessage({ ok: false, place: "Longmont" }, area)).toBe("We don't serve Longmont yet. We work in Erie.")
    expect(zipCityMismatch(typedPlace("1 Main St", "Dacono", "80514"), area)).toBe("ZIP 80514 is in Erie.")
  })
})

describe("one city's ZIP codes", () => {
  const area = serviceAreaOf()
  it("parses a typed list, and refuses anything that is not five digits", () => {
    expect(parseZipList("80504, 80501 80501,80503")).toEqual(["80501", "80503", "80504"])
    expect(parseZipList("80501, Longmont")).toBeNull()
  })
  it("replaces one city's ZIP codes, and refuses one another city holds or a list that leaves none", () => {
    expect(zipsOfTown(serviceAreaOf(withTownZips(area, "Erie", "80516, 80514")!), "Erie")).toEqual(["80514", "80516"])
    expect(withTownZips(area, "Erie", "80516, 80501")).toBeNull()
    expect(withTownZips(serviceAreaOf({ zips: { "80516": "Erie" } }), "Erie", "")).toBeNull()
  })
  it("words the log", () => {
    expect(zipFieldWords("Erie")).toBe("Erie zip code")
    expect(zipListWords(["80501", "80503"])).toBe("80501, 80503")
    expect(zipListWords([])).toBe("None")
  })
})

describe("reviewCountOf", () => {
  it("reads the seed, 39, until a whole number is saved", () => {
    expect(DEFAULT_REVIEW_COUNT).toBe(39)
    expect(reviewCountOf()).toBe(39)
    expect(reviewCountOf({ reviewCount: 42 })).toBe(42)
    expect(reviewCountOf({ reviewCount: -1 })).toBe(39)
    expect(reviewCountOf({ reviewCount: "40" })).toBe(39)
    expect(reviewCountProblem(1.5)).toBe("That value is not valid")
  })
})
