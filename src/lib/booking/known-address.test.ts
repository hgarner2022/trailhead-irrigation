import { describe, expect, it } from "vitest"
import { FIXTURE_KNOWN, accessOf, addressKey, cardToOffer, contactToFill, emailDiffers, fixtureKnown, knownFromAnswers, normalizeStreet, sameEmail } from "./known-address"

// A repeat customer is recognised by the address alone (Hannah, Nov 23 2026): no sign-in, nothing personal shown back.
describe("the address key", () => {
  it("is the normalized street and the ZIP, so spellings of one street are one property", () => {
    expect(normalizeStreet("480 Briggs Street.")).toBe("480 briggs st")
    expect(addressKey({ line1: "480 BRIGGS ST", zip: "80516" })).toBe("480 briggs st|80516")
    expect(addressKey({ line1: "480 briggs street", zip: "80516-1234" })).toBe("480 briggs st|80516")
    expect(addressKey({ line1: "100 N College Ave", zip: "80524" })).toBe("100 n college ave|80524")
  })
  it("matches on a street and ZIP together, never a street alone", () => {
    expect(addressKey({ line1: "480 Briggs St", zip: "" })).toBeNull()
    expect(addressKey({ line1: "480 Briggs St", zip: "8051" })).toBeNull()
    expect(addressKey({ line1: "", zip: "80516" })).toBeNull()
    expect(fixtureKnown({ line1: "480 Briggs Street", zip: "80516" })).toBe(FIXTURE_KNOWN)
    expect(fixtureKnown({ line1: "480 Briggs St", zip: "80501" })).toBeNull()
    expect(fixtureKnown({ line1: "123 Trailhead Way", zip: "80516" })).toBeNull()
    expect(fixtureKnown(null)).toBeNull()
  })
})

describe("what a found address allows", () => {
  it("holds only non-sensitive yard facts to prefill, and nothing personal", () => {
    expect(Object.keys(FIXTURE_KNOWN).sort()).toEqual(["card", "contact", "controller", "email", "key", "mustBeHome", "zones"])
    // never a gate code or an access note
    expect(JSON.stringify(FIXTURE_KNOWN)).not.toMatch(/gate|access note/i)
    expect(FIXTURE_KNOWN.zones).toBe(8)
  })
  it("offers the card on file only to the email on file, in any case", () => {
    expect(cardToOffer(FIXTURE_KNOWN, "andrea.dalton@example.com")).toBe("Visa ending 4242")
    expect(cardToOffer(FIXTURE_KNOWN, " Andrea.Dalton@Example.com ")).toBe("Visa ending 4242")
    expect(cardToOffer(FIXTURE_KNOWN, "andrea@work.example.com")).toBeNull()
    expect(cardToOffer(FIXTURE_KNOWN, "")).toBeNull()
    expect(cardToOffer(null, "andrea.dalton@example.com")).toBeNull()
    expect(cardToOffer({ ...FIXTURE_KNOWN, card: null }, "andrea.dalton@example.com")).toBeNull()
  })
  it("fills the first and last name in, and nothing else, only once the typed email is the one on file, and starts access from whether anyone must be home", () => {
    expect(contactToFill(FIXTURE_KNOWN, "ANDREA.dalton@example.com")).toEqual({ firstName: "Andrea", lastName: "Dalton" })
    expect(Object.keys(contactToFill(FIXTURE_KNOWN, "andrea.dalton@example.com")!).sort()).toEqual(["firstName", "lastName"])
    expect(contactToFill(FIXTURE_KNOWN, "andrea@work.example.com")).toBeNull()
    expect(contactToFill(FIXTURE_KNOWN, "")).toBeNull()
    expect(contactToFill(null, "andrea.dalton@example.com")).toBeNull()
    expect(accessOf(FIXTURE_KNOWN)).toBe("no")
    expect(accessOf({ ...FIXTURE_KNOWN, mustBeHome: false })).toBe("yes")
  })
  it("notes another email on a found address, and nothing for the same email, a new address or an empty box", () => {
    expect(emailDiffers(FIXTURE_KNOWN, "andrea@work.example.com")).toBe(true)
    expect(emailDiffers(FIXTURE_KNOWN, "andrea.dalton@example.com")).toBe(false)
    expect(emailDiffers(FIXTURE_KNOWN, "")).toBe(false)
    expect(emailDiffers(null, "andrea@work.example.com")).toBe(false)
    expect(sameEmail("", "")).toBe(false)
  })
})

// The live form builds its KnownProperty from the server's two answers, and never holds the email on file.
describe("knownFromAnswers", () => {
  const KEY = "480 briggs st|80516"
  it("an address not on file is not known", () => {
    expect(knownFromAnswers(KEY, { onFile: false }, null)).toBeNull()
  })
  it("an address alone: the yard's facts, no name, no email, no card, so nothing fills in and no card is offered for any email", () => {
    const k = knownFromAnswers(KEY, { onFile: true, zones: 8, controller: "Rachio 3", mustBeHome: true }, null)!
    expect(k).toEqual({ key: KEY, zones: 8, controller: "Rachio 3", mustBeHome: true, contact: { firstName: "", lastName: "" }, email: "", card: null })
    for (const email of ["", "andrea.dalton@example.com", "x@example.com"]) {
      expect(contactToFill(k, email)).toBeNull()
      expect(cardToOffer(k, email)).toBeNull()
    }
  })
  it("a matched email fills the name for that email only; the card is still never offered", () => {
    const k = knownFromAnswers(KEY, { onFile: true }, { email: "Andrea@Example.com", answer: { match: true, firstName: "Andrea", lastName: "Dalton", hasCard: true } })!
    expect(k.zones).toBeNull()
    expect(contactToFill(k, "andrea@example.com ")).toEqual({ firstName: "Andrea", lastName: "Dalton" })
    expect(contactToFill(k, "other@example.com")).toBeNull()
    expect(cardToOffer(k, "andrea@example.com")).toBeNull()
  })
  it("a check that did not match gives nothing", () => {
    const k = knownFromAnswers(KEY, { onFile: true, zones: 6 }, { email: "x@example.com", answer: { match: false } })!
    expect(k.email).toBe("")
    expect(contactToFill(k, "x@example.com")).toBeNull()
  })
})
