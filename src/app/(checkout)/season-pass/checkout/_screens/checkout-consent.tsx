import { textLinkClass } from "@/components/blocks/TextLink"
import { EMAIL_OFFERS_LINE } from "@/lib/consent/given"

const LINK = textLinkClass({ touch: "inline", weight: "medium", className: "-my-3 inline-block py-3" })

function TermsLink({ href, children }: { href: string; children: string }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className={LINK}>
      {children}
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  )
}

export interface TermsLineProps {
  /** a one-off booking (its terms, and the email offers that come with it) or a Season Pass (its terms; no marketing) */
  terms?: "booking" | "season-pass"
}

/**
 * The one line above the Back and Continue bar where the customer agrees to the terms: agreement is pressing Continue (or the final book
 * button). Never a box, never an error (Hannah, Nov 25 2026, kept Nov 30 2026). The booking form's contact step and the Season Pass checkout
 * (its contact step) both show it; `givenConsent` records what it says.
 */
export function TermsLine({ terms = "booking" }: TermsLineProps) {
  const pass = terms === "season-pass"
  return (
    <p data-slot="booking-terms" className="basis-full type-meta text-muted-foreground">
      {"By continuing, you agree to the "}
      {pass ? <TermsLink href="/terms#season-pass">Season Pass terms</TermsLink> : <TermsLink href="/terms#booking">booking terms</TermsLink>}
      {" and the "}
      <TermsLink href="/terms">Trailhead terms of service</TermsLink>
      {pass ? "." : `. ${EMAIL_OFFERS_LINE}`}
    </p>
  )
}
