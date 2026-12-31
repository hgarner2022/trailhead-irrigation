import "server-only"
import { splitTypedAddress } from "@/lib/places/typed-address"
import { and, eq, isNull, sql } from "drizzle-orm"
import * as s from "@/db/schema"
import { normalizeStreet } from "@/lib/booking/known-address"
import { changedFields } from "@/lib/events/diff"
import { recordEvent, whoOf } from "@/lib/events/record"
import { enqueueGeocode } from "@/lib/geocode"
import { serviceability } from "@/lib/places"
import type { ServiceArea } from "@/lib/settings/service-area"
import { loadServiceArea } from "@/lib/settings/server/service-area"
import { bringBackForNewWork } from "@/lib/customers/bring-back"
import { KIND_MINUTES, type OfficeKind } from "@/lib/admin/visit-defaults"
import { lineNameOf, withoutBand } from "@/lib/jobs/lines"
import { insertLines } from "@/lib/jobs/write-lines"
import { quoteMoney } from "@/lib/quotes/rules"
import type { Ctx } from "../../core/context"
import { ApiError } from "../../core/errors"
import { today } from "../shared"
import { PLACEHOLDER_ADDRESS, PLACEHOLDER_TOWN } from "../jobs/handlers"
import { recordChange } from "../passes/queries"
import { insertQuote, loadQuote, taxRuleFor, type QuoteRow } from "../quotes/queries"
import { servicePriceFor } from "../visits/office"
import { propertiesOfCustomer } from "../properties/queries"
import type { RequestRow } from "./queries"
import { loadRequest } from "./queries"

type Town = (typeof s.townEnum.enumValues)[number]

