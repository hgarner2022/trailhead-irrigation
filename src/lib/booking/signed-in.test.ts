import { describe, expect, it } from "vitest"
import { andrea } from "@/app/(account)/account/_screens/account-fixtures"
import { stepsFor } from "@/app/(booking)/booking/_screens/booking-form-model"
import { CATALOGUE } from "@/lib/booking/services"
import { signedInFrom, skippedSteps } from "./signed-in"

const repair = CATALOGUE.find((e) => e.key === "repair")!
const quote = CATALOGUE.find((e) => e.kind === "quote")

describe("a signed-in customer in the booking form", () => {
  it("is read from the account's first property and card", () => {
    const s = signedInFrom(andrea)!
    expect(s.place.line1).toBe("412 Briggs Street")
    expect(s.town).toBe("Erie")
    expect(s.property.card).toBe("Visa ending 4242")
    expect(s.property.zones).toBe(8)
  })
  it("is null with no property we serve, so the form asks for the address", () => {
    expect(signedInFrom({ ...andrea, properties: [] })).toBeNull()
  })
  it("books a one-off in service, day and review: no address, contact, card or details", () => {
    expect(stepsFor(repair, false, null, false, skippedSteps(true, repair, false, true))).toEqual(["service", "day", "confirm", "done"])
  })
  it("keeps the card step when no card is on file", () => {
    expect(stepsFor(repair, false, null, false, skippedSteps(true, repair, false, false))).toEqual(["service", "day", "card", "confirm", "done"])
  })
  it("asks nothing extra of the public form", () => {
    expect(skippedSteps(false, repair, false, true)).toEqual([])
    expect(stepsFor(repair)).toEqual(["address", "service", "details", "day", "contact", "card", "confirm", "done"])
  })
  it("sends a request from Review in place of the contact step", () => {
    if (quote) expect(stepsFor(quote, true, null, false, skippedSteps(true, quote, true, true))).toEqual(["quote-service", "details", "confirm", "done"])
  })
})
