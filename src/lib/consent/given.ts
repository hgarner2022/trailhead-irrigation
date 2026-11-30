import { TERMS_VERSION } from "@/lib/season-pass"

// ONE consent pattern for the booking form and the Season Pass checkout (Hannah, Nov 25 2026, kept Nov 30 2026; the record in
// docs/plans/2026-11-30-consent-research.md). There is no checkbox anywhere: pressing Continue (or the final book button) agrees to the
// terms, said in one quiet line above the buttons (`TermsLine`). A one-off booking's line also says tips and offers by email come with the
// booking, so it gives them; a Season Pass (the checkout, its renewal, or the booking form's pass path) agrees to the Season Pass terms,
// which hold the renewal, and gives no marketing at all. Marketing texts are never given on a form. Pure, no React, so the screens,
// the server and the tests read the same words and the same record.

export type ConsentSource = "booking" | "checkout"

/** What a customer gave by pressing Continue, in the same shape from both flows. */
export interface GivenConsent {
  termsVersion: string
  /** ISO time the customer pressed Continue */
  at: string
  source: ConsentSource
  /** tips and offers by email: given by a one-off booking, whose line says so; never by a Season Pass */
  marketingEmail: boolean
  /** marketing texts are never given on a form */
  marketingText: false
}

export function givenConsent(source: ConsentSource, at: string, o: { pass: boolean }): GivenConsent {
  return { termsVersion: TERMS_VERSION, at, source, marketingEmail: !o.pass, marketingText: false }
}

/** A Season Pass's consent as the API records it (`passes.create`, `passes.consent`, `passes.activate`): the terms accepted at Continue, no marketing. */
export function consentForApi(): { termsAccepted: true; marketingOptIn: false; marketingChannels: never[] } {
  return { termsAccepted: true, marketingOptIn: false, marketingChannels: [] }
}

/** The line that says email offers come with a one-off booking; the booking form's own words (Nov 25 2026). */
export const EMAIL_OFFERS_LINE = "We'll also email you tips and offers. You can turn that off any time in your account."