/** The town the work is in: the ZIP decides, else a typed town that is one of the six, else the placeholder the office replaces when they call. */
function townOf(r: Pick<RequestRow, "zip" | "town">, area: ServiceArea): Town {
  const place = serviceability({ town: r.town ?? "", state: "CO", zip: r.zip ?? "" }, area)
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
async function propertyFor(ctx: Ctx, customerId: string, request: RequestRow): Promise<string> {
  const org = ctx.organizationId
  const area = await loadServiceArea(ctx.db, org)
  // a request kept before its address was read apart still has the town and ZIP in the street
  const r = request.street && !request.town && !request.zip ? { ...request, ...splitTypedAddress(request.street, area) } : request
  const town = townOf(r, area)
  const existing = await propertiesOfCustomer(ctx, customerId)
  if (r.street) {
    const same = existing.find((p) => normalizeStreet(p.address) === normalizeStreet(r.street!) && (town === PLACEHOLDER_TOWN || !(r.town || r.zip) || p.town === town))
    if (same) return same.id
  } else if (existing[0]) return existing[0].id
  const [made] = await ctx.db.insert(s.property).values({ organizationId: org, customerId, address: r.street ?? PLACEHOLDER_ADDRESS, town }).returning({ id: s.property.id })
  if (r.street) await enqueueGeocode(ctx.db, org, made!.id, ctx.now)
  return made!.id
}

/** The one line a quote starts with: the catalogue service's name and its price for the yard's zones, or the service as the person named it with no price yet. */
async function startingLine(ctx: Ctx, r: RequestRow, propertyId: string) {
  const [service] = r.serviceKey ? await ctx.db.select().from(s.service).where(and(eq(s.service.organizationId, ctx.organizationId), eq(s.service.key, r.serviceKey))) : []
  const [yard] = service ? await ctx.db.select({ zones: s.property.zones }).from(s.property).where(eq(s.property.id, propertyId)) : []
  const name = service ? lineNameOf(service) : (r.serviceName ?? "Quote")
  return { name, description: null, quantity: 1, unitPrice: (service ? servicePriceFor(service, yard?.zones ?? null) : undefined) ?? 0, taxable: service?.taxable ?? false, serviceKey: service?.key ?? null }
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
  const line = await startingLine(ctx, request, propertyId)
  const money = quoteMoney([line], await taxRuleFor(ctx))
  const day = today(ctx)
  const quote = await insertQuote(ctx, Number(day.slice(0, 4)), {
    id: quoteId, customerId, propertyId, requestId: request.id, createdBy: whoOf(ctx), serviceName: request.serviceName ? withoutBand(request.serviceName) : line.name, words: request.words,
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

/** The words a request with no set price answers Create job with (the convert sheet's own line). */
export const NEEDS_A_PRICE = "Needs a price. Use Send a quote."

/** The catalogue service a request can become a job for at once: the one it asked for, when it is offered and has a set price. A service with no price, or a request that named none, is quoted first. */
export async function jobServiceOf(ctx: Ctx, r: Pick<RequestRow, "serviceKey">): Promise<typeof s.service.$inferSelect | null> {
  if (!r.serviceKey) return null
  const [service] = await ctx.db.select().from(s.service).where(and(eq(s.service.organizationId, ctx.organizationId), eq(s.service.key, r.serviceKey)))
  return service && service.active && service.price !== null ? service : null
}

/** The service the job is for: the one the office chose in "What is this for?" (an active catalogue service with a set price), else the request's own. */
async function serviceForJob(ctx: Ctx, request: RequestRow, chosenKey: string | undefined): Promise<typeof s.service.$inferSelect> {
  if (chosenKey) {
    const [chosen] = await ctx.db.select().from(s.service).where(and(eq(s.service.organizationId, ctx.organizationId), eq(s.service.key, chosenKey)))
    // the sentence every call that takes a service key answers with
    if (!chosen || !chosen.active) throw new ApiError("invalid", "That service is not offered", [{ path: "serviceKey", message: "No active service has that key" }])
    if (chosen.price === null) throw new ApiError("unprocessable", NEEDS_A_PRICE)
    return chosen
  }
  const service = await jobServiceOf(ctx, request)
  if (!service) throw new ApiError("unprocessable", NEEDS_A_PRICE)
  return service
}

/**
 * Makes a job of a request, for a service with a set price (Hannah, Dec 8 2026; the request's own service, or the one the office chose in the dialog's "What is this for?"): the person is added to Customers right now (found by email or phone, else made), the property is found or
 * made, and one job is made the way the office's New job makes one with no day: sold today, one Unscheduled visit, the service's line on it at the service's price. Nothing is sent (a visit
 * with no day sends nothing). The request leaves the Requests list and its words are a note on the job. Done once: the request is claimed first with the job's own id, so two presses, or two
 * calls at once, answer the same job; a call that finds the request claimed but the job not written finishes it.
 */
export async function startJobFromRequest(ctx: Ctx, requestId: string, chosenKey?: string): Promise<{ jobId: string; customerId: string }> {
  const org = ctx.organizationId
  const request = await loadRequest(ctx, requestId)
  if (request.archivedAt) throw new ApiError("conflict", "This request was archived")
  if (request.becameQuoteId) throw new ApiError("conflict", "This request already became a quote")

  let jobId = request.becameJobId
  if (jobId) {
    // the request is claimed: another call is making the job (a second press), or one failed partway and this call finishes it, so look for it for a moment first
    for (let i = 0; i < 8; i++) {
      const [made] = await ctx.db.select({ id: s.job.id, customerId: s.job.customerId }).from(s.job).where(and(eq(s.job.id, jobId), eq(s.job.organizationId, org)))
      if (made) return { jobId: made.id, customerId: made.customerId }
      await new Promise((resolve) => setTimeout(resolve, 50))
    }
  }
  // the price is checked before anything is claimed or made, so a refused request leaves nothing behind
  const service = await serviceForJob(ctx, request, chosenKey)
  if (!jobId) {
    jobId = crypto.randomUUID()
    const [claimed] = await ctx.db.update(s.request).set({ becameJobId: jobId, seenAt: request.seenAt ?? ctx.now, updatedAt: ctx.now }).where(and(eq(s.request.id, request.id), isNull(s.request.becameJobId), isNull(s.request.becameQuoteId), isNull(s.request.archivedAt))).returning({ id: s.request.id })
    if (!claimed) return startJobFromRequest(ctx, requestId, chosenKey)
  }

  const customerId = await customerFor(ctx, request)
  const propertyId = await propertyFor(ctx, customerId, request)
  const [job] = await ctx.db.insert(s.job).values({ id: jobId, organizationId: org, customerId, propertyId, source: "office", soldOn: today(ctx), createdAt: ctx.now }).onConflictDoNothing().returning({ id: s.job.id })
  if (!job) {
    // a call at the same moment wrote the job: it is the same answer
    const [made] = await ctx.db.select({ id: s.job.id, customerId: s.job.customerId }).from(s.job).where(and(eq(s.job.id, jobId), eq(s.job.organizationId, org)))
    return { jobId, customerId: made?.customerId ?? customerId }
  }
  await bringBackForNewWork(ctx.db, { organizationId: org, customerId, who: whoOf(ctx), now: ctx.now })
  const [yard] = await ctx.db.select({ zones: s.property.zones }).from(s.property).where(eq(s.property.id, propertyId))
  const [visit] = await ctx.db
    .insert(s.visit)
    .values({ organizationId: org, jobId, customerId, propertyId, kind: service.kind, status: "unscheduled", durationMinutes: service.slotMinutes ?? KIND_MINUTES[service.kind as OfficeKind] ?? 60 })
    .returning({ id: s.visit.id })
  const name = lineNameOf(service)
  await insertLines(ctx.db, { organizationId: org, jobId, now: ctx.now }, [{ name, description: service.description, quantity: 1, unitPrice: servicePriceFor(service, yard?.zones ?? null) ?? 0, taxable: service.taxable, serviceKey: service.key, visitId: visit!.id }])
  await ctx.db.update(s.request).set({ customerId, updatedAt: ctx.now }).where(eq(s.request.id, request.id))
  // the job's own first line of history, as every job the office adds has (it is also what lets its maker see it)
  await recordChange(ctx, { customerId, jobId, visitId: visit!.id, kind: "visit-created", detail: { job: jobId, source: "office", name, kind: service.kind, day: null, requestId: request.id } })
  await recordEvent(ctx.db, { organizationId: org, about: "request", aboutId: request.id, customerId, jobId, kind: "request.became-job", detail: { jobId }, who: whoOf(ctx), at: ctx.now })
  if (request.words) await recordEvent(ctx.db, { organizationId: org, about: "job", aboutId: jobId, customerId, jobId, visitId: visit!.id, kind: "note", detail: { text: request.words }, who: whoOf(ctx), at: ctx.now })
  // the Home row of the request is done with: someone acted
  await ctx.db.update(s.adminAlert).set({ resolvedAt: ctx.now }).where(and(eq(s.adminAlert.organizationId, org), eq(s.adminAlert.kind, "quote-request"), eq(s.adminAlert.key, request.id)))
  return { jobId, customerId }
}
