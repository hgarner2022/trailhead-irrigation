"use client"

import { useEffect, useRef, useState } from "react"
import { fireSeasonPassPurchase } from "@/lib/analytics"
import type { ContactChannel } from "@/components/blocks/ContactPreference"
import type { PickedPhoto } from "@/components/blocks/PhotoPicker"
import { givenConsent } from "@/lib/consent/given"
import type { ServiceEntry } from "@/lib/booking/services"
import { callAtLine } from "@/lib/settings/company"
import { useCompany } from "@/components/blocks/company-context"
import type { CheckoutFields } from "@/app/(checkout)/season-pass/checkout/_screens/checkout-state"
import type { BookedPassSummary, BookRequest, BookResult, PassBookRequest, RequestSend } from "./booking-form-types"
import type { CardChoice, Extras } from "./booking-form-model"
import type { TimingPreference } from "@/lib/admin/types"
import type { DayTimePick } from "@/lib/booking/day-time"
import type { PassPlan } from "@/lib/booking/pass-visits"
import { passSummaryOf } from "./booking-pass-model"

// The live form's one extra: Book on the review step hands the answers to the host (`onBook` for one service, `onBookPass` for a Season Pass) and waits for its answer. A refusal stays on the review
// step as a sentence. A request is sent the same way: a service we quote ("Send to Ryan" on the contact step) and a Season Pass with no open day go to `onRequest`; one service with no open day
// goes to `onBook` with no day, which the server makes a request. A host with no `onRequest` points the customer to Ryan.

const TYPING = new Set(["text", "email", "tel", "radio"])
/** Enter moves on from a one-line field or a chosen card; never from a button, a box, a textarea or the address list, and never on the last screen. */
export function enterMovesOn(e: { key: string; defaultPrevented: boolean; target: EventTarget | null }, done: boolean): boolean {
  const el = e.target as HTMLInputElement
  return !(e.key !== "Enter" || e.defaultPrevented || el.tagName !== "INPUT" || !TYPING.has(el.type) || el.getAttribute("role") === "combobox" || done)
}

export const CALL_RYAN = callAtLine()

/** The answers as plain values for the host: the booking the customer chose, not the screen's state. */
export function bookRequestOf(a: { service: ServiceEntry; fields: CheckoutFields; pick: { day: string; start: string } | null; channel: ContactChannel; extras: Extras; card: CardChoice; termsAt: string | null; when?: string }): BookRequest {
  const { service, fields, pick } = a
  return {
    serviceKey: service.serviceKeys[0] ?? service.key,
    zones: service.perZone ? fields.zones : undefined,
    street: fields.place?.line1 ?? fields.address,
    zip: fields.place?.zip ?? "",
    city: fields.place?.town ?? "",
    ...(pick ? { day: pick.day, start: pick.start } : {}),
    firstName: fields.firstName,
    lastName: fields.lastName,
    email: fields.email,
    phone: fields.phone,
    channel: a.channel,
    mustBeHome: fields.access === "no",
    controller: a.extras.brand,
    note: pick ? fields.accessNote.trim() : requestWords(fields.accessNote, a.when),
    card: a.card,
    consent: givenConsent("booking", a.termsAt ?? new Date().toISOString(), { pass: false }),
  }
}

/** What the customer wrote, for a request: the Details note, and when no day was open, what they said would suit them under the calendar's own question. */
export function requestWords(note: string, when = ""): string {
  return [note.trim(), when.trim() ? `When would suit you? ${when.trim()}` : ""].filter(Boolean).join("\n\n")
}

