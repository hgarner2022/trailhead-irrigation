"use client"

import type { CheckoutState } from "./checkout-state"
import type { RenewalPrefill } from "./checkout-submit"

/** The answers a renewal starts with, read off the last pass: the address, access note, zones, add-on and contact. The customer sees and can change each. */
export function renewalAnswers(r: RenewalPrefill): Partial<CheckoutState> {
  return {
    address: r.place.label,
    place: r.place,
    town: r.place.town as CheckoutState["town"],
    access: r.needsCustomerHome ? "no" : "yes",
    accessNote: r.accessNote,
    zones: r.zones,
    inspection: r.inspection,
    firstName: r.firstName,
    lastName: r.lastName ?? "",
    email: r.email,
    phone: r.phone,
    skipCard: Boolean(r.card),
  }
}

/** Under the days of a renewal: the card on file with a way to change it. The terms are agreed by pressing Reserve, said in the line above it (`TermsLine`). */
export function RenewalExtras({ renewal }: { renewal: RenewalPrefill }) {
  return (
    <div data-slot="renewal-extras">
      {renewal.card && (
        <p data-slot="renewal-card" className="text-base text-foreground">
          {`Card ending ${renewal.card.last4} on file, `}
          <a href="/account/pass" target="_blank" rel="noreferrer" className="font-medium text-primary-dark underline underline-offset-2 hover:text-primary-deep">
            change it
            <span className="sr-only"> (opens your Trailhead account in a new tab)</span>
          </a>
          .
        </p>
      )}
    </div>
  )
}
