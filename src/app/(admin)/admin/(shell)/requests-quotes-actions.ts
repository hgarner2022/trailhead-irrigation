"use server"

import "server-only"
import { and, eq } from "drizzle-orm"
import { callApi } from "@/api/core/call"
import * as s from "@/db/schema"
import { quotesArchive, quotesChangeService, quotesMarkApproved, quotesRemind, quotesRevise, quotesSend, quotesUpdateLines } from "@/api/v1/quotes/handlers"
import { requestsArchive, requestsMarkSeen, requestsSendQuote } from "@/api/v1/requests/handlers"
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

/** Change service: the service's name on the quote and the line it is priced from, in one press. */
export const changeQuoteService = async (id: string, serviceName: string, lines: LineIn[], at: number): Promise<ActionOutcome> =>
  act(async (ctx) => {
    await callApi(ctx, quotesChangeService, { id, serviceName })
    // the service line is priced as the catalogue prices that service: its tax flag and its key come with it
    const [service] = await ctx.db.select({ key: s.service.key, taxable: s.service.taxable }).from(s.service).where(and(eq(s.service.organizationId, ctx.organizationId), eq(s.service.name, serviceName)))
    const priced = lines.map((l, i) => (i === at ? { ...l, taxable: service?.taxable ?? false, serviceKey: service?.key ?? null } : l))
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

/** Mark approved after a call: the job is made. Answers the job's id. */
export const markQuoteApproved = async (id: string, tell: boolean): Promise<ActionOutcome<{ jobId: string | null }>> =>
  act(async (ctx) => {
    const q = await callApi(ctx, quotesMarkApproved, { id, tell })
    return { jobId: q.jobId }
  })

export const archiveQuote = async (id: string, reason: ArchiveReasonKey): Promise<ActionOutcome> => act((ctx) => nothing(callApi(ctx, quotesArchive, { id, reason })))
