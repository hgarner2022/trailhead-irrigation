import "server-only"
import { and, eq } from "drizzle-orm"
import * as s from "@/db/schema"
import { callApi } from "@/api/core/call"
import type { Ctx } from "@/api/core/context"
import { ApiError } from "@/api/core/errors"
import { bookingsCardSaved, bookingsCardSession, bookingsCreate, bookingsCreatePass, bookingsKnownAddress, bookingsKnownEmail, bookingsPassDays } from "@/api/v1/bookings/handlers"
import type { KnownAddressAnswer, KnownEmailAnswer } from "@/lib/booking/known-address"
import { scheduleHold, scheduleSlots } from "@/api/v1/schedule/handlers"
import { bookingsAddPhoto } from "@/api/v1/photos/request-handlers"
import { requestsCreate } from "@/api/v1/requests/handlers"
import { signPhotoGrant } from "@/lib/messaging/tokens"
import { PHOTO_GRANT_MINUTES, PHOTO_WORDS } from "@/lib/photos/rules"
import { photosConfigured } from "@/lib/photos/store"
import type { DayTimeOffer } from "@/lib/booking/day-time"
import { callAtLine, type Company } from "@/lib/settings/company"
import { loadCompany } from "@/lib/settings/server/company"
import { calendarLinks } from "@/emails/calendar"
import { readAppUrl } from "@/lib/env"
import { brandWords, loadVisitFacts } from "@/lib/messaging/data"
import { SLOT_REFUSAL } from "@/lib/scheduling/server/book-time"
import { serviceability } from "@/lib/places"
import { DEFAULT_SERVICE_AREA_DETAILS, firstZipOf, type ServiceArea } from "@/lib/settings/service-area"
import { loadServiceArea } from "@/lib/settings/server/service-area"
import type { BookedVisitFacts, BookRequest, BookResult, PassBookRequest, RequestSend } from "@/app/(booking)/booking/_screens/booking-form-types"

// What the booking page's server actions do, with the caller's context given, so it is tested without Next. Each answers a problem for the screen and never throws: the form shows a sentence, not an error page.

/** "Something went wrong. Call Ryan at (970) 692-7270.", with the company's first name and phone (Settings, Company settings); `GENERIC` is the seed's. */
export const genericLine = (company?: Company) => `Something went wrong. ${callAtLine(company)}`
export const GENERIC = genericLine()

/** The sentence for a refusal: the app's own sentence when the handler gave one the customer can act on, else the generic line with Ryan's number. */
export function problemWords(error: unknown, company?: Company): string {
  if (error instanceof ApiError && ["unprocessable", "rate_limited", "conflict"].includes(error.code) && !error.message.includes("Idempotency-Key")) return error.message
  return genericLine(company)
}

/** A refused booking for the screen: the sentence, and `slot-taken` when the time is gone (the form goes back to the day step with fresh offers, as the Season Pass checkout does). */
export function refusal(error: unknown, company?: Company): Extract<BookResult, { ok: false }> {
  const message = problemWords(error, company)
  return message === SLOT_REFUSAL ? { ok: false, message, problem: "slot-taken" } : { ok: false, message }
}

/**
 * A booked visit as the Booked screen shows it, read the way the messages read it (`loadVisitFacts`): who is coming by the emails' rule (the person who has the visit now, `person`; the screen says "The Trailhead crew" when there is none), and the calendar links the date emails carry (Google's link and the signed .ics, which needs no sign-in). Null on any trouble: the screen then has no
 * calendar row.
 */
async function bookedVisit(ctx: Ctx, visitId: string, kind: string): Promise<BookedVisitFacts | null> {
  try {
    const facts = await loadVisitFacts(ctx.db, visitId, readAppUrl())
    if (!facts) return null
    return { kind, who: facts.person ?? facts.who ?? null, calendar: calendarLinks(facts, await loadCompany(ctx.db, ctx.organizationId)) }
  } catch {
    return null
  }
}

