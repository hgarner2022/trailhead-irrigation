import { describe, expect, it } from "vitest"
import { canContinue, problemList } from "@/app/(booking)/booking/_screens/booking-form-model"
import { CONSENT_PROBLEM, RENEWAL_CONSENT_LABEL, RENEWAL_TERMS, consentForApi, givenConsent } from "./given"

describe("one consent pattern for the booking form and the checkout", () => {
  it("gives both flows the same shape: terms, email offers given, no texts, the renewal only for a pass", () => {
    const booking = givenConsent("booking", "2026-11-30T17:00:00Z", { pass: false })
    const checkout = givenConsent("checkout", "2026-11-30T17:00:00Z", { pass: true })
    expect(Object.keys(booking).sort()).toEqual(Object.keys(checkout).sort())
    expect(booking).toEqual({ termsVersion: "2026-11", at: "2026-11-30T17:00:00Z", source: "booking", marketingEmail: true, marketingText: false, autoRenewal: false })
    expect(checkout).toMatchObject({ source: "checkout", autoRenewal: true })
    expect(consentForApi()).toEqual({ termsAccepted: true, marketingOptIn: true, marketingChannels: ["email"] })
  })

  it("names the renewal, the card and the cancel before the card is taken, with no dash and no exclamation", () => {
    const words = [...RENEWAL_TERMS, RENEWAL_CONSENT_LABEL].join(" ")
    expect(words).toMatch(/renews/)
    expect(words).toMatch(/after each visit/)
    expect(words).toMatch(/Cancel any time/)
    expect(words).not.toMatch(/[\u2014!]/)
  })

  it("holds the booking form's contact step for a Season Pass until the box is ticked, and never for a one-off", () => {
    const fields = { firstName: "Andrea", lastName: "Dalton", email: "andrea@example.org", phone: "(970) 555-0188", termsAccepted: false } as never
    const pass = { service: { kind: "pass" }, fields } as never
    const oneOff = { service: { kind: "book" }, fields } as never
    expect(canContinue("contact", pass)).toBe(false)
    expect(problemList("contact", pass).map((p) => p.message)).toEqual([CONSENT_PROBLEM])
    expect(canContinue("contact", oneOff)).toBe(true)
    expect(canContinue("contact", { service: { kind: "pass" }, fields: { ...(fields as object), termsAccepted: true } } as never)).toBe(true)
  })
})
