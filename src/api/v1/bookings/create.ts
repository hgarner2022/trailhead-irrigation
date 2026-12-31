import "server-only"
import { noticeFrom } from "@/api/v1/schedule/offers"
import { and, eq, inArray } from "drizzle-orm"
import * as s from "@/db/schema"
import type { Ctx } from "../../core/context"
import { ApiError } from "../../core/errors"
import { defineHandler } from "../../core/handler"
import { hashRequest, withIdempotency } from "../../core/idempotency"
import { assertBookingOpen } from "@/lib/booking/server/flag"
import { alertBooked } from "@/lib/booking/server/alert"
import { addressKey } from "@/lib/booking/known-address"
import { cardColumns, customerHasCard } from "@/lib/customer/card"
import { bringBackForNewWork } from "@/lib/customers/bring-back"
import { cleanEmail, cleanText } from "@/lib/format/contact"
import { readAppUrl } from "@/lib/env"
import { reportError } from "@/lib/sentry/report"
import { visitName } from "@/lib/events/names"
import { recordEvent, recordEventSafe, whoOf } from "@/lib/events/record"
import { lineNameOf } from "@/lib/jobs/lines"
import { insertLines } from "@/lib/jobs/write-lines"
import { baseData, loadVisitFacts } from "@/lib/messaging/data"
import { queueBookerConfirmation } from "@/lib/messaging/booker"
import { dayBeforeIfRunPassed } from "@/lib/messaging/day-before"
import { messageChannel, queueMessage } from "@/lib/messaging/queue"
import { outOfAreaMessage, serviceability } from "@/lib/places"
import { loadServiceArea } from "@/lib/settings/server/service-area"
import { TERMS_VERSION } from "@/lib/season-pass"
import { bookVisitTime } from "@/lib/scheduling/server/book-time"
import { consumeHold, holderOf } from "@/lib/scheduling/server/holds"
import { loadOfferShared, loadOpenDays } from "@/lib/scheduling/server/offers"
import { streetPoint } from "@/lib/scheduling/server/street-point"
import { recommendedOf, recommendedRecord } from "@/lib/scheduling/recommended-record"
import { orderDay } from "@/lib/scheduling/server/order-day"
import { inBookableWindow } from "@/lib/services-window"
import { getStripe } from "@/lib/stripe/client"
import { createBookingSetupSession } from "@/lib/stripe/checkout"
import { today } from "../shared"
import { createRequest } from "../requests/create"
import { servicePriceFor } from "../visits/office"
import { emitEvent } from "../webhooks/deliver"
import { assertBookerRoom, claimOwnHolds, MATCHED_BY_EMAIL, readBookingCard, resolveBooker, writeBooker } from "./booker"
import { bookingCardSavedInput, bookingCardSavedOutput, bookingCardSessionInput, bookingCardSessionOutput, bookingCreateInput, bookingCreateOutput, type BookedOutput, type BookingCreateInput, type BookingCreateOutput } from "./schemas"


type ServiceRow = typeof s.service.$inferSelect

/** The refusal for a booking that cannot be made right now, in the app's own sentence for a slot that is gone. */
const GONE = "That day is not one of the days on offer; pick another."

/**
 * The service row a booking is for. The key may be any band of a service sold by zone (`turn-on-8`): the band whose zone range holds the count is the one booked. A service that is off, a quoted one,
 * or one a visit cannot be booked for online is refused, so a caller can never book what the form does not offer.
 */
