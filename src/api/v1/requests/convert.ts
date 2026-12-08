import "server-only"
import { and, eq, isNull, sql } from "drizzle-orm"
import * as s from "@/db/schema"
import { normalizeStreet } from "@/lib/booking/known-address"
import { changedFields } from "@/lib/events/diff"
import { recordEvent, whoOf } from "@/lib/events/record"
import { enqueueGeocode } from "@/lib/geocode"
import { serviceability } from "@/lib/places"
import { LINE_NAMES } from "@/lib/jobs/lines"
import { quoteMoney } from "@/lib/quotes/rules"
import type { Ctx } from "../../core/context"
import { ApiError } from "../../core/errors"
import { today } from "../shared"
import { PLACEHOLDER_ADDRESS, PLACEHOLDER_TOWN } from "../jobs/handlers"
import { insertQuote, loadQuote, taxRuleFor, type QuoteRow } from "../quotes/queries"
import type { RequestRow } from "./queries"
import { loadRequest } from "./queries"

type Town = (typeof s.townEnum.enumValues)[number]

/** The town the work is in: the ZIP decides, else a typed town that is one of the six, else the placeholder the office replaces when they call. */
function townOf(r: Pick<RequestRow, "zip" | "town">): Town {
  const place = serviceability({ town: r.town ?? "", state: "CO", zip: r.zip ?? "" })
  return place.ok ? place.town : PLACEHOLDER_TOWN
}

/** The person as a customer: found by email (any case), else by phone, else made, so a quote has someone to be for. */
async function customerFor(ctx: Ctx, r: RequestRow): Promise<string> {
  const org = ctx.organizationId
  const [byEmail] = r.email ? await ctx.db.select({ id: s.customer.id }).from(s.customer).where(and(eq(s.customer.organizationId, org), sql`lower(${s.customer.email}) = ${r.email.toLowerCase()}`)).orderBy(s.customer.createdAt).limit(1) : []
  if (byEmail) return byEmail.id
  const [byPhone] = r.phone ? await ctx.db.select({ id: s.customer.id }).from(s.customer).where(and(eq(s.customer.organizationId, org), eq(s.customer.phone, r.phone))).orderBy(s.customer.createdAt).limit(1) : []
  if (byPhone) return byPhone.id
  const [made] = await ctx.db.insert(s.customer).values({ organizationId: org, firstName: r.firstName, lastName: r.lastName, email: r.email, phone: r.phone, leadSource: "website" }).returning()
  await recordEvent(ctx.db, { organizationId: org, about: "customer", aboutId: made!.id, customerId: made!.id, kind: "customer.edited", detail: { created: true, changed: changedFields({}, { firstName: made!.firstName, lastName: made!.lastName, email: made!.email, phone: made!.phone, leadSource: made!.leadSource }) }, who: whoOf(ctx), at: ctx.now })
  return made!.id
}

/** The property the work is at: the customer's own property on the same normalized street, else a new one (a placeholder street when the request gave none). */
async function propertyFor(ctx: Ctx, customerId: string, r: RequestRow): Promise<string> {
  const org = ctx.organizationId
  const town = townOf(r)
  const existing = await ctx.db.select().from(s.property).where(and(eq(s.property.customerId, customerId), eq(s.property.organizationId, org)))
  if (r.street) {
    const same = existing.find((p) => normalizeStreet(p.address) === normalizeStreet(r.street!))
    if (same) return same.id
  } else if (existing[0]) return existing[0].id
  const [made] = await ctx.db.insert(s.property).values({ organizationId: org, customerId, address: r.street ?? PLACEHOLDER_ADDRESS, town }).returning({ id: s.property.id })
  if (r.street) await enqueueGeocode(ctx.db, org, made!.id, ctx.now)
  return made!.id
}

