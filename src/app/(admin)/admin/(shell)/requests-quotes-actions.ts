"use server"

import { loadSeasonTiming } from "@/lib/settings/server/season-timing"
import "server-only"
import { and, eq } from "drizzle-orm"
import { callApi } from "@/api/core/call"
import { ApiError } from "@/api/core/errors"
import * as s from "@/db/schema"
import { customersCreate } from "@/api/v1/customers/handlers"
import { quotesArchive, quotesChangeService, quotesCreate, quotesMarkApproved, quotesRemind, quotesRevise, quotesSend, quotesSetDeposit, quotesUpdateLines } from "@/api/v1/quotes/handlers"
import { servicePriceFor } from "@/api/v1/visits/office"
import { eventsNote } from "@/api/v1/events/handlers"
import { timelineOf, type TimelineLine } from "@/lib/events/timeline"
import { requestsArchive, requestsCreateJob, requestsMarkSeen, requestsSendQuote } from "@/api/v1/requests/handlers"
import type { ArchiveReasonKey } from "@/lib/admin/requests-quotes"
import { act, nothing, type ActionOutcome } from "./act"

// The server actions of the Request and Quote pages. Each runs one `requests.*` or `quotes.*` handler through `callApi` as the signed-in person and answers `{ ok, data }` or the API's own words
// (see act.ts). Nothing here decides what a press may do: a tech is refused the requests by the API, and sees only the quotes they made. What a press queued (a quote, a reminder, an approval)
// is sent right after the response.

/** Opening a request marks it seen, once. */
export const markRequestSeen = async (id: string): Promise<ActionOutcome> => act((ctx) => nothing(callApi(ctx, requestsMarkSeen, { id })))

/** Send a quote: the person is added to Customers and one Draft quote is made. Answers the quote's id and number and the customer. */
export const startQuote = async (requestId: string): Promise<ActionOutcome<{ id: string; number: string; customerId: string }>> =>
  act(async (ctx) => {
    const q = await callApi(ctx, requestsSendQuote, { id: requestId })
    return { id: q.id, number: q.number, customerId: q.customerId }
  })

/** Create job, for the service chosen in the dialog's "What is this for?" (it must have a set price; left out, the request's own service): the person is added to Customers and one job is made, with no day. Answers the job and the customer; a second press answers the same job. */
export const createJobFromRequest = async (requestId: string, serviceKey?: string): Promise<ActionOutcome<{ jobId: string; customerId: string }>> =>
  act((ctx) => callApi(ctx, requestsCreateJob, { id: requestId, ...(serviceKey ? { serviceKey } : {}) }))

/** A customer typed into the New quote sheet: a name and a street, with a phone and an email when given. */
export interface NewQuoteCustomer {
  firstName: string
  lastName: string
  email?: string
  phone?: string
  property: { address: string; town: "Erie" | "Longmont" | "Louisville" | "Lafayette" | "Firestone" | "Broomfield" }
}

/** New quote: one Draft quote for a customer (one on file, or the one typed, who is added first) and a service (a catalogue key with its plain name, or a name typed by hand). Nothing is sent. */
export const createQuote = async (o: { customerId?: string; propertyId?: string; newCustomer?: NewQuoteCustomer; serviceKey?: string; serviceName: string }): Promise<ActionOutcome<{ id: string; number: string; customerId: string }>> =>
  act(async (ctx) => {
    const customerId = o.customerId ?? (o.newCustomer ? (await callApi(ctx, customersCreate, { ...o.newCustomer, leadSource: "office" })).id : "")
    const q = await callApi(ctx, quotesCreate, { customerId, ...(o.customerId && o.propertyId ? { propertyId: o.propertyId } : {}), serviceName: o.serviceName, ...(o.serviceKey ? { serviceKey: o.serviceKey } : {}) })
    return { id: q.id, number: q.number, customerId: q.customerId }
  })

export const archiveRequest = async (id: string, reason: ArchiveReasonKey): Promise<ActionOutcome> => act((ctx) => nothing(callApi(ctx, requestsArchive, { id, reason })))