export async function resolveBookableService(ctx: Pick<Ctx, "db" | "organizationId">, key: string, zones: number | undefined): Promise<ServiceRow> {
  const rows = await ctx.db.select().from(s.service).where(eq(s.service.organizationId, ctx.organizationId))
  const asked = rows.find((r) => r.key === key)
  if (!asked) throw new ApiError("invalid", "That service is not offered", [{ path: "service", message: "No service has that key" }])
  const fits = (r: ServiceRow) => zones === undefined || ((r.minZones === null || zones >= r.minZones) && (r.maxZones === null || zones <= r.maxZones))
  const row = fits(asked) ? asked : rows.find((r) => r.kind === asked.kind && r.active && fits(r) && (r.minZones !== null || r.maxZones !== null))
  if (!row) throw new ApiError("invalid", `This service does not cover ${zones} zones`, [{ path: "zones", message: "Outside the zones this service covers" }])
  if (!row.active || !row.bookable || row.quoteOnly) throw new ApiError("unprocessable", "This service is not booked online", [{ path: "service", message: "not-bookable" }])
  if ((row.includedZones !== null || row.minZones !== null) && zones === undefined) throw new ApiError("invalid", "Say how many zones the yard has", [{ path: "zones", message: "Zones are needed for this service" }])
  return row
}

/**
 * Takes back the rows a booking made when it could not be finished (its time lost to another booking made at the same moment, or a write that failed before the customer was told
 * anything): nothing of the refused booking stays, so the same press again can take the same time.
 */
async function takeBack(ctx: Ctx, made: { jobId: string; visitId: string; customerId: string | null; propertyId: string | null; consentId?: string | null }) {
  if (made.consentId) await ctx.db.delete(s.consent).where(eq(s.consent.id, made.consentId))
  await ctx.db.delete(s.event).where(and(eq(s.event.organizationId, ctx.organizationId), eq(s.event.jobId, made.jobId)))
  await ctx.db.delete(s.lineItem).where(eq(s.lineItem.visitId, made.visitId))
  await ctx.db.delete(s.visit).where(eq(s.visit.id, made.visitId))
  await ctx.db.delete(s.job).where(eq(s.job.id, made.jobId))
  if (made.propertyId) {
    await ctx.db.delete(s.queueItem).where(and(eq(s.queueItem.kind, "geocode"), inArray(s.queueItem.key, [made.propertyId])))
    await ctx.db.delete(s.property).where(eq(s.property.id, made.propertyId))
  }
  if (made.customerId) await ctx.db.delete(s.customer).where(eq(s.customer.id, made.customerId))
}

/** A booking that names a day and a start time: the one `book` makes. */
type BookedInput = BookingCreateInput & { day: string; start: string }

