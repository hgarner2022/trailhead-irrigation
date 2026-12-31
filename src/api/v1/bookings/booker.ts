import "server-only"
import { and, eq, gt, ilike, like, sql } from "drizzle-orm"
import * as s from "@/db/schema"
import type { Ctx } from "../../core/context"
import { ApiError } from "../../core/errors"
import { addressKey, normalizeStreet, sameEmail } from "@/lib/booking/known-address"
import { emailDomainReachable } from "@/lib/pass/server/create"
import { cleanEmail, cleanName, cleanText, normalizePhone } from "@/lib/format/contact"
import { enqueueGeocode } from "@/lib/geocode"
import { outOfAreaMessage, serviceability } from "@/lib/places"
import { holderOf } from "@/lib/scheduling/server/holds"
import { loadBookingLimits } from "@/lib/settings/server/booking-limits"
import { loadServiceArea } from "@/lib/settings/server/service-area"
import { getStripe } from "@/lib/stripe/client"
import { paymentMethodFromSession, type SavedCard } from "@/lib/stripe/checkout"
import { assertSiteBookingRoom } from "../../core/public-caps"
import type { BookingCreateInput } from "./schemas"

// Who a booking made on the website is for, decided once for every kind of booking the form makes (one service, `bookings.create`; a Season Pass, `bookings.createPass`): the address alone finds the
// property and so the customer, an email is never proof of who is typing, the anonymous caller is held to the hourly limits, and a card is read from the booking's own setup session.

type CustomerRow = typeof s.customer.$inferSelect
type PropertyRow = typeof s.property.$inferSelect

/** The system note, and the Home row's words, for an anonymous booking whose email is on file and whose address is not. */
export const MATCHED_BY_EMAIL = "Email matches a customer on file; the address is new."

/**
 * The times this booking holds are its own whatever address it is sent from. A hold is kept under the visitor's network address, and a phone that leaves the wifi between the day step and Book has a new one:
 * without this the booking was refused by its own hold. The booking's key, which only its own browser has, is what makes the hold its own; only the anonymous visitor's holds are taken over.
 */
export async function claimOwnHolds(ctx: Ctx, clientKey: string): Promise<void> {
  if (ctx.principal.kind !== "public") return
  await ctx.db.update(s.slotHold).set({ holder: holderOf(ctx) }).where(and(eq(s.slotHold.organizationId, ctx.organizationId), eq(s.slotHold.bookingKey, clientKey), like(s.slotHold.holder, "ip:%")))
}

/** The property already held for this street in this town: the normalized street and the town the ZIP names. Nothing but the address decides it (Hannah, Nov 23 2026). */
export async function propertyOnFile(ctx: Pick<Ctx, "db" | "organizationId">, line1: string, town: PropertyRow["town"]): Promise<PropertyRow | undefined> {
  return (await propertiesAt(ctx, line1, town))[0]
}

/** Every property held for this street in this town: two customers can be at one address. */
export async function propertiesAt(ctx: Pick<Ctx, "db" | "organizationId">, line1: string, town: PropertyRow["town"]): Promise<PropertyRow[]> {
  const number = line1.trim().split(/\s+/)[0] ?? ""
  const near = await ctx.db
    .select()
    .from(s.property)
    .where(and(eq(s.property.organizationId, ctx.organizationId), eq(s.property.town, town), ilike(s.property.address, `${number.replace(/[%_\\]/g, "")}%`)))
  const want = normalizeStreet(line1)
  return near.filter((p) => normalizeStreet(p.address) === want)
}

const hourAgo = (ctx: Pick<Ctx, "now">) => new Date(ctx.now.getTime() - 3_600_000)

async function bookingsInTheLastHour(ctx: Ctx, by: { customerId: string } | { propertyId: string }): Promise<number> {
  const rows = await ctx.db
    .select({ id: s.job.id })
    .from(s.job)
    .where(and(eq(s.job.organizationId, ctx.organizationId), eq(s.job.source, "site"), gt(s.job.createdAt, hourAgo(ctx)), "customerId" in by ? eq(s.job.customerId, by.customerId) : eq(s.job.propertyId, by.propertyId)))
  return rows.length
}

