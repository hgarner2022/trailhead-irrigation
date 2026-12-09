import "server-only"
import { and, eq, gt, ilike, inArray, sql } from "drizzle-orm"
import * as s from "@/db/schema"
import type { Ctx } from "../../core/context"
import { ApiError } from "../../core/errors"
import { defineHandler } from "../../core/handler"
import { hashRequest, withIdempotency } from "../../core/idempotency"
import { assertBookingOpen } from "@/lib/booking/server/flag"
import { alertBooked } from "@/lib/booking/server/alert"
import { addressKey, normalizeStreet, sameEmail } from "@/lib/booking/known-address"
import { cardColumns, customerHasCard } from "@/lib/customer/card"
import { emailDomainReachable } from "@/lib/pass/server/create"
import { cleanEmail, cleanName, cleanText, normalizePhone } from "@/lib/format/contact"
import { enqueueGeocode } from "@/lib/geocode"
import { readAppUrl } from "@/lib/env"
import { visitName } from "@/lib/events/names"
import { recordEvent, recordEventSafe, whoOf } from "@/lib/events/record"
import { LINE_NAMES } from "@/lib/jobs/lines"
import { insertLines } from "@/lib/jobs/write-lines"
import { baseData, loadVisitFacts } from "@/lib/messaging/data"
import { queueMessage } from "@/lib/messaging/queue"
import { outOfAreaMessage, serviceability } from "@/lib/places"
import { TERMS_VERSION } from "@/lib/season-pass"
import { bookVisitTime } from "@/lib/scheduling/server/book-time"
import { consumeHold, holderOf } from "@/lib/scheduling/server/holds"
import { loadOpenDays } from "@/lib/scheduling/server/offers"
import { orderDay } from "@/lib/scheduling/server/order-day"
import { inBookableWindow } from "@/lib/services-window"
import { getStripe } from "@/lib/stripe/client"
import { createBookingSetupSession, paymentMethodFromSession } from "@/lib/stripe/checkout"
import { assertSiteBookingRoom } from "../../core/public-caps"
import { today } from "../shared"
import { createRequest } from "../requests/create"
import { servicePriceFor } from "../visits/office"
import { emitEvent } from "../webhooks/deliver"
import { bookingCardSessionInput, bookingCardSessionOutput, bookingCreateInput, bookingCreateOutput, type BookedOutput, type BookingCreateInput, type BookingCreateOutput } from "./schemas"

/** The limits on top of the public caller's per-address (20 a minute) and per-email (10 a minute) brakes in `callApi`, counted in the database: bookings the site has made for one email, and for one address, in the last hour. */
export const MAX_BOOKINGS_PER_EMAIL_PER_HOUR = 3
export const MAX_BOOKINGS_PER_ADDRESS_PER_HOUR = 3

type ServiceRow = typeof s.service.$inferSelect
type CustomerRow = typeof s.customer.$inferSelect
type PropertyRow = typeof s.property.$inferSelect

/** The system note, and the Home row's words, for an anonymous booking whose email is on file and whose address is not. */
const MATCHED_BY_EMAIL = "Email matches a customer on file; the address is new."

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

/** The property already held for this street in this town: the normalized street and the town the ZIP names. Nothing but the address decides it (Hannah, Nov 23 2026). */
async function propertyOnFile(ctx: Pick<Ctx, "db" | "organizationId">, line1: string, town: PropertyRow["town"]): Promise<PropertyRow | undefined> {
  const number = line1.trim().split(/\s+/)[0] ?? ""
  const near = await ctx.db
    .select()
    .from(s.property)
    .where(and(eq(s.property.organizationId, ctx.organizationId), eq(s.property.town, town), ilike(s.property.address, `${number.replace(/[%_\\]/g, "")}%`)))
  const want = normalizeStreet(line1)
  return near.find((p) => normalizeStreet(p.address) === want)
}

const hourAgo = (ctx: Pick<Ctx, "now">) => new Date(ctx.now.getTime() - 3_600_000)