async function book(ctx: Ctx, input: BookedInput): Promise<BookedOutput> {
  const org = ctx.organizationId
  const day = today(ctx)
  // Where and who: the ZIP decides the town, the address alone decides the property (and so the customer), else the email, else a new customer (booker.ts).
  const who0 = await resolveBooker(ctx, input)
  const { town, line1, emailDiffers, trusted, stranger, matchedByEmail } = who0

  const service = await resolveBookableService(ctx, input.service, input.zones)
  if (!inBookableWindow(service, input.day)) throw new ApiError("unprocessable", GONE)

  // The day and time must be one of the open starts by the one offer rule; this caller's own hold on it does not count against it.
  const holder = holderOf(ctx)
  await claimOwnHolds(ctx, input.clientKey)
  // the street's point and the organization's schedule are read together, and the schedule once for both reads below
  const [point, shared] = await Promise.all([streetPoint(ctx.db, org, { street: line1, town }), loadOfferShared(ctx.db, org, [{ today: day }], ctx.now)])
  const { open } = await loadOpenDays(ctx.db, { organizationId: org, kind: service.kind, serviceKey: service.key, town, point, zones: input.zones, today: day, noticeFrom: noticeFrom(ctx), holder, now: ctx.now, seasonWindow: true }, 120, shared)
  const startsOf = (days: typeof open) => days.find((o) => o.day === input.day)?.slots.filter((x) => x.start === input.start) ?? []
  let offered = startsOf(open)
  // A time offered is a time a booking takes. The street's point is looked up again here, and a lookup can answer on one server and time out on another, so the time may have been
  // offered from the town centre: before refusing, it is read once more the way it was read before streets were used. Only this rare path asks twice.
  if (offered.length === 0 && point) {
    const fromTown = await loadOpenDays(ctx.db, { organizationId: org, kind: service.kind, serviceKey: service.key, town, zones: input.zones, today: day, noticeFrom: noticeFrom(ctx), holder, now: ctx.now, seasonWindow: true }, 120, shared)
    offered = startsOf(fromTown.open)
  }
  if (offered.length === 0) throw new ApiError("unprocessable", GONE)
  // The person this caller holds the slot for, else the first whose slot it is.
  const held = await ctx.db.select({ personId: s.slotHold.personId }).from(s.slotHold).where(and(eq(s.slotHold.organizationId, org), eq(s.slotHold.holder, holder), eq(s.slotHold.day, input.day), eq(s.slotHold.startTime, input.start)))
  const personId = (offered.find((x) => held.some((h) => h.personId === x.personId)) ?? offered[0]!).personId

  await assertBookerRoom(ctx, who0)

  // The card is read before any row is made, so a card step that did not finish leaves nothing behind. It is kept only for a customer who is new or whose email is the one on file.
  const card = await readBookingCard(input.card, input.clientKey)

  const keepsOwnCard = stranger && Boolean(who0.customer && (customerHasCard(who0.customer) || who0.customer.stripeCustomerId))
  const keeps = card && trusted && !keepsOwnCard ? card : null
  // Stripe and the site address first, before any row is made: a failure in either leaves nothing of the booking, so the customer's next press can take the same time.
  const origin = readAppUrl()
  if (keeps) await getStripe().customers.update(keeps.customerId, { invoice_settings: { default_payment_method: keeps.paymentMethodId } })

  const price = servicePriceFor(service, input.zones ?? null)
  const yard = { ...(input.zones !== undefined ? { zones: input.zones } : {}), ...(input.mustBeHome !== undefined ? { mustBeHome: input.mustBeHome } : {}), ...(input.controller ? { controller: cleanText(input.controller) } : {}) }
  const made: { jobId: string; visitId: string; customerId: string | null; propertyId: string | null; consentId: string | null } = { jobId: "", visitId: "", customerId: null, propertyId: null, consentId: null }
  const { cust, property } = await writeBooker(ctx, who0, yard, made, input.reach)

  const [job] = await ctx.db.insert(s.job).values({ organizationId: org, customerId: cust.id, propertyId: property.id, source: "site", soldOn: day, createdAt: ctx.now }).returning()
  made.jobId = job!.id
  await bringBackForNewWork(ctx.db, { organizationId: org, customerId: cust.id, who: whoOf(ctx), now: ctx.now })
  const [visit] = await ctx.db.insert(s.visit).values({ organizationId: org, jobId: job!.id, customerId: cust.id, propertyId: property.id, kind: service.kind, status: "unscheduled", durationMinutes: service.slotMinutes }).returning({ id: s.visit.id })
  made.visitId = visit!.id
  const line = { name: lineNameOf(service), description: service.description, quantity: 1, unitPrice: price ?? 0, taxable: service.taxable, serviceKey: service.key, visitKind: service.kind }
  await insertLines(ctx.db, { organizationId: org, jobId: job!.id, now: ctx.now }, [{ ...line, visitId: visit!.id }])

  // The one writer of a booked time, guarded against another booking made at the same moment: the loser is refused and nothing of it stays.
  try {
    await bookVisitTime(ctx.db, { visitId: visit!.id, personId, day: input.day, start: input.start, by: "customer", guardRace: true })
  } catch (error) {
    await takeBack(ctx, made)
    throw error
  }
  // From here the time is on the schedule. Until the customer has been told anything, a write that fails takes the whole booking back (a booking nobody was told about must not
  // sit on the schedule and hold the time against the customer's own next press); the error goes on to the caller.
  const who = whoOf(ctx)
  const named = (kind: string, detail: Record<string, unknown>, about: "job" | "visit" | "customer" = "job") =>
    recordEventSafe(ctx.db, { organizationId: org, about, aboutId: about === "visit" ? visit!.id : about === "customer" ? cust.id : job!.id, customerId: cust.id, jobId: job!.id, ...(about === "visit" ? { visitId: visit!.id } : {}), kind: kind as never, detail, who, at: ctx.now })
  let saved: BookedOutput["card"] = null
  try {
    await consumeHold(ctx.db, ctx, { personId, day: input.day, start: input.start })
    await orderDay(ctx.db, { personId, day: input.day })

    const [person] = await ctx.db.select({ name: s.person.name }).from(s.person).where(eq(s.person.id, personId))

    // The money story is the same one an office-made job has: sold, with the lines; then the visit's day and time.
    await recordEvent(ctx.db, { organizationId: org, about: "job", aboutId: job!.id, customerId: cust.id, jobId: job!.id, kind: "job.sold", detail: { source: "website", name: line.name, kind: service.kind }, who, at: ctx.now })
    await recordEvent(ctx.db, { organizationId: org, about: "visit", aboutId: visit!.id, customerId: cust.id, jobId: job!.id, visitId: visit!.id, kind: "visit.scheduled", detail: { visit: service.kind, name: visitName(service.kind), day: input.day, person: person?.name ?? "", personId, from: null, startTime: input.start, source: "booking", ...recommendedRecord(recommendedOf(open), input) }, who, at: ctx.now })
    await emitEvent(ctx.db, org, "visit.scheduled", { visitId: visit!.id, personId, scheduledOn: input.day, from: null })
    if (input.note) await recordEvent(ctx.db, { organizationId: org, about: "job", aboutId: job!.id, customerId: cust.id, jobId: job!.id, visitId: visit!.id, kind: "note", detail: { text: input.note }, who, at: ctx.now })
    if (emailDiffers) await named("note", { text: "Email differs from the one on file.", system: true })
    if (matchedByEmail) await named("note", { text: MATCHED_BY_EMAIL, system: true })

    // Consent: what pressing Continue gave, recorded for the customer who gave it (new, or the one whose email it is). A different email at a known address gives nothing for the person on file.
    if (trusted) {
      const [terms] = await ctx.db.select({ v: s.organization.termsVersion }).from(s.organization).where(eq(s.organization.id, org))
      // Nobody gives a marketing opt-in for a customer who already exists but the customer.
      const marketing = stranger ? false : input.consent.marketingEmail
      const [consent] = await ctx.db.insert(s.consent).values({ organizationId: org, customerId: cust.id, termsVersion: input.consent.termsVersion ?? terms?.v ?? TERMS_VERSION, termsAcceptedAt: ctx.now, marketingOptIn: marketing, marketingChannels: marketing ? ["email"] : [], source: "booking", recordedAt: ctx.now }).returning({ id: s.consent.id })
      made.consentId = consent?.id ?? null
      await named("consent", { marketingOptIn: marketing, marketingChannels: marketing ? ["email"] : [], source: "booking" })
    }

    // The card: saved on the customer, never charged now.
    if (keeps) {
      await ctx.db.update(s.customer).set({ stripeCustomerId: keeps.customerId, ...cardColumns(keeps), updatedAt: ctx.now }).where(eq(s.customer.id, cust.id))
      await named("card.saved", { brand: keeps.brand, last4: keeps.last4 }, "customer")
      saved = { brand: keeps.brand, last4: keeps.last4 }
    } else if (card) await named("note", { text: keepsOwnCard && trusted ? "A card was given and not kept: the customer already has a card on file." : "A card was given and not kept: the email differs from the one on file.", system: true })
  } catch (error) {
    await takeBack(ctx, made).catch((undo) => reportError(undo, "bookings.create", { step: "take-back" }))
    throw error
  }

  // The booking is made. What follows tells people about it; a failure there is reported and never undoes or refuses a booking that stands.
  try {
    // What the booking tells the customer: the booking confirmation by email and the date text, as they chose to be reached; both through the message queue (consent, practice mode and a paused number apply there).
    const wantsEmail = input.reach !== "text"
    const wantsText = input.reach !== "email" && Boolean(cust.phone)
    const facts = await loadVisitFacts(ctx.db, visit!.id, origin)
    if (facts) {
      const [fresh] = await ctx.db.select().from(s.customer).where(eq(s.customer.id, cust.id))
      if (wantsEmail && fresh?.email) await queueMessage(ctx.db, { organizationId: org, customerId: cust.id, visitId: visit!.id, kind: "booking-confirmation", key: visit!.id, data: { ...baseData(origin, fresh), serviceName: facts.name.toLowerCase(), visit: facts } })
      // The date text goes by email when texts cannot reach them (paused, STOP); beside the confirmation that would be a second email saying the same day.
      if (wantsText && !(wantsEmail && fresh && (await messageChannel(ctx.db, fresh, "date-set")) === "email")) await queueMessage(ctx.db, { organizationId: org, customerId: cust.id, visitId: visit!.id, kind: "date-set", key: `${visit!.id}-${input.day}`, data: { ...baseData(origin, fresh!), visit: facts } })
      // A different email at an address on file: the person who booked is told too (the owner, Dec 23 2026), with nothing of the customer on file in it.
      if (emailDiffers && fresh) {
        const texted = wantsText && (await messageChannel(ctx.db, fresh, "date-set")) === "sms" ? fresh.phone : null
        await queueBookerConfirmation(ctx.db, { organizationId: org, visitId: visit!.id, origin, facts, address: line1, town, contact: who0.contact, reach: input.reach, alreadyTexted: texted })
      }
      await dayBeforeIfRunPassed(ctx.db, visit!.id, ctx.now)
    }
  } catch (error) {
    reportError(error, "bookings.create", { step: "tell-customer" })
  }
  try {
    // What the booking tells the office: one Home row and one email to the owner and admins, the way a new Season Pass does.
    await alertBooked(ctx, { visitId: visit!.id, jobId: job!.id, firstName: cust.firstName, lastName: cust.lastName, service: line.name, town, day: input.day, start: input.start, emailDiffers, matchedByEmail, given: input.contact })
  } catch (error) {
    reportError(error, "bookings.create", { step: "tell-office" })
  }

  return {
    id: job!.id,
    jobId: job!.id,
    visitId: visit!.id,
    status: "booked" as const,
    service: { key: service.key, name: service.name },
    zones: input.zones ?? null,
    day: input.day,
    start: input.start,
    address: { line1, town },
    price: price ?? null,
    card: saved,
    reach: input.reach,
  }
}

