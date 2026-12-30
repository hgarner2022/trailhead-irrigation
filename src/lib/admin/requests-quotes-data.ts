import { loadSeasonTiming } from "@/lib/settings/server/season-timing"
import "server-only"
import { and, eq, gte, inArray, isNotNull, isNull, sql } from "drizzle-orm"
import { callApi } from "@/api/core/call"
import type { Ctx } from "@/api/core/context"
import { notFound } from "@/api/core/errors"
import * as s from "@/db/schema"
import { customersGet } from "@/api/v1/customers/handlers"
import { eventsList } from "@/api/v1/events/handlers"
import { quotesGet, quotesList } from "@/api/v1/quotes/handlers"
import { requestsGet, requestsList } from "@/api/v1/requests/handlers"
import { servicesList } from "@/api/v1/services/handlers"
import { requestsPhotos } from "@/api/v1/photos/request-handlers"
import type { ApprovedJob, QuoteRecord } from "@/app/(admin)/admin/_screens/design/quotes/quote-model"
import type { JobChoice, ServicePick } from "@/app/(admin)/admin/_screens/design/requests/request-catalogue"
import type { KnownCustomer, RequestData } from "@/app/(admin)/admin/_screens/design/requests/request-model"
import { timelineOf, type TimelineLine } from "@/lib/events/timeline"
import { savedItemsOf, type SavedItem } from "@/app/(admin)/admin/_screens/saved-items"
import { getAdminData } from "./data"
import { serviceItem } from "./service-item"
import { approvedJobOf, jobChoicesOf, knownCustomersOf, quoteRecordOf, requestDataOf, requestPickOf, type QuoteParty } from "./requests-quotes"

// What the Requests and Quotes pages read, through the API as the signed-in person (`callApi`), never around it. A request or a quote that is not the organization's, or a quote a tech did not make, is
// not found, exactly as the handlers say. Everything the screens need to draw comes back in one shape per page.

const NUMBER = /^Q-\d{4}-\d+$/

export interface RequestsListData {
  requests: RequestData[]
  known: KnownCustomer[]
}

/** The Requests list: every request on it (New, Seen, and archived ones) and the customers each is matched against. */
export async function loadRequestsList(ctx: Ctx): Promise<RequestsListData> {
  const [list, data] = await Promise.all([callApi(ctx, requestsList, {}), getAdminData("live")])
  return { requests: list.data.map((r) => requestDataOf(r)), known: knownCustomersOf(data.clients) }
}

export interface RequestPageData {
  request: RequestData
  known: KnownCustomer[]
  timeline: TimelineLine[]
  /** the id of the quote the request became, for the plain page that says so */
  quoteId: string | null
  /** what Create job's "What is this for?" offers: the catalogue's services that are active, each with whether it has a set price (`requests.createJob` decides the same way) */
  jobChoices: JobChoice[]
  /** where that picker starts when the request carries a catalogue service key */
  initialPick?: ServicePick
}

/** One request with its story, the customers it matches, and, once it became a quote, that quote's number. */
export async function loadRequestPage(ctx: Ctx, id: string): Promise<RequestPageData> {
  const r = await callApi(ctx, requestsGet, { id })
  const [events, data, quote, services, photos] = await Promise.all([
    callApi(ctx, eventsList, { about: "request", aboutId: id, limit: 50 }),
    getAdminData("live"),
    r.becameQuoteId ? callApi(ctx, quotesGet, { id: r.becameQuoteId }).catch(() => null) : Promise.resolve(null),
    callApi(ctx, servicesList, {}),
    // the photos the request carries; the page still draws when they cannot be read
    callApi(ctx, requestsPhotos, { id }).catch(() => ({ data: [] })),
  ])
  return { request: requestDataOf(r, { events: events.data, quoteNumber: quote?.number, photos: photos.data }), known: knownCustomersOf(data.clients), timeline: timelineOf(events.data, [], await loadSeasonTiming(ctx.organizationId, { database: () => ctx.db })), quoteId: r.becameQuoteId, jobChoices: jobChoicesOf(services.data), initialPick: requestPickOf(r) }
}

/** What the Quotes list and its reminder dialog read: every quote, and the day each was last reminded. */
export async function loadQuotesList(ctx: Ctx): Promise<{ quotes: QuoteRecord[]; ids: Record<string, string> }> {
  const [list, data] = await Promise.all([callApi(ctx, quotesList, {}), getAdminData("live")])
  const byId = new Map(data.clients.map((c) => [c.id, c]))
  const ids = list.data.filter((q) => q.state === "sent").map((q) => q.id)
  // a reminder goes once a day: the recent reminders of the sent quotes, read from their events (the row decides whether one was today)
  const since = new Date(ctx.now.getTime() - 48 * 3_600_000)
  const reminded = ids.length
    ? await ctx.db.select({ aboutId: s.event.aboutId, at: s.event.at }).from(s.event).where(and(eq(s.event.organizationId, ctx.organizationId), eq(s.event.kind, "quote.reminded"), inArray(s.event.aboutId, ids), gte(s.event.at, since)))
    : []
  const quotes = list.data.map((q) => {
    const c = byId.get(q.customerId)
    const party: QuoteParty = { customerName: q.customerName, first: c?.firstName ?? q.customerName.split(" ")[0] ?? q.customerName, phone: c?.phone ?? "", email: c?.email ?? "", street: q.address, town: c?.town ?? "" }
    return quoteRecordOf(q, party, { events: reminded.filter((e) => e.aboutId === q.id).map((e) => ({ kind: "quote.reminded", at: e.at.toISOString() })) })
  })
  return { quotes, ids: Object.fromEntries(list.data.map((q) => [q.number, q.id])) }
}

