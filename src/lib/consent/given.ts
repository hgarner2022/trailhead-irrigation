import { TERMS_VERSION } from "@/lib/season-pass"

// ONE consent pattern for the booking form and the Season Pass checkout (docs/plans/2026-11-30-consent-research.md, Nov 30 2026).
// A one-off visit has no recurring charge: pressing Continue on the contact step agrees to the terms (`TermsLine`), and no box is shown.
// A Season Pass renews each season and charges the saved card after each visit, so both flows show the renewal terms and ask for ONE
// required, unticked box before the card form opens. In both, tips and offers by email are given by completing the booking or purchase,
// said in the same line, and withdrawn in Details or by the unsubscribe link; marketing texts are never given. Pure, no React, so the
// screens, the server and the tests read the same words and the same record.

export type ConsentSource = "booking" | "checkout"

/** What a customer gave at the end of the contact step, in the same shape from both flows. */
export interface GivenConsent {
  termsVersion: string
  /** ISO time the customer pressed Continue */
  at: string
  source: ConsentSource
  /** tips and offers by email, given by completing the booking or purchase */
  marketingEmail: true
  /** marketing texts are never given on a form */
  marketingText: false
  /** true when the customer ticked the renewal box (a Season Pass); false for a one-off visit, which has no recurring charge */
  autoRenewal: boolean
}

export function givenConsent(source: ConsentSource, at: string, o: { pass: boolean }): GivenConsent {
  return { termsVersion: TERMS_VERSION, at, source, marketingEmail: true, marketingText: false, autoRenewal: o.pass }
}

/** The consent as the API records it (`passes.create`, `passes.consent`, `passes.activate`, `bookings.create`): terms accepted, email offers on, no texts. */
export function consentForApi(): { termsAccepted: true; marketingOptIn: true; marketingChannels: "email"[] } {
  return { termsAccepted: true, marketingOptIn: true, marketingChannels: ["email"] }
}

/** The line that says email offers come with the booking or purchase; the booking form's own words (Nov 25 2026). */
export const EMAIL_OFFERS_LINE = "We'll also email you tips and offers. You can turn that off any time in your account."

/**
 * PROPOSAL (Nov 30 2026): the renewal terms, shown above the box and before the card form, built from words already on screens:
 * "Your pass renews by itself each year, and we email you about it." (the pass page), "$0 today. We charge the card after each visit."
 * (the checkout summary) and the terms' "cancel the Pass at any time" with `ACCOUNT_NAME`. Source: ROSCA 15 U.S.C. 8403 and C.R.S. 6-1-732.
 */
export const RENEWAL_TERMS = [
  "Your pass renews by itself each year, and we email you about it.",
  "$0 today. We charge the card after each visit.",
  "Cancel any time in your Trailhead account.",
] as const

/** PROPOSAL (Nov 30 2026): the first sentence of the one required box; the box then says the old box's own words, "I accept the Season Pass terms and the Trailhead terms of service", with their links. */
export const RENEWAL_CONSENT_LABEL = "I agree that my pass renews each year and my card is charged after each visit until I cancel."

/** The problem under the box while it is unticked; the old box's words. */
export const CONSENT_PROBLEM = "Accept the terms to continue."