/**
 * Where a booking goes: a service that is booked online and a day and time given is booked (`book`). A quoted service, or a booking that names no day because none was open, lands as a
 * request instead (Hannah, Dec 8 2026): held outside Customers and Jobs until a person acts, nothing sent to the person, one Home row and one email to the office. A booking with no day while
 * days are open is refused, so a caller cannot skip the day by leaving it out.
 */
async function create(ctx: Ctx, input: BookingCreateInput): Promise<BookingCreateOutput> {
  const rows = await ctx.db.select().from(s.service).where(eq(s.service.organizationId, ctx.organizationId))
  const asked = rows.find((r) => r.key === input.service)
  const quoted = Boolean(asked && asked.active && asked.quoteOnly)
  if (!quoted && input.day && input.start) return book(ctx, input as BookedInput)

  const area = await loadServiceArea(ctx.db, ctx.organizationId)
  const where = serviceability({ town: input.property.city ?? "", state: "CO", zip: input.property.zip }, area)
  if (!where.ok) throw new ApiError("unprocessable", outOfAreaMessage(where, area), [{ path: "reason", message: "out-of-area" }])
  const line1 = cleanText(input.property.address)
  if (!addressKey({ line1, zip: input.property.zip })) throw new ApiError("invalid", "Give the street address", [{ path: "property.address", message: "An address is needed" }])
  let service = asked
  if (!quoted) {
    service = await resolveBookableService(ctx, input.service, input.zones)
    const point = await streetPoint(ctx.db, ctx.organizationId, { street: line1, town: where.town })
    const { open } = await loadOpenDays(ctx.db, { organizationId: ctx.organizationId, kind: service.kind, serviceKey: service.key, town: where.town, point, zones: input.zones, today: today(ctx), noticeFrom: noticeFrom(ctx), holder: holderOf(ctx), now: ctx.now, seasonWindow: true }, 120)
    if (open.length > 0) throw new ApiError("invalid", "Pick a day and a time", [{ path: "day", message: "A day and a start time are needed" }])
  }
  const row = await createRequest(ctx, {
    firstName: input.contact.firstName, lastName: input.contact.lastName, phone: input.contact.phone, email: input.contact.email, contact: input.reach,
    street: line1, town: where.town, zip: input.property.zip, serviceKey: service!.key, words: input.note, source: "booking-quote",
  })
  return { status: "requested" as const, requestId: row.id, service: { key: service!.key, name: service!.name } }
}

