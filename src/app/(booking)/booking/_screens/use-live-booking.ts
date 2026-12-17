"use client"

import { useState } from "react"
import type { ContactChannel } from "@/components/blocks/ContactPreference"
import type { PickedPhoto } from "@/components/blocks/PhotoPicker"
import { givenConsent } from "@/lib/consent/given"
import type { ServiceEntry } from "@/lib/booking/services"
import { PHONE_DISPLAY } from "@/lib/nav"
import type { CheckoutFields } from "@/app/(checkout)/season-pass/checkout/_screens/checkout-state"
import type { BookedPassSummary, BookRequest, BookResult, PassBookRequest } from "./booking-form-types"
import type { CardChoice, Extras } from "./booking-form-model"
import type { TimingPreference } from "@/lib/admin/types"
import type { DayTimePick } from "@/lib/booking/day-time"
import type { PassPlan } from "@/lib/booking/pass-visits"
import { passSummaryOf } from "./booking-pass-model"

// The live form's one extra: Book on the review step hands the answers to the host (`onBook` for one service, `onBookPass` for a Season Pass) and waits for its answer. A refusal stays on the review
// step as a sentence; no day open and a quote have no write here yet (requests come with Stage 2 step 3), so the customer is pointed to Ryan.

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

/** A Season Pass as plain values for the host: what the customer chose for each visit, not the screen's state. */
export function passRequestOf(a: { fields: CheckoutFields; pass: BookedPassSummary; renewal: PassBookRequest["renewal"]; extras: Extras; card: CardChoice }): PassBookRequest {
  const { fields, pass } = a
  return {
    zones: fields.zones,
    inspection: fields.inspection,
    street: fields.place?.line1 ?? fields.address,
    zip: fields.place?.zip ?? "",
    city: fields.place?.town ?? "",
    visits: pass.visits,
    renewal: a.renewal,
    firstName: fields.firstName,
    lastName: fields.lastName,
    email: fields.email,
    phone: fields.phone,
    channel: pass.channel,
    mustBeHome: fields.access === "no",
    controller: a.extras.brand,
    note: fields.accessNote.trim(),
    card: a.card,
  }
}

/**
 * What pressing the review step's button sends: one service with its day and time (`onBook`), or a Season Pass with what each visit holds (`onBookPass`): the day and exact time picked for a visit
 * that is open now, the preference for any other, and next spring's turn-on preference when the pass asked it. Null when there is nothing the host can book, which points the customer to Ryan.
 */
export function liveSend(a: {
  service: ServiceEntry
  fields: CheckoutFields
  pick: DayTimePick | undefined
  plan: PassPlan | null
  picks: Record<string, DayTimePick>
  prefs: Record<string, TimingPreference>
  channel: ContactChannel
  extras: Extras
  card: CardChoice
  termsAt: string | null
  /** the photos picked on Details, handed to the host with the booking (it sends them once the booking is made) */
  photos?: readonly PickedPhoto[]
  onBook: (r: BookRequest, photos?: readonly PickedPhoto[]) => Promise<BookResult>
  onBookPass?: (r: PassBookRequest, photos?: readonly PickedPhoto[]) => Promise<BookResult>
}): (() => Promise<BookResult>) | null {
  const { service, fields, pick, plan, onBookPass, photos = [] } = a
  if (service.kind === "pass") {
    if (!plan || !onBookPass) return null
    const street = fields.place?.line1 ?? fields.address
    const pass = passSummaryOf(plan, a.picks, a.prefs, { zones: fields.zones, street, town: fields.town ?? fields.place?.town ?? "", firstName: fields.firstName, email: fields.email, phone: fields.phone, channel: a.channel, card: "" })
    const request = passRequestOf({ fields, pass, renewal: plan.renewal.map((v) => ({ kind: v.kind, preference: a.prefs[v.kind] ?? "recommended" })), extras: a.extras, card: a.card })
    return () => onBookPass(request, photos)
  }
  if (!pick?.day || !pick.start) return null
  const request = bookRequestOf({ service, fields, pick: { day: pick.day, start: pick.start }, channel: a.channel, extras: a.extras, card: a.card, termsAt: a.termsAt })
  return () => a.onBook(request, photos)
}

export function useLiveBooking(live: boolean) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  /**
   * Book was pressed: `send` is null when there is nothing the host can book (no day open, a quote); `done` runs once the host says it went through, with its answer (the form keeps only
   * as many photos as the host says it kept, so "You added 2 photos." counts only those).
   */
  const press = async (send: (() => Promise<BookResult>) | null, done: (result: Extract<BookResult, { ok: true }>) => void) => {
    if (busy || !live) return
    if (!send) return setError(CALL_RYAN)
    setBusy(true)
    setError(null)
    const result = await send().catch((): BookResult => ({ ok: false, message: `Something went wrong. ${CALL_RYAN}` }))
    setBusy(false)
    if (result.ok) done(result)
    else setError(result.message)
  }
  return { error, press }
}