async function bookingsInTheLastHour(ctx: Ctx, by: { customerId: string } | { propertyId: string }): Promise<number> {
  const rows = await ctx.db
    .select({ id: s.job.id })
    .from(s.job)
    .where(and(eq(s.job.organizationId, ctx.organizationId), eq(s.job.source, "site"), gt(s.job.createdAt, hourAgo(ctx)), "customerId" in by ? eq(s.job.customerId, by.customerId) : eq(s.job.propertyId, by.propertyId)))
  return rows.length
}

/** Takes back the rows a booking made when its time was lost to another booking made at the same moment: nothing of the refused booking stays. */
async function takeBack(ctx: Ctx, made: { jobId: string; visitId: string; customerId: string | null; propertyId: string | null }) {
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
  const visitor = ctx.principal.kind === "public"
  const email = cleanEmail(input.contact.email)
  const contact = { firstName: cleanName(input.contact.firstName), lastName: cleanName(input.contact.lastName), email, phone: normalizePhone(input.contact.phone) ?? input.contact.phone }

  // The ZIP decides whether Trailhead serves the yard and which town it is in; a typed city that disagrees with it is only a note on the form.
  const where = serviceability({ town: input.property.city ?? "", state: "CO", zip: input.property.zip })
  if (!where.ok) throw new ApiError("unprocessable", outOfAreaMessage(where), [{ path: "reason", message: "out-of-area" }])
  const town = where.town
  const line1 = cleanText(input.property.address)
  if (!addressKey({ line1, zip: input.property.zip })) throw new ApiError("invalid", "Give the street address", [{ path: "property.address", message: "An address is needed" }])
  if (visitor && !(await emailDomainReachable(email))) throw new ApiError("unprocessable", "We can't find that email's mail server. Check the spelling.", [{ path: "reason", message: "email-unreachable" }])

  const service = await resolveBookableService(ctx, input.service, input.zones)
  if (!inBookableWindow(service, input.day)) throw new ApiError("unprocessable", GONE)

  // The day and time must be one of the open starts by the one offer rule; this caller's own hold on it does not count against it.
  const holder = holderOf(ctx)
  const { open } = await loadOpenDays(ctx.db, { organizationId: org, kind: service.kind, serviceKey: service.key, town, zones: input.zones, today: day, holder, now: ctx.now }, 120)
  const offered = open.find((o) => o.day === input.day)?.slots.filter((x) => x.start === input.start) ?? []
  if (offered.length === 0) throw new ApiError("unprocessable", GONE)
  // The person this caller holds the slot for, else the first whose slot it is.
  const held = await ctx.db.select({ personId: s.slotHold.personId }).from(s.slotHold).where(and(eq(s.slotHold.organizationId, org), eq(s.slotHold.holder, holder), eq(s.slotHold.day, input.day), eq(s.slotHold.startTime, input.start)))
  const personId = (offered.find((x) => held.some((h) => h.personId === x.personId)) ?? offered[0]!).personId

  // Who the booking is for: the address alone decides the property (and so the customer); else the email decides the customer; else a new one.
  const [byEmail] = await ctx.db.select().from(s.customer).where(and(eq(s.customer.organizationId, org), sql`lower(${s.customer.email}) = ${email}`)).limit(1)
  const onFile = await propertyOnFile(ctx, line1, town)
  let customer: CustomerRow | undefined
  if (onFile) [customer] = await ctx.db.select().from(s.customer).where(eq(s.customer.id, onFile.customerId))
  else customer = byEmail
  // A different email at an address we know books as the same property and customer; the office is told, and nothing the customer holds is changed by someone who is not them.
  const emailDiffers = Boolean(onFile && customer && !sameEmail(customer.email ?? "", email))
  const trusted = !customer || !emailDiffers
  // The email is never verified, so an anonymous caller who gives one that is on file is not thereby that customer: what the customer holds (the card, the yard, the marketing opt-in) is not
  // changed by it. A staff caller keeps the plain rules above.
  const stranger = visitor && Boolean(customer)
  const matchedByEmail = visitor && !onFile && Boolean(byEmail)

  if (visitor) {
    await assertSiteBookingRoom(ctx)
    // counted by the email given (its customer, when one holds it) and by the customer the address belongs to
    if (byEmail && (await bookingsInTheLastHour(ctx, { customerId: byEmail.id })) >= MAX_BOOKINGS_PER_EMAIL_PER_HOUR) throw new ApiError("rate_limited", "Too many bookings for this email in the last hour. Try again later or call us.", [{ path: "reason", message: "too-many" }])
    if (customer && (await bookingsInTheLastHour(ctx, { customerId: customer.id })) >= MAX_BOOKINGS_PER_EMAIL_PER_HOUR) throw new ApiError("rate_limited", "Too many bookings for this email in the last hour. Try again later or call us.", [{ path: "reason", message: "too-many" }])
    if (onFile && (await bookingsInTheLastHour(ctx, { propertyId: onFile.id })) >= MAX_BOOKINGS_PER_ADDRESS_PER_HOUR) throw new ApiError("rate_limited", "Too many bookings for this address in the last hour. Try again later or call us.", [{ path: "reason", message: "too-many" }])
  }

  // The card is read before any row is made, so a card step that did not finish leaves nothing behind. It is kept only for a customer who is new or whose email is the one on file.
  let card: Awaited<ReturnType<typeof paymentMethodFromSession>> | null = null
  if (input.card.choice === "saved") {
    try {
      card = await paymentMethodFromSession(getStripe(), input.card.setupSessionId)
    } catch {
      throw new ApiError("unprocessable", "The card step did not finish. Save the card again or choose Not now.", [{ path: "card", message: "card-not-saved" }])
    }
    if (card.purpose !== "booking-setup" || card.bookingKey !== input.clientKey) throw new ApiError("unprocessable", "This card step belongs to a different booking.", [{ path: "card", message: "card-not-this-booking" }])
  }

  const price = servicePriceFor(service, input.zones ?? null)
  const yard = { ...(input.zones !== undefined ? { zones: input.zones } : {}), ...(input.mustBeHome !== undefined ? { mustBeHome: input.mustBeHome } : {}), ...(input.controller ? { controller: cleanText(input.controller) } : {}) }
  const made: { jobId: string; visitId: string; customerId: string | null; propertyId: string | null } = { jobId: "", visitId: "", customerId: null, propertyId: null }
  let property: PropertyRow
  if (!customer) {
    ;[customer] = await ctx.db.insert(s.customer).values({ organizationId: org, ...contact, leadSource: "booking" }).returning()
    made.customerId = customer!.id
  } else if (trusted && !stranger) {
    // The same person again: blanks are filled, nothing they gave before is overwritten.
    const fill = { ...(customer.lastName ? {} : { lastName: contact.lastName }), ...(customer.phone ? {} : { phone: contact.phone }) }
    if (Object.keys(fill).length) await ctx.db.update(s.customer).set({ ...fill, updatedAt: ctx.now }).where(eq(s.customer.id, customer.id))
  }
  const cust = customer!
  if (onFile) {
    property = onFile
    // An anonymous caller fills a blank yard fact and never overwrites a value (must-be-home always holds a value).
    const set = !stranger ? yard : { ...(onFile.zones === null && yard.zones !== undefined ? { zones: yard.zones } : {}), ...(!onFile.controller && yard.controller ? { controller: yard.controller } : {}) }
    if (trusted && Object.keys(set).length) property = (await ctx.db.update(s.property).set({ ...set, updatedAt: ctx.now }).where(eq(s.property.id, onFile.id)).returning())[0]!
  } else {
    property = (await ctx.db.insert(s.property).values({ organizationId: org, customerId: cust.id, address: line1, town, ...yard }).returning())[0]!
    made.propertyId = property.id
    await enqueueGeocode(ctx.db, org, property.id, ctx.now)
  }

  const [job] = await ctx.db.insert(s.job).values({ organizationId: org, customerId: cust.id, propertyId: property.id, source: "site", soldOn: day, createdAt: ctx.now }).returning()
  made.jobId = job!.id
  const [visit] = await ctx.db.insert(s.visit).values({ organizationId: org, jobId: job!.id, customerId: cust.id, propertyId: property.id, kind: service.kind, status: "unscheduled", durationMinutes: service.slotMinutes }).returning({ id: s.visit.id })
  made.visitId = visit!.id
  const line = { name: LINE_NAMES[service.kind] ?? service.name, description: service.description, quantity: 1, unitPrice: price ?? 0, taxable: service.taxable, serviceKey: service.key, visitKind: service.kind }
  await insertLines(ctx.db, { organizationId: org, jobId: job!.id, now: ctx.now }, [{ ...line, visitId: visit!.id }])

  // The one writer of a booked time, guarded against another booking made at the same moment: the loser is refused and nothing of it stays.
  try {
    await bookVisitTime(ctx.db, { visitId: visit!.id, personId, day: input.day, start: input.start, by: "customer", guardRace: true })
  } catch (error) {
    await takeBack(ctx, made)
    throw error
  }
  await consumeHold(ctx.db, ctx, { personId, day: input.day, start: input.start })
  await orderDay(ctx.db, { personId, day: input.day })

  const [person] = await ctx.db.select({ name: s.person.name }).from(s.person).where(eq(s.person.id, personId))
  const who = whoOf(ctx)
  const named = (kind: string, detail: Record<string, unknown>, about: "job" | "visit" | "customer" = "job") =>
    recordEventSafe(ctx.db, { organizationId: org, about, aboutId: about === "visit" ? visit!.id : about === "customer" ? cust.id : job!.id, customerId: cust.id, jobId: job!.id, ...(about === "visit" ? { visitId: visit!.id } : {}), kind: kind as never, detail, who, at: ctx.now })

  // The money story is the same one an office-made job has: sold, with the lines; then the visit's day and time.
  await recordEvent(ctx.db, { organizationId: org, about: "job", aboutId: job!.id, customerId: cust.id, jobId: job!.id, kind: "job.sold", detail: { source: "website", name: line.name, kind: service.kind }, who, at: ctx.now })
  await recordEvent(ctx.db, { organizationId: org, about: "visit", aboutId: visit!.id, customerId: cust.id, jobId: job!.id, visitId: visit!.id, kind: "visit.scheduled", detail: { visit: service.kind, name: visitName(service.kind), day: input.day, person: person?.name ?? "", personId, from: null, startTime: input.start, source: "booking" }, who, at: ctx.now })
  await emitEvent(ctx.db, org, "visit.scheduled", { visitId: visit!.id, personId, scheduledOn: input.day, from: null })
  if (input.note) await recordEvent(ctx.db, { organizationId: org, about: "job", aboutId: job!.id, customerId: cust.id, jobId: job!.id, visitId: visit!.id, kind: "note", detail: { text: input.note }, who, at: ctx.now })
  if (emailDiffers) await named("note", { text: "Email differs from the one on file.", system: true })
  if (matchedByEmail) await named("note", { text: MATCHED_BY_EMAIL, system: true })

  // Consent: what pressing Continue gave, recorded for the customer who gave it (new, or the one whose email it is). A different email at a known address gives nothing for the person on file.
  if (trusted) {
    const [terms] = await ctx.db.select({ v: s.organization.termsVersion }).from(s.organization).where(eq(s.organization.id, org))
    // Nobody gives a marketing opt-in for a customer who already exists but the customer.
    const marketing = stranger ? false : input.consent.marketingEmail
    await ctx.db.insert(s.consent).values({ organizationId: org, customerId: cust.id, termsVersion: input.consent.termsVersion ?? terms?.v ?? TERMS_VERSION, termsAcceptedAt: ctx.now, marketingOptIn: marketing, marketingChannels: marketing ? ["email"] : [], source: "booking", recordedAt: ctx.now })
    await named("consent", { marketingOptIn: marketing, marketingChannels: marketing ? ["email"] : [], source: "booking" })
  }

  // The card: saved on the customer, never charged now.
  let saved: BookedOutput["card"] = null
  const keepsOwnCard = stranger && (customerHasCard(cust) || Boolean(cust.stripeCustomerId))
  if (card && trusted && !keepsOwnCard) {
    await ctx.db.update(s.customer).set({ stripeCustomerId: card.customerId, ...cardColumns(card), updatedAt: ctx.now }).where(eq(s.customer.id, cust.id))
    await getStripe().customers.update(card.customerId, { invoice_settings: { default_payment_method: card.paymentMethodId } })
    await named("card.saved", { brand: card.brand, last4: card.last4 }, "customer")
    saved = { brand: card.brand, last4: card.last4 }
  } else if (card) await named("note", { text: keepsOwnCard && trusted ? "A card was given and not kept: the customer already has a card on file." : "A card was given and not kept: the email differs from the one on file.", system: true })

  // What the booking tells the customer: the booking confirmation by email and the date text, as they chose to be reached; both through the message queue (consent, practice mode and a paused number apply there).
  const origin = readAppUrl()
  const wantsEmail = input.reach !== "text"
  const wantsText = input.reach !== "email" && Boolean(cust.phone)
  const facts = await loadVisitFacts(ctx.db, visit!.id, origin)
  if (facts) {
    const [fresh] = await ctx.db.select().from(s.customer).where(eq(s.customer.id, cust.id))
    if (wantsEmail && fresh?.email) await queueMessage(ctx.db, { organizationId: org, customerId: cust.id, visitId: visit!.id, kind: "booking-confirmation", key: visit!.id, data: { ...baseData(origin, fresh), serviceName: facts.name.toLowerCase(), visit: facts } })
    if (wantsText) await queueMessage(ctx.db, { organizationId: org, customerId: cust.id, visitId: visit!.id, kind: "date-set", key: `${visit!.id}-${input.day}`, data: { ...baseData(origin, fresh!), visit: facts } })
  }
  // What the booking tells the office: one Home row and one email to the owner and admins, the way a new Season Pass does.
  await alertBooked(ctx, { visitId: visit!.id, jobId: job!.id, firstName: cust.firstName, lastName: cust.lastName, service: line.name, town, day: input.day, start: input.start, emailDiffers, matchedByEmail })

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

  const where = serviceability({ town: input.property.city ?? "", state: "CO", zip: input.property.zip })
  if (!where.ok) throw new ApiError("unprocessable", outOfAreaMessage(where), [{ path: "reason", message: "out-of-area" }])
  const line1 = cleanText(input.property.address)
  if (!addressKey({ line1, zip: input.property.zip })) throw new ApiError("invalid", "Give the street address", [{ path: "property.address", message: "An address is needed" }])
  let service = asked
  if (!quoted) {
    service = await resolveBookableService(ctx, input.service, input.zones)
    const { open } = await loadOpenDays(ctx.db, { organizationId: ctx.organizationId, kind: service.kind, serviceKey: service.key, town: where.town, zones: input.zones, today: today(ctx), holder: holderOf(ctx), now: ctx.now }, 120)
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
    "Book one service into an open day and exact time: the booking form's write, and the same call an agent will make. Checks the address is in the six towns (the ZIP decides), the service is booked online and the day and start are one of the open times by the one offer rule (the caller's own hold on it, from schedule.hold, is used up). A quoted service, or no day sent because none is open, lands as a request instead of a booking (nothing is made but the request; it answers `status: requested` and the request's id). Otherwise makes the same rows an office-made job makes: the customer (the address alone finds a property already held and its customer; a different email books as the same property and the office is told), the property, a job with source site, its line, and the visit booked through the one writer of a booked time, saved as chosen by the customer. Records the consent the terms line gave, saves the card of a finished setup session (never charged now) or none, queues the booking confirmation email and the date text as the customer chose to be reached, and puts one row on Home and one email to the office. A repeat call with the same `clientKey` answers the booking already made. A time taken a moment ago is refused. The anonymous caller is also held to a mail server for the email, three bookings per email and three per address an hour, ten bookings an hour and forty a day across every anonymous caller, and four held slots. An email is never verified: for the anonymous caller an email on file does not make them that customer, so the card and Stripe customer on file are kept, only blank yard facts are filled and no marketing opt-in is recorded for an existing customer.",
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