export const bookingsCreate = defineHandler({
  name: "bookings.create",
  tech: "deny",
  method: "POST",
  path: "/bookings",
  scope: "write",
  checkout: true,
  status: 201,
  summary:
    "Book one service into an open day and exact time: the booking form's write, and the same call an agent will make. Checks the address is in the six cities (the ZIP decides), the service is booked online and the day and start are one of the open times by the one offer rule (the caller's own hold on it, from schedule.hold, is used up). A quoted service, or no day sent because none is open, lands as a request instead of a booking (nothing is made but the request; it answers `status: requested` and the request's id). Otherwise makes the same rows an office-made job makes: the customer (the address alone finds a property already held and its customer; a different email books as the same property and the office is told), the property, a job with source site, its line, and the visit booked through the one writer of a booked time, saved as chosen by the customer. Records the consent the terms line gave, saves the card of a finished setup session (never charged now) or none, queues the booking confirmation email and the date text as the customer chose to be reached, and puts one row on Home and one email to the office. A repeat call with the same `clientKey` answers the booking already made. A time taken a moment ago is refused. The anonymous caller is also held to a mail server for the email, three bookings per email and three per address an hour, ten bookings an hour and forty a day across every anonymous caller, and four held slots. An email is never verified: for the anonymous caller an email on file does not make them that customer, so the card and Stripe customer on file are kept, only blank yard facts are filled and no marketing opt-in is recorded for an existing customer.",
  input: bookingCreateInput,
  output: bookingCreateOutput,
  async run(ctx, input) {
    assertBookingOpen(ctx)
    return withIdempotency(ctx.db, ctx.organizationId, ctx.principal.id, `booking:${input.clientKey}`, hashRequest("bookings.create", input), () => create(ctx, input))
  },
})