const savedCardWords = (card: { brand: string | null; last4: string } | null | undefined) => (card ? brandWords(card.brand, card.last4) : null)

/** The five digit ZIP of a place, or the first ZIP of its town when a picked address has no ZIP yet (the town is then the ZIP's own). `area` is the saved service area (`loadServiceArea`). */
export function zipOf(place: { zip: string; town: string }, area: ServiceArea = DEFAULT_SERVICE_AREA_DETAILS): string {
  if (/^\d{5}$/.test(place.zip.trim())) return place.zip.trim()
  const town = serviceability({ town: place.town, state: "CO", zip: "" }, area)
  return town.ok ? firstZipOf(area, town.town) : ""
}

/** A failure that says nothing about the days (too many calls in a minute, the database not answering): the form asks again. A refusal of the question itself means there are none. */
const unread = (error: unknown): null | [] => (error instanceof ApiError && ["unprocessable", "invalid", "not_found", "forbidden"].includes(error.code) ? [] : null)

/** The open days for a service at an address, from the one offer rule (`schedule.slots`), one list: each day with every start a person has open, soonest day first. Null when they could not be read, which is never "no day is open". */
export async function bookingOffers(ctx: Ctx, q: { serviceKey: string; zones?: number; town: string; street?: string; from?: string; until?: string }): Promise<DayTimeOffer[] | null> {
  const first = q.from ?? undefined
  const days = first && q.until ? Math.min(60, Math.max(1, Math.round((Date.parse(q.until) - Date.parse(first)) / 86_400_000) + 1)) : 28
  try {
    const out = await callApi(ctx, scheduleSlots, { service: await bandKey(ctx, q.serviceKey, q.zones), zones: q.zones, town: q.town as never, street: q.street, ...(first ? { from: first } : {}), days })
    // each start once (two people free at one start is one choice); the one the engine marked `recommended` carries the mark, so the form can say "Recommended" under it
    const byDay = new Map<string, Map<string, boolean>>()
    for (const d of out.data) {
      const day = byDay.get(d.day) ?? new Map<string, boolean>()
      for (const x of d.slots) day.set(x.start, Boolean(day.get(x.start) || x.recommended))
      byDay.set(d.day, day)
    }
    return [...byDay.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([day, starts]) => ({
      day,
      ...([...starts.values()].some(Boolean) ? { best: true } : {}),
      times: [...starts.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([start, recommended]) => (recommended ? { start, best: true } : { start })),
    }))
  } catch (error) {
    return unread(error)
  }
}

/** The zone band's own key for a service sold by zone (`turn-on-8` for a turn-on of 8 zones), the one `schedule.slots` takes. */
async function bandKey(ctx: Ctx, key: string, zones: number | undefined): Promise<string> {
  const { resolveBookableService } = await import("@/api/v1/bookings/create")
  return (await resolveBookableService(ctx, key, zones)).key
}

/** Holds the time the customer tapped for the minutes it takes to finish booking; a refusal is told nothing (the booking itself refuses a time that is gone). */
export async function holdBookingSlot(ctx: Ctx, q: { clientKey: string; serviceKey: string; zones?: number; town: string; street?: string; day: string; start: string }): Promise<boolean> {
  try {
    const [row] = await ctx.db.select({ kind: s.service.kind, key: s.service.key }).from(s.service).where(and(eq(s.service.organizationId, ctx.organizationId), eq(s.service.key, await bandKey(ctx, q.serviceKey, q.zones))))
    if (!row) return false
    await callApi(ctx, scheduleHold, { bookingKey: q.clientKey, street: q.street, slots: [{ kind: row.kind, service: row.key, town: q.town as never, zones: q.zones, day: q.day, start: q.start }] })
    return true
  } catch {
    return false
  }
}