export interface LineIn {
  name: string
  description: string | null
  quantity: number
  unitPrice: number
  taxable: boolean
  serviceKey?: string | null
}

/** A Draft quote's lines, replaced. */
export const saveQuoteLines = async (id: string, lines: LineIn[]): Promise<ActionOutcome> => act((ctx) => nothing(callApi(ctx, quotesUpdateLines, { id, lines })))

/** A Draft quote's deposit: whole dollars, a percent of the total, or null for none. */
export const saveQuoteDeposit = async (id: string, deposit: { amount: number } | { percent: number } | null): Promise<ActionOutcome> => act((ctx) => nothing(callApi(ctx, quotesSetDeposit, { id, deposit })))

/**
 * Change service: the service's name on the quote and the line it is priced from, in one press. The line takes the price Settings holds for that service (read by its KEY, for the property's zones, as
 * New job prices it), its tax flag and its key. A service with no set price, or one named by hand (no key), leaves the line unpriced. A service turned off in Settings is refused and nothing changes.
 */
export const changeQuoteService = async (id: string, to: { name: string; key?: string }, lines: LineIn[], at: number): Promise<ActionOutcome> =>
  act(async (ctx) => {
    const [service] = to.key ? await ctx.db.select().from(s.service).where(and(eq(s.service.organizationId, ctx.organizationId), eq(s.service.key, to.key))) : []
    if (to.key && !service?.active) throw new ApiError("invalid", "That service is not offered")
    const quote = await callApi(ctx, quotesChangeService, { id, serviceName: to.name })
    const [yard] = service ? await ctx.db.select({ zones: s.property.zones }).from(s.property).where(and(eq(s.property.id, quote.propertyId), eq(s.property.organizationId, ctx.organizationId))) : []
    const unitPrice = service ? (servicePriceFor(service, yard?.zones ?? null) ?? 0) : 0
    const priced = lines.map((l, i) => (i === at ? { ...l, unitPrice, taxable: service?.taxable ?? false, serviceKey: service?.key ?? null } : l))
    await callApi(ctx, quotesUpdateLines, { id, lines: priced })
    return undefined
  })

/** Send a quote (`tell: false` is "Send without telling"). */
export const sendQuote = async (id: string, tell: boolean): Promise<ActionOutcome> => act((ctx) => nothing(callApi(ctx, quotesSend, { id, tell })))

export const remindQuote = async (id: string): Promise<ActionOutcome> => act((ctx) => nothing(callApi(ctx, quotesRemind, { id })))

/** Revise: the old quote is Replaced and a new Draft is made. Answers the new quote's id and number. */
export const reviseQuote = async (id: string): Promise<ActionOutcome<{ id: string; number: string }>> =>
  act(async (ctx) => {
    const q = await callApi(ctx, quotesRevise, { id })
    return { id: q.id, number: q.number }
  })

/** Mark approved after a call: the job is made, and a deposit handed over (check, cash or Venmo) is recorded on it. Answers the job's id. */
export const markQuoteApproved = async (id: string, tell: boolean, deposit?: { how: "check" | "cash" | "venmo"; reference?: string }): Promise<ActionOutcome<{ jobId: string | null }>> =>
  act(async (ctx) => {
    const q = await callApi(ctx, quotesMarkApproved, { id, tell, ...(deposit ? { deposit } : {}) })
    return { jobId: q.jobId }
  })

export const archiveQuote = async (id: string, reason: ArchiveReasonKey): Promise<ActionOutcome> => act((ctx) => nothing(callApi(ctx, quotesArchive, { id, reason })))

/** The note box on a request or a quote: one `note` event about it (`events.note`), answered as the line the Notes and history block adds. Staff only; never sent. */
export const addRecordNote = async (about: "quote" | "request", id: string, text: string): Promise<ActionOutcome<TimelineLine>> =>
  act(async (ctx) => timelineOf([await callApi(ctx, eventsNote, { about, aboutId: id, text })], [], await loadSeasonTiming(ctx.organizationId, { database: () => ctx.db }))[0]!)
