"use client"

import { useId } from "react"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { CONSENT_PROBLEM, EMAIL_OFFERS_LINE, RENEWAL_CONSENT_LABEL, RENEWAL_TERMS } from "@/lib/consent/given"

const LINK = "font-medium text-primary-dark underline underline-offset-2 hover:text-primary-deep"

function TermsLink({ href, children }: { href: string; children: string }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className={LINK}>
      {children}
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  )
}

/** The id of the line that says the box is still unticked; the flow's button points at it with `aria-describedby`. */
export const CONSENT_PROBLEM_ID = "checkout-consent-problem"
export { CONSENT_PROBLEM }

// The Season Pass section of the terms page (version 2026-11, TERMS_VERSION); the second link is the terms as a whole.
const SEASON_PASS_TERMS_HREF = "/terms#season-pass"

export interface RenewalConsentProps {
  accepted: boolean
  onAccepted: (accepted: boolean) => void
  /** Continue was pressed: an unticked box says so */
  attempted: boolean
}

/**
 * The ONE consent a Season Pass asks for, the same in the checkout (contact step, or the days step of a renewal) and in the booking form when
 * it sells a pass (docs/plans/2026-11-30-consent-research.md): the renewal terms in a bordered block above the box, then one required,
 * unticked box that names the renewal and the card and links the terms, then the line that tips and offers by email come with the purchase.
 * There are no marketing boxes; a one-off booking has no box at all (`TermsLine`).
 */
export function RenewalConsent({ accepted, onAccepted, attempted }: RenewalConsentProps) {
  const id = useId()
  const problem = attempted && !accepted
  return (
    <div data-slot="checkout-consent" className="mt-8 grid gap-4">
      <ul data-slot="renewal-terms" aria-label="How the Season Pass renews" className="grid gap-1 rounded-lg border-2 border-navy bg-background p-4 text-base font-semibold text-navy">
        {RENEWAL_TERMS.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <div>
        <div className="flex items-start gap-3">
          <Checkbox
            id={`${id}-terms`}
            name="termsAccepted"
            checked={accepted}
            onCheckedChange={(checked) => onAccepted(checked === true)}
            aria-invalid={problem || undefined}
            aria-describedby={problem ? CONSENT_PROBLEM_ID : undefined}
            className="mt-1 size-5"
          />
          <Label htmlFor={`${id}-terms`} className="inline text-base font-normal leading-snug text-foreground">
            {`${RENEWAL_CONSENT_LABEL} I accept the `}
            <TermsLink href={SEASON_PASS_TERMS_HREF}>Season Pass terms</TermsLink>
            {" and the "}
            <TermsLink href="/terms">Trailhead terms of service</TermsLink>.
          </Label>
        </div>
        {problem && (
          <p id={CONSENT_PROBLEM_ID} className="mt-2 pl-8 text-sm text-destructive">
            {CONSENT_PROBLEM}
          </p>
        )}
      </div>
      <p data-slot="email-offers" className="text-sm text-muted-foreground">
        {EMAIL_OFFERS_LINE}
      </p>
    </div>
  )
}