/** A request as plain values for the host: a service we quote, or a Season Pass with no open day. */
export function requestSendOf(a: { service: ServiceEntry; fields: CheckoutFields; channel: ContactChannel; when?: string }): RequestSend {
  const { service, fields } = a
  return {
    ...(service.kind !== "pass" ? { serviceKey: service.serviceKeys[0] ?? service.key } : {}),
    serviceName: service.name,
    street: fields.place?.line1 ?? fields.address,
    zip: fields.place?.zip ?? "",
    city: fields.place?.town ?? "",
    firstName: fields.firstName,
    lastName: fields.lastName,
    email: fields.email,
    phone: fields.phone,
    channel: a.channel,
    words: requestWords(fields.accessNote, a.when),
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
  /** a service we quote: a request, sent from the contact step */
  quote?: boolean
  /** no open day at all: a request, with what the customer said would suit them (`when`) */
  callback?: boolean
  when?: string
  onBook: (r: BookRequest, photos?: readonly PickedPhoto[]) => Promise<BookResult>
  onBookPass?: (r: PassBookRequest, photos?: readonly PickedPhoto[]) => Promise<BookResult>
  onRequest?: (r: RequestSend, photos?: readonly PickedPhoto[]) => Promise<BookResult>
}): (() => Promise<BookResult>) | null {
  const { service, fields, pick, plan, onBookPass, onRequest, photos = [] } = a
  // A request: what we quote and a Season Pass with no day go as a request; one service with no day goes as a booking with no day, which the server makes a request (and refuses while a day is open).
  if (a.quote || service.kind === "quote" || (a.callback && service.kind === "pass")) {
    if (!onRequest) return null
    const request = requestSendOf({ service, fields, channel: a.channel, when: a.callback ? a.when : undefined })
    return () => onRequest(request, photos)
  }
  if (a.callback) {
    const request = bookRequestOf({ service, fields, pick: null, channel: a.channel, extras: a.extras, card: a.card, termsAt: a.termsAt, when: a.when })
    return () => a.onBook(request, photos)
  }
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

export function useLiveBooking(live: boolean, done = false) {
  // "Call Ryan at (970) 692-7270." with the company's first name and phone (Settings, Company settings)
  const callRyan = callAtLine(useCompany())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // The card Stripe saved, read back from the booking's own setup session (null when it could not be read); the stories keep the sample Visa (undefined).
  const [savedCard, setSavedCard] = useState<string | null | undefined>(undefined)
  // What the booking answered: the card it kept, who is coming and the calendar links of each visit booked on a day, a Season Pass's number for the measurement.
  const [answer, setAnswer] = useState<Extract<BookResult, { ok: true }> | null>(null)
  // The time picked was taken before Book: the day step says so, as the Season Pass checkout does, until another time is picked.
  const [slotTaken, setSlotTaken] = useState<string | null>(null)
  // One measurement per sale: a Season Pass reserved here is the same `season_pass_purchase` the checkout's done step fires (src/lib/analytics.ts), once, with the pass number and no personal data.
  const measured = useRef(false)
  useEffect(() => {
    if (!done || measured.current || !answer?.purchase) return
    measured.current = true
    fireSeasonPassPurchase(answer.purchase)
  }, [done, answer])
  /**
   * Book was pressed: `send` is null when there is nothing the host can send (a request with no `onRequest`); `done` runs once the host says it went through, with its answer (the form keeps only
   * as many photos as the host says it kept, so "You added 2 photos." counts only those).
   */
  const press = async (send: (() => Promise<BookResult>) | null, done: (result: Extract<BookResult, { ok: true }>) => void, slotTaken?: (message: string) => void) => {
    if (busy || !live) return
    if (!send) return setError(callRyan)
    setBusy(true)
    setError(null)
    const result = await send().catch((): BookResult => ({ ok: false, message: `Something went wrong. ${callRyan}` }))
    setBusy(false)
    if (result.ok) done(result)
    // the time is gone: the host's own step says so (the day step), not this one
    else if (result.problem === "slot-taken" && slotTaken) slotTaken(result.message)
    else setError(result.message)
  }
  return { busy, error, press, savedCard, setSavedCard, answer, setAnswer, slotTaken, setSlotTaken }
}
