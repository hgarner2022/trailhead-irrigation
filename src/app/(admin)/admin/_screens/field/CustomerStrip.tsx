"use client"

import { ContactActions } from "@/components/blocks/field"
import { customerPage } from "../design/walkthrough/data"

// A customer's page on a phone starts with who and how to reach them (problem 14 of the Dec 2 2026 review): Call, Text and Directions in the first screen, above the office's page (whose own title and status follow). Text opens the
// customer's one thread. Pure over the walkthrough's customer; a customer with no number leaves Call and Text out.
export function CustomerStrip({ customerId, onText }: { customerId: string; onText?: () => void }) {
  const page = customerPage(customerId)
  if (!page) return null
  const phone = page.contact.phone
  const street = page.address[0]
  return (
    <div data-slot="field-customer-strip" className="pt-3 md:hidden">
      <ContactActions firstName={page.firstName} street={street} directionsHref={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(page.address.join(", "))}`} {...(phone.text ? { callHref: phone.href } : {})} {...(phone.text && onText ? { onText } : {})} />
    </div>
  )
}