export interface Booker {
  /** the anonymous caller of the public form */
  visitor: boolean
  email: string
  contact: { firstName: string; lastName: string; email: string; phone: string }
  town: PropertyRow["town"]
  line1: string
  /** the customer the email belongs to, if any */
  byEmail: CustomerRow | undefined
  /** the property already held for this address, if any */
  onFile: PropertyRow | undefined
  /** who the booking is for: the customer of the address on file, else the customer of the email, else nobody yet */
  customer: CustomerRow | undefined
  /** a different email at an address we know: books as the same property and customer, the office is told, and nothing the customer holds is changed */
  emailDiffers: boolean
  trusted: boolean
  /** an anonymous caller whose booking lands on a customer who already exists: an email is never verified, so what the customer holds is not changed by it */
  stranger: boolean
  matchedByEmail: boolean
}

/**
 * Checks where and who: the ZIP decides whether Trailhead serves the yard and which town it is in, the street must be an address, the anonymous caller's email must have a mail server; then who the
 * booking is for. The address alone decides the property (and so the customer); else the email decides the customer; else a new one.
 */
export async function resolveBooker(ctx: Ctx, input: Pick<BookingCreateInput, "property" | "contact">): Promise<Booker> {
  const org = ctx.organizationId
  const visitor = ctx.principal.kind === "public"
  const email = cleanEmail(input.contact.email)
  const contact = { firstName: cleanName(input.contact.firstName), lastName: cleanName(input.contact.lastName), email, phone: normalizePhone(input.contact.phone) ?? input.contact.phone }

  // The ZIP decides whether Trailhead serves the yard and which town it is in; a typed city that disagrees with it is only a note on the form.
  const area = await loadServiceArea(ctx.db, org)
  const where = serviceability({ town: input.property.city ?? "", state: "CO", zip: input.property.zip }, area)
  if (!where.ok) throw new ApiError("unprocessable", outOfAreaMessage(where, area), [{ path: "reason", message: "out-of-area" }])
  const town = where.town
  const line1 = cleanText(input.property.address)
  if (!addressKey({ line1, zip: input.property.zip })) throw new ApiError("invalid", "Give the street address", [{ path: "property.address", message: "An address is needed" }])
  if (visitor && !(await emailDomainReachable(email))) throw new ApiError("unprocessable", "We can't find that email's mail server. Check the spelling.", [{ path: "reason", message: "email-unreachable" }])

  const [byEmail] = await ctx.db.select().from(s.customer).where(and(eq(s.customer.organizationId, org), sql`lower(${s.customer.email}) = ${email}`)).orderBy(s.customer.createdAt, s.customer.id).limit(1)
  const onFile = await propertyOnFile(ctx, line1, town)
  let customer: CustomerRow | undefined
  if (onFile) [customer] = await ctx.db.select().from(s.customer).where(eq(s.customer.id, onFile.customerId))
  else customer = byEmail
  const emailDiffers = Boolean(onFile && customer && !sameEmail(customer.email ?? "", email))
  const trusted = !customer || !emailDiffers
  // The email is never verified, so an anonymous caller who gives one that is on file is not thereby that customer: what the customer holds (the card, the yard, the marketing opt-in) is not
  // changed by it. A staff caller keeps the plain rules above.
  const stranger = visitor && Boolean(customer)
  const matchedByEmail = visitor && !onFile && Boolean(byEmail)
  return { visitor, email, contact, town, line1, byEmail, onFile, customer, emailDiffers, trusted, stranger, matchedByEmail }
}