/** Stripe's card form for the card step, made for this booking's key. */
export async function beginBookingCard(ctx: Ctx, q: { clientKey: string; email: string; firstName: string; lastName: string }): Promise<{ ok: true; sessionId: string; clientSecret: string } | { ok: false; message: string }> {
  try {
    const out = await callApi(ctx, bookingsCardSession, { clientKey: q.clientKey, contact: { email: q.email, firstName: q.firstName, lastName: q.lastName } })
    return { ok: true, ...out }
  } catch (error) {
    return { ok: false, message: problemWords(error, await loadCompany(ctx.db, ctx.organizationId)) }
  }
}

/** The card Stripe's form just saved on this booking's setup session, "Visa ending 4242", for Review; null when it cannot be read (the session is not finished, or any trouble). */
export async function bookingCardSaved(ctx: Ctx, q: { clientKey: string; sessionId: string }): Promise<string | null> {
  try {
    return savedCardWords(await callApi(ctx, bookingsCardSaved, { clientKey: q.clientKey, setupSessionId: q.sessionId }))
  } catch {
    return null
  }
}

/** The booking form's request, made as the `bookings.create` call. */
export const bookingInputOf = (r: BookRequest, clientKey: string, sessionId: string | null, area?: ServiceArea) => ({
  clientKey,
  service: r.serviceKey,
  ...(r.zones !== undefined ? { zones: r.zones } : {}),
  property: { address: r.street, zip: zipOf({ zip: r.zip, town: r.city }, area), city: r.city },
  // no day was open: both left out, and the booking lands as a request
  ...(r.day && r.start ? { day: r.day, start: r.start } : {}),
  contact: { firstName: r.firstName, lastName: r.lastName, email: r.email, phone: r.phone },
  reach: r.channel,
  mustBeHome: r.mustBeHome,
  ...(r.controller ? { controller: r.controller } : {}),
  ...(r.note ? { note: r.note } : {}),
  card: r.card === "saved" && sessionId ? { choice: "saved" as const, setupSessionId: sessionId } : { choice: "none" as const },
  consent: { termsAccepted: true as const, termsVersion: r.consent.termsVersion, marketingEmail: r.consent.marketingEmail },
})

/** Book one service. `withPhotos`: the browser holds photos to send, so the answer carries the upload grant for the visit the booking made (or the request it became). */
export async function makeBooking(ctx: Ctx, r: BookRequest, clientKey: string, sessionId: string | null, withPhotos = false): Promise<BookResult> {
  try {
    const out = await callApi(ctx, bookingsCreate, bookingInputOf(r, clientKey, sessionId, await loadServiceArea(ctx.db, ctx.organizationId)))
    const booked = out.status === "booked" ? await bookedVisit(ctx, out.visitId, out.service.key) : null
    const facts = out.status === "booked" ? { card: savedCardWords(out.card), ...(booked ? { visits: [booked] } : {}) } : {}
    if (!withPhotos) return { ok: true, ...facts }
    const grant = out.status === "booked" ? await visitGrant(ctx, out.visitId, r.email) : grantFor(ctx, { kind: "request", id: out.requestId })
    return grant ? { ok: true, photoGrant: grant, ...facts } : { ok: true, ...facts }
  } catch (error) {
    return refusal(error, await loadCompany(ctx.db, ctx.organizationId))
  }
}

/** The upload grant for a record the booking just made (`signPhotoGrant`), or none while photos are not set up. */
const grantFor = (ctx: Ctx, target: { kind: "visit" | "request"; id: string }): string | undefined => (photosConfigured() ? signPhotoGrant(target, ctx.now, PHOTO_GRANT_MINUTES) : undefined)

/**
 * The grant for a booked visit, only when the person booking is the visit's customer by the email they typed. A booking at an address already on file with a different email books as that
 * property's customer (booker.ts); their photos would then appear on someone else's visit as that customer's own, so no grant is given and the photos stay in the browser.
 */
async function visitGrant(ctx: Ctx, visitId: string, email: string): Promise<string | undefined> {
  const [row] = await ctx.db.select({ email: s.customer.email }).from(s.visit).innerJoin(s.customer, eq(s.customer.id, s.visit.customerId)).where(and(eq(s.visit.id, visitId), eq(s.visit.organizationId, ctx.organizationId)))
  if (!row?.email || row.email.trim().toLowerCase() !== email.trim().toLowerCase()) return undefined
  return grantFor(ctx, { kind: "visit", id: visitId })
}

