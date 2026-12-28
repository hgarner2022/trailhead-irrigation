"use server"

import { headers } from "next/headers"
import { after } from "next/server"
import { db } from "@/db"
import { ctxForCheckout } from "@/lib/admin/api-ctx"
import { bookingFormEnabled } from "@/lib/flags"
import { GENERIC, addBookingPhoto, knownAddress, knownEmail, beginBookingCard as begin, bookingCardSaved, bookingOffers, holdBookingSlot, holdPassSlots as holdPass, makeBooking, makePassBooking, makeRequest, passOffers } from "@/lib/booking/server/actions"
import type { DayTimeOffer } from "@/lib/booking/day-time"
import { drain } from "@/lib/queue"
import { handlers } from "@/lib/queue/handlers"
import { clientIpFrom } from "@/app/(checkout)/season-pass/checkout/client-ip"
import type { BookRequest, BookResult, PassBookRequest, RequestSend } from "./_screens/booking-form-types"
import type { KnownAddressAnswer, KnownEmailAnswer } from "@/lib/booking/known-address"

// The booking form's server actions. They run as the anonymous `public` principal (scope `checkout`), so they reach only the handlers that principal is allowed
// (src/api/core/call.ts), and each answers a problem for the screen instead of throwing. The logic is in src/lib/booking/server/actions.ts, tested without Next.

// While APP_BOOKING_FORM is off every action refuses first, before it makes a context or reads anything; the handlers refuse the anonymous caller too (src/lib/booking/server/flag.ts).
const closed = () => !bookingFormEnabled()

const ctx = async () => ctxForCheckout(undefined, { clientIp: clientIpFrom(await headers()) })

/** The open days and exact times for one service at this address; null when they could not be read (the form asks again). */
export async function loadOffers(q: { serviceKey: string; zones?: number; town: string; street?: string; from?: string; until?: string }): Promise<DayTimeOffer[] | null> {
  if (closed()) return []
  return bookingOffers(await ctx(), q)
}

/** Holds the tapped time while the customer finishes booking. */
export async function holdSlot(q: { clientKey: string; serviceKey: string; zones?: number; town: string; street?: string; day: string; start: string }): Promise<boolean> {
  if (closed()) return false
  return holdBookingSlot(await ctx(), q)
}

/** The card step's Stripe form, made for this booking. */
export async function beginBookingCard(q: { clientKey: string; email: string; firstName: string; lastName: string }) {
  if (closed()) return { ok: false as const, message: GENERIC }
  return begin(await ctx(), q)
}

/** The card Stripe's form just saved for this booking, "Visa ending 4242", for Review; null when it cannot be read. */
export async function savedBookingCard(q: { clientKey: string; sessionId: string }): Promise<string | null> {
  if (closed()) return null
  return bookingCardSaved(await ctx(), q)
}

/** Book: the answers, then the messages queued by the booking go out after the response. `withPhotos`: the answer carries the upload grant for the photos the browser holds. */
export async function createBooking(request: BookRequest, clientKey: string, sessionId: string | null, withPhotos = false): Promise<BookResult> {
  if (closed()) return { ok: false, message: GENERIC }
  const result = await makeBooking(await ctx(), request, clientKey, sessionId, withPhotos)
  if (result.ok) after(() => drain(db(), handlers))
  return result
}

/** "Send to Ryan": a request (a service we quote, or a Season Pass with no open day), then its Home row and email go out after the response. */
export async function createRequest(request: RequestSend, clientKey: string, withPhotos = false): Promise<BookResult> {
  if (closed()) return { ok: false, message: GENERIC }
  const result = await makeRequest(await ctx(), request, clientKey, withPhotos)
  if (result.ok) after(() => drain(db(), handlers))
  return result
}

type PassKind = "turn-on" | "inspection" | "blowout"

/** The open days and exact times for one visit of a Season Pass bought today. */
export async function loadPassOffers(q: { kind: PassKind; zones: number; town: string; street?: string }): Promise<DayTimeOffer[] | null> {
  if (closed()) return []
  return passOffers(await ctx(), q)
}

/** Holds the times tapped for a Season Pass's visits while the customer finishes. */
export async function holdPassSlots(q: { clientKey: string; zones: number; town: string; street?: string; slots: { kind: PassKind; day: string; start: string }[] }): Promise<boolean> {
  if (closed()) return false
  return holdPass(await ctx(), q)
}

/** Reserve my Season Pass: the sale, then the messages it queued go out after the response. */
export async function createPassBooking(request: PassBookRequest, clientKey: string, sessionId: string | null, withPhotos = false): Promise<BookResult> {
  if (closed()) return { ok: false, message: GENERIC }
  const result = await makePassBooking(await ctx(), request, clientKey, sessionId, withPhotos)
  if (result.ok) after(() => drain(db(), handlers))
  return result
}

/** One photo the booking browser sent to the store under its grant: written on the visit (or request) the booking made. */
export async function confirmBookingPhoto(grant: string, blobKey: string): Promise<{ ok: boolean }> {
  if (closed()) return { ok: false }
  return addBookingPhoto(await ctx(), grant, blobKey)
}

/** A repeat customer, by the address alone: on file or not, and the yard's zone count, controller and whether someone must be home. Never who lives there. */
export async function lookUpAddress(q: { street: string; zip: string; town: string }): Promise<KnownAddressAnswer> {
  if (closed()) return { onFile: false }
  return knownAddress(await ctx(), q)
}

/** The typed email against the one on file for the address: the name and whether a card is on file when it is the same; nothing else, and nothing at all when it is not. */
export async function checkEmail(q: { street: string; zip: string; town: string; email: string }): Promise<KnownEmailAnswer> {
  if (closed()) return { match: false }
  return knownEmail(await ctx(), q)
}