/** The one line a quote starts with: the catalogue service's name and price, or the service as the person named it with no price yet. */
async function startingLine(ctx: Ctx, r: RequestRow) {
  const [service] = r.serviceKey ? await ctx.db.select().from(s.service).where(and(eq(s.service.organizationId, ctx.organizationId), eq(s.service.key, r.serviceKey))) : []
  const name = service ? (LINE_NAMES[service.kind] ?? service.name) : (r.serviceName ?? "Quote")
  return { name, description: null, quantity: 1, unitPrice: service?.price ?? 0, taxable: service?.taxable ?? false, serviceKey: service?.key ?? null }
}

/**
 * Starts a quote from a request: the person is added to Customers right now (found by email or phone, else made), the property is found or made, and one Draft quote is made with the
 * service's line. Nothing is sent. The request leaves the Requests list and keeps its words. Done once: the request is claimed first (with the quote's own id), so two presses, or two
 * calls at once, answer the same quote; a call that finds the request claimed but the quote not written finishes it.
 */
export async function startQuoteFromRequest(ctx: Ctx, requestId: string): Promise<QuoteRow> {
  const org = ctx.organizationId
  const request = await loadRequest(ctx, requestId)
  if (request.archivedAt) throw new ApiError("conflict", "This request was archived")
  if (request.becameJobId) throw new ApiError("conflict", "This request already became a job")

  let quoteId = request.becameQuoteId
  if (quoteId) {
    // the request is claimed: another call is making the quote (a second press, a double tap), or one failed partway and this call finishes it, so look for it for a moment first
    for (let i = 0; i < 8; i++) {
      const [made] = await ctx.db.select().from(s.quote).where(and(eq(s.quote.id, quoteId), eq(s.quote.organizationId, org)))
      if (made) return made
      await new Promise((resolve) => setTimeout(resolve, 50))
    }
  } else {
    quoteId = `quote_${crypto.randomUUID()}`
    const [claimed] = await ctx.db.update(s.request).set({ becameQuoteId: quoteId, seenAt: request.seenAt ?? ctx.now, updatedAt: ctx.now }).where(and(eq(s.request.id, request.id), isNull(s.request.becameQuoteId), isNull(s.request.archivedAt))).returning({ id: s.request.id })
    if (!claimed) return startQuoteFromRequest(ctx, requestId)
  }

  const customerId = await customerFor(ctx, request)
  const propertyId = await propertyFor(ctx, customerId, request)
  const line = await startingLine(ctx, request)
  const money = quoteMoney([line], await taxRuleFor(ctx))
  const day = today(ctx)
  const quote = await insertQuote(ctx, Number(day.slice(0, 4)), {
    id: quoteId, customerId, propertyId, requestId: request.id, createdBy: whoOf(ctx), serviceName: request.serviceName ?? line.name, words: request.words,
    lines: [line], ...money, createdOn: day, createdAt: ctx.now, updatedAt: ctx.now,
  })
  await ctx.db.update(s.request).set({ customerId, updatedAt: ctx.now }).where(eq(s.request.id, request.id))
  await recordEvent(ctx.db, { organizationId: org, about: "request", aboutId: request.id, customerId, kind: "request.became-quote", detail: { number: quote.number, quoteId: quote.id }, who: whoOf(ctx), at: ctx.now })
  await recordEvent(ctx.db, { organizationId: org, about: "quote", aboutId: quote.id, customerId, kind: "quote.created", detail: { number: quote.number, requestId: request.id }, who: whoOf(ctx), at: ctx.now })
  if (request.words) await recordEvent(ctx.db, { organizationId: org, about: "quote", aboutId: quote.id, customerId, kind: "note", detail: { text: request.words }, who: whoOf(ctx), at: ctx.now })
  // the Home row of the request is done with: someone acted
  await ctx.db.update(s.adminAlert).set({ resolvedAt: ctx.now }).where(and(eq(s.adminAlert.organizationId, org), eq(s.adminAlert.kind, "quote-request"), eq(s.adminAlert.key, request.id)))
  return (await loadQuote(ctx, quote.id))
}