/** The form's request, made as the `requests.create` call: source "booking-quote", idempotent on the booking's key (one request for a double press). */
export const requestInputOf = (r: RequestSend, clientKey: string, area?: ServiceArea) => {
  const zip = zipOf({ zip: r.zip, town: r.city }, area)
  const town = serviceability({ town: r.city, state: "CO", zip }, area)
  return {
    clientKey,
    source: "booking-quote" as const,
    firstName: r.firstName,
    lastName: r.lastName,
    email: r.email,
    phone: r.phone,
    contact: r.channel,
    street: r.street,
    ...(town.ok ? { town: town.town } : r.city ? { town: r.city } : {}),
    ...(zip ? { zip } : {}),
    ...(r.serviceKey ? { serviceKey: r.serviceKey } : { serviceName: r.serviceName }),
    ...(r.words.trim() ? { words: r.words.trim().slice(0, 2000) } : {}),
  }
}

/**
 * Send a request: a service we quote, or a Season Pass with no open day. One `request` row and nothing else (no customer, job or visit); the office gets its Home row and email. `withPhotos`:
 * the answer carries the upload grant for the request, so the photos land as request photos.
 */
export async function makeRequest(ctx: Ctx, r: RequestSend, clientKey: string, withPhotos = false): Promise<BookResult> {
  try {
    const out = await callApi(ctx, requestsCreate, requestInputOf(r, clientKey, await loadServiceArea(ctx.db, ctx.organizationId)))
    const grant = withPhotos ? grantFor(ctx, { kind: "request", id: out.id }) : undefined
    return grant ? { ok: true, photoGrant: grant } : { ok: true }
  } catch (error) {
    return { ok: false, message: problemWords(error, await loadCompany(ctx.db, ctx.organizationId)) }
  }
}

type PassKind = "turn-on" | "inspection" | "blowout"

/** The open days and exact times for one visit of a Season Pass bought today (`bookings.passDays`), in the calendar's shape; none for a visit that takes a preference, null when they could not be read. */
export async function passOffers(ctx: Ctx, q: { kind: PassKind; zones: number; town: string; street?: string }): Promise<DayTimeOffer[] | null> {
  try {
    const out = await callApi(ctx, bookingsPassDays, { kind: q.kind, zones: q.zones, town: q.town as never, street: q.street })
    return out.data.map((d) => ({ day: d.day, ...(d.slots.some((x) => x.recommended) ? { best: true } : {}), times: d.slots.map((x) => (x.recommended ? { start: x.start, best: true } : { start: x.start })) }))
  } catch (error) {
    return unread(error)
  }
}

/** Holds every time the customer tapped for a pass's visits, in one call (every slot or none); a refusal is told nothing (the sale itself refuses a time that is gone). */
export async function holdPassSlots(ctx: Ctx, q: { clientKey: string; zones: number; town: string; street?: string; slots: { kind: PassKind; day: string; start: string }[] }): Promise<boolean> {
  if (q.slots.length === 0) return false
  try {
    const { season } = await callApi(ctx, bookingsPassDays, { kind: q.slots[0]!.kind, zones: q.zones, town: q.town as never })
    await callApi(ctx, scheduleHold, { bookingKey: q.clientKey, street: q.street, slots: q.slots.map((x) => ({ kind: x.kind, town: q.town as never, zones: q.zones, season, day: x.day, start: x.start })) })
    return true
  } catch {
    return false
  }
}

