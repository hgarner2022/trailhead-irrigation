"use client"

import { useState } from "react"
import type { ContactChannel } from "@/components/blocks/ContactPreference"
import { givenConsent } from "@/lib/consent/given"
import type { ServiceEntry } from "@/lib/booking/services"
import { PHONE_DISPLAY } from "@/lib/nav"
import type { CheckoutFields } from "@/app/(checkout)/season-pass/checkout/_screens/checkout-state"
import type { BookRequest, BookResult } from "./booking-form-types"
import type { CardChoice, Extras } from "./booking-form-model"

// The live form's one extra: Book on the review step hands the answers to the host (`onBook`) and waits for its answer. A refusal stays on the review step as a sentence; no day open, a quote and a
// Season Pass have no write here yet (requests come with Stage 2 step 3, and the pass is bought at its own checkout), so the customer is pointed to Ryan.

export const CALL_RYAN = `Call Ryan at ${PHONE_DISPLAY}.`

/** The answers as plain values for the host: the booking the customer chose, not the screen's state. */
export function bookRequestOf(a: { service: ServiceEntry; fields: CheckoutFields; pick: { day: string; start: string }; channel: ContactChannel; extras: Extras; card: CardChoice; termsAt: string | null }): BookRequest {
  const { service, fields, pick } = a
  return {
    serviceKey: service.serviceKeys[0] ?? service.key,
    zones: service.perZone ? fields.zones : undefined,
    street: fields.place?.line1 ?? fields.address,
    zip: fields.place?.zip ?? "",
    city: fields.place?.town ?? "",
    day: pick.day,
    start: pick.start,
    firstName: fields.firstName,
    lastName: fields.lastName,
    email: fields.email,
    phone: fields.phone,
    channel: a.channel,
    mustBeHome: fields.access === "no",
    controller: a.extras.brand,
    note: fields.accessNote.trim(),
    card: a.card,
    consent: givenConsent("booking", a.termsAt ?? new Date().toISOString(), { pass: false }),
  }
}

export function useLiveBooking(onBook: ((r: BookRequest) => Promise<BookResult>) | undefined) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  /** Book was pressed: `request` is null when there is nothing the host can book (no day, a quote, a pass); `done` runs once the host says it went through. */
  const press = async (request: BookRequest | null, done: () => void) => {
    if (busy || !onBook) return
    if (!request) return setError(CALL_RYAN)
    setBusy(true)
    setError(null)
    const result = await onBook(request).catch((): BookResult => ({ ok: false, message: `Something went wrong. ${CALL_RYAN}` }))
    setBusy(false)
    if (result.ok) done()
    else setError(result.message)
  }
  return { error, press }
}
