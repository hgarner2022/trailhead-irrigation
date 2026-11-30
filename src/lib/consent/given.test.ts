import { describe, expect, it } from "vitest"
import { canContinue, problemList } from "@/app/(booking)/booking/_screens/booking-form-model"
import { consentForApi, givenConsent } from "./given"

describe("one consent pattern for the booking form and the checkout", () => {
  it("gives both flows the same shape: the terms at Continue, email offers only for a one-off booking, never texts", () => {
    const booking = givenConsent("booking", "2026-11-30T17:00:00Z", { pass: false })
    const checkout = givenConsent("checkout", "2026-11-30T17:00:00Z", { pass: true })
    expect(Object.keys(booking).sort()).toEqual(Object.keys(checkout).sort())
    expect(booking).toEqual({ termsVersion: "2026-11", at: "2026-11-30T17:00:00Z", source: "booking", marketingEmail: true, marketingText: false })
    expect(checkout).toEqual({ termsVersion: "2026-11", at: "2026-11-30T17:00:00Z", source: "checkout", marketingEmail: false, marketingText: false })
    expect(givenConsent("booking", "2026-11-30T17:00:00Z", { pass: true }).marketingEmail).toBe(false)
    expect(consentForApi()).toEqual({ termsAccepted: true, marketingOptIn: false, marketingChannels: [] })
  })

  it("never holds the booking form's contact step for a box, for a Season Pass or a one-off", () => {
    const fields = { firstName: "Andrea", lastName: "Dalton", email: "andrea@example.org", phone: "(970) 555-0188" } as never
    for (const kind of ["pass", "book"]) {
      const answers = { service: { kind }, fields } as never
      expect(canContinue("contact", answers)).toBe(true)
      expect(problemList("contact", answers)).toEqual([])
    }
  })
})