/** The anonymous caller's limits: the site-wide caps, then three bookings an hour per email and per address. Staff and keys are never held to them. */
export async function assertBookerRoom(ctx: Ctx, b: Booker): Promise<void> {
  if (!b.visitor) return
  await assertSiteBookingRoom(ctx)
  // On top of the public caller's per-address and per-email brakes in `callApi`: counted in the database, the numbers from Settings.
  const limits = await loadBookingLimits(ctx.db, ctx.organizationId)
  // counted by the email given (its customer, when one holds it) and by the customer the address belongs to
  if (b.byEmail && (await bookingsInTheLastHour(ctx, { customerId: b.byEmail.id })) >= limits.bookingsPerEmailPerHour) throw new ApiError("rate_limited", "Too many bookings for this email in the last hour. Try again later or call us.", [{ path: "reason", message: "too-many" }])
  if (b.customer && (await bookingsInTheLastHour(ctx, { customerId: b.customer.id })) >= limits.bookingsPerEmailPerHour) throw new ApiError("rate_limited", "Too many bookings for this email in the last hour. Try again later or call us.", [{ path: "reason", message: "too-many" }])
  if (b.onFile && (await bookingsInTheLastHour(ctx, { propertyId: b.onFile.id })) >= limits.bookingsPerAddressPerHour) throw new ApiError("rate_limited", "Too many bookings for this address in the last hour. Try again later or call us.", [{ path: "reason", message: "too-many" }])
}

/** The card of the booking's own finished setup session, read before any row is made, so a card step that did not finish leaves nothing behind; null for "Not now". */
export async function readBookingCard(card: BookingCreateInput["card"], clientKey: string): Promise<SavedCard | null> {
  if (card.choice !== "saved") return null
  let saved: SavedCard
  try {
    saved = await paymentMethodFromSession(getStripe(), card.setupSessionId)
  } catch {
    throw new ApiError("unprocessable", "The card step did not finish. Save the card again or choose Not now.", [{ path: "card", message: "card-not-saved" }])
  }
  if (saved.purpose !== "booking-setup" || saved.bookingKey !== clientKey) throw new ApiError("unprocessable", "This card step belongs to a different booking.", [{ path: "card", message: "card-not-this-booking" }])
  return saved
}

/** The rows a booking made that did not exist before it: what a refused booking takes back. */
export interface MadeRows {
  customerId: string | null
  propertyId: string | null
}

export interface Yard {
  zones?: number
  mustBeHome?: boolean
  controller?: string
}

/**
 * The customer and the property the booking is on, made when new. The same person again has blanks filled and nothing overwritten; an anonymous caller fills a blank yard fact and never
 * overwrites a value; a different email at a known address changes nothing.
 */
export async function writeBooker(ctx: Ctx, b: Booker, yard: Yard, made: MadeRows, reach?: "text" | "email" | "both"): Promise<{ cust: CustomerRow; property: PropertyRow }> {
  const org = ctx.organizationId
  let customer = b.customer
  if (!customer) {
    ;[customer] = await ctx.db.insert(s.customer).values({ organizationId: org, ...b.contact, leadSource: "booking", ...(reach ? { contactBy: reach } : {}) }).returning()
    made.customerId = customer!.id
  } else if (b.trusted && !b.stranger) {
    // The same person again: blanks are filled, nothing they gave before is overwritten.
    // how to reach them is a blank like the others: the first answer is kept, the office changes it on the customer's page
    const fill = { ...(customer.lastName ? {} : { lastName: b.contact.lastName }), ...(customer.phone ? {} : { phone: b.contact.phone }), ...(customer.contactBy || !reach ? {} : { contactBy: reach }) }
    if (Object.keys(fill).length) await ctx.db.update(s.customer).set({ ...fill, updatedAt: ctx.now }).where(eq(s.customer.id, customer.id))
  }
  const cust = customer!
  let property: PropertyRow
  if (b.onFile) {
    property = b.onFile
    // An anonymous caller fills a blank yard fact and never overwrites a value (must-be-home always holds a value).
    const set = !b.stranger ? yard : { ...(b.onFile.zones === null && yard.zones !== undefined ? { zones: yard.zones } : {}), ...(!b.onFile.controller && yard.controller ? { controller: yard.controller } : {}) }
    if (b.trusted && Object.keys(set).length) property = (await ctx.db.update(s.property).set({ ...set, updatedAt: ctx.now }).where(eq(s.property.id, b.onFile.id)).returning())[0]!
  } else {
    property = (await ctx.db.insert(s.property).values({ organizationId: org, customerId: cust.id, address: b.line1, town: b.town, ...yard }).returning())[0]!
    made.propertyId = property.id
    await enqueueGeocode(ctx.db, org, property.id, ctx.now)
  }
  return { cust, property }
}