export interface QuotePageData {
  /** the real id every action sends */
  id: string
  /** the property the quote is for, whose address the notice adds */
  propertyId: string
  quote: QuoteRecord
  /** the other quotes of a revision, by number */
  others: QuoteRecord[]
  job: ApprovedJob | undefined
  timeline: TimelineLine[]
  /** the services in Settings that Add a line offers, priced for this property's zones; none once the quote is not a Draft */
  savedItems: SavedItem[]
}

/** A quote by its id, or by its number ("Q-2026-0007", as the search and the chips give it). Not found is the API's own refusal. */
export async function resolveQuoteId(ctx: Ctx, idOrNumber: string): Promise<string> {
  if (!NUMBER.test(idOrNumber)) return idOrNumber
  const found = (await callApi(ctx, quotesList, { search: idOrNumber })).data.find((q) => q.number === idOrNumber)
  if (!found) throw notFound("Quote")
  return found.id
}

/** One quote with its customer and place, its story, the quotes it revises or was revised by, and the job it made. */
export async function loadQuotePage(ctx: Ctx, id: string): Promise<QuotePageData> {
  const q = await callApi(ctx, quotesGet, { id })
  const [customer, siblings, events, services] = await Promise.all([
    callApi(ctx, customersGet, { id: q.customerId }),
    callApi(ctx, quotesList, { customerId: q.customerId }),
    callApi(ctx, eventsList, { about: "quote", aboutId: q.id, limit: 50 }),
    q.state === "draft" ? callApi(ctx, servicesList, { active: "true" }) : Promise.resolve({ data: [] }),
  ])
  const own = siblings.data.find((r) => r.id === q.id)
  const property = customer.properties.find((p) => p.id === q.propertyId)
  const party: QuoteParty = {
    customerName: [customer.firstName, customer.lastName].filter(Boolean).join(" "),
    first: customer.firstName,
    phone: customer.phone ?? "",
    email: customer.email ?? "",
    street: own?.address ?? property?.address ?? "",
    town: property?.town ?? "",
  }
  const numbers = new Map(siblings.data.map((r) => [r.id, r.number]))
  const numberOf = (x: string) => numbers.get(x)
  const record = quoteRecordOf(q, party, { numberOf, events: events.data })
  const others = siblings.data.filter((r) => r.id === q.replacesQuoteId || r.id === q.replacedByQuoteId).map((r) => quoteRecordOf(r, party, { numberOf }))
  const made = q.jobId ? customer.jobs.find((j) => j.id === q.jobId) : undefined
  return {
    id: q.id,
    propertyId: q.propertyId,
    quote: record,
    others,
    job: made ? approvedJobOf(record, { id: made.id, total: made.total, status: made.status }) : undefined,
    timeline: timelineOf(events.data, [], await loadSeasonTiming(ctx.organizationId, { database: () => ctx.db })),
    savedItems: savedItemsOf(services.data.map(serviceItem), property?.zones),
  }
}

/**
 * The two counts on the rail and in More: the requests nobody has opened (a tech has none), and the quotes still waiting for an answer (Sent and undecided; a tech's are the ones they made). Two small counts, read for the signed-in person.
 * A failed read shows no count rather than stopping the page.
 */
export async function railCounts(ctx: Ctx, o: { tech: boolean; email: string }): Promise<{ requests: number; quotes: number }> {
  const org = ctx.organizationId
  try {
    // two counts, not two lists of ids: the rail needs only the numbers
    const n = { n: sql<number>`count(*)::int` }
    const [requests, quotes] = await Promise.all([
      o.tech ? Promise.resolve([{ n: 0 }]) : ctx.db.select(n).from(s.request).where(and(eq(s.request.organizationId, org), isNull(s.request.seenAt), isNull(s.request.archivedAt), isNull(s.request.becameQuoteId), isNull(s.request.becameJobId))),
      ctx.db
        .select(n)
        .from(s.quote)
        .where(and(eq(s.quote.organizationId, org), isNotNull(s.quote.sentOn), isNull(s.quote.outcome), isNull(s.quote.replacedByQuoteId), isNull(s.quote.archivedAt), o.tech ? sql`lower(${s.quote.createdBy}) = ${o.email.toLowerCase()}` : undefined)),
    ])
    return { requests: requests[0]?.n ?? 0, quotes: quotes[0]?.n ?? 0 }
  } catch {
    return { requests: 0, quotes: 0 }
  }
}