export const bookingsCardSession = defineHandler({
  name: "bookings.cardSession",
  tech: "deny",
  method: "POST",
  path: "/bookings/card-session",
  scope: "write",
  checkout: true,
  status: 201,
  summary: "The booking form's card step: Stripe's embedded card form in setup mode, which saves a card and charges nothing. Give the same `clientKey` the booking will carry; `bookings.create` takes the card only from a session made for its own key.",
  input: bookingCardSessionInput,
  output: bookingCardSessionOutput,
  async run(ctx, input) {
    assertBookingOpen(ctx)
    const bucket = Math.floor(ctx.now.getTime() / 1_800_000) * 1_800
    const session = await createBookingSetupSession(getStripe(), { bookingKey: input.clientKey, email: cleanEmail(input.contact.email), name: [input.contact.firstName, input.contact.lastName].filter(Boolean).join(" "), expiresAt: bucket + 3600 })
    return { sessionId: session.id, clientSecret: session.clientSecret }
  },
})


export const bookingsCardSaved = defineHandler({
  name: "bookings.cardSaved",
  tech: "deny",
  method: "POST",
  path: "/bookings/card-saved",
  scope: "write",
  checkout: true,
  summary:
    "The booking form's card step, after Stripe's form says the card is saved: the brand and last four of the card on this booking's own finished setup session (`bookings.cardSession` with the same `clientKey`), so Review can name it. Reads Stripe and writes nothing; a session that is not finished or belongs to another booking is refused in the words `bookings.create` uses.",
  input: bookingCardSavedInput,
  output: bookingCardSavedOutput,
  async run(ctx, input) {
    assertBookingOpen(ctx)
    const card = await readBookingCard({ choice: "saved", setupSessionId: input.setupSessionId }, input.clientKey)
    return { brand: card!.brand ?? null, last4: card!.last4 }
  },
})