/** The form's Season Pass, made as the `bookings.createPass` call: the day and time of each visit that has one, the preference of each that does not (and next spring's turn-on, when asked). */
export const passInputOf = (r: PassBookRequest, clientKey: string, sessionId: string | null, area?: ServiceArea) => ({
  clientKey,
  zones: r.zones,
  inspection: r.inspection,
  property: { address: r.street, zip: zipOf({ zip: r.zip, town: r.city }, area), city: r.city },
  contact: { firstName: r.firstName, lastName: r.lastName, email: r.email, phone: r.phone },
  reach: r.channel,
  mustBeHome: r.mustBeHome,
  ...(r.controller ? { controller: r.controller } : {}),
  ...(r.note ? { note: r.note } : {}),
  days: r.visits.flatMap((v) => (v.day && v.start ? [{ kind: v.kind, day: v.day, start: v.start }] : [])),
  preferences: Object.fromEntries([...r.visits.flatMap((v) => (v.preference ? [[v.kind, v.preference] as const] : [])), ...r.renewal.map((v) => [v.kind, v.preference] as const)]),
  card: r.card === "saved" && sessionId ? { choice: "saved" as const, setupSessionId: sessionId } : { choice: "none" as const },
  consent: { termsAccepted: true as const },
})

/** Reserve a Season Pass. `withPhotos`: the photos go on the pass's first visit, by the same grant and the same rule as a single booking. */
export async function makePassBooking(ctx: Ctx, r: PassBookRequest, clientKey: string, sessionId: string | null, withPhotos = false): Promise<BookResult> {
  try {
    const out = await callApi(ctx, bookingsCreatePass, passInputOf(r, clientKey, sessionId, await loadServiceArea(ctx.db, ctx.organizationId)))
    const visits = (await Promise.all(out.visits.filter((v) => v.day && v.start).map((v) => bookedVisit(ctx, v.visitId, v.kind)))).filter((v): v is BookedVisitFacts => v !== null)
    const facts = { card: savedCardWords(out.card), visits, purchase: { number: out.number, zones: out.zones, passTotal: out.price, inspection: r.inspection } }
    const first = out.visits[0]?.visitId
    const grant = withPhotos && first ? await visitGrant(ctx, first, r.email) : undefined
    return grant ? { ok: true, photoGrant: grant, ...facts } : { ok: true, ...facts }
  } catch (error) {
    return refusal(error, await loadCompany(ctx.db, ctx.organizationId))
  }
}

/** Records one photo the booking browser sent through its grant (`bookings.addPhoto`); true when it is kept. */
export async function addBookingPhoto(ctx: Ctx, grant: string, blobKey: string): Promise<{ ok: true } | { ok: false; message: string }> {
  try {
    await callApi(ctx, bookingsAddPhoto, { grant, blobKey })
    return { ok: true }
  } catch (error) {
    return { ok: false, message: error instanceof ApiError && Object.values(PHOTO_WORDS).includes(error.message as never) ? error.message : PHOTO_WORDS.uploadFailed }
  }
}

/** The address step's repeat-customer answer (`bookings.knownAddress`): on file or not, and the yard's non-sensitive facts; on any trouble (a cap, the flag, an error) "not on file", so the form simply treats the address as new. */
export async function knownAddress(ctx: Ctx, q: { street: string; zip: string; town: string }): Promise<KnownAddressAnswer> {
  const zip = zipOf({ zip: q.zip, town: q.town }, await loadServiceArea(ctx.db, ctx.organizationId))
  if (!zip || q.street.trim() === "") return { onFile: false }
  try {
    return await callApi(ctx, bookingsKnownAddress, { property: { address: q.street, zip } })
  } catch {
    return { onFile: false }
  }
}

/** The contact step's check (`bookings.knownEmail`): the name and whether a card is on file, only when the typed email is the one on file for the address; else, and on any trouble, no match. */
export async function knownEmail(ctx: Ctx, q: { street: string; zip: string; town: string; email: string }): Promise<KnownEmailAnswer> {
  const zip = zipOf({ zip: q.zip, town: q.town }, await loadServiceArea(ctx.db, ctx.organizationId))
  if (!zip || q.street.trim() === "" || q.email.trim() === "") return { match: false }
  try {
    return await callApi(ctx, bookingsKnownEmail, { property: { address: q.street, zip }, email: q.email })
  } catch {
    return { match: false }
  }
}
