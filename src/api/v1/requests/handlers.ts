import "server-only"
import { and, desc, eq, isNull } from "drizzle-orm"
import { z } from "zod"
import * as s from "@/db/schema"
import { recordEvent, whoOf } from "@/lib/events/record"
import { requestOnList, requestStateOf } from "@/lib/quotes/rules"
import { ApiError } from "../../core/errors"
import { defineHandler } from "../../core/handler"
import { hashRequest, withIdempotency } from "../../core/idempotency"
import { assertBookingOpen } from "@/lib/booking/server/flag"
import { idInput } from "../shared"
import { QuoteOut } from "../quotes/schemas"
import { quoteOut } from "../quotes/queries"
import { createRequest } from "./create"
import { startJobFromRequest, startQuoteFromRequest } from "./convert"
import { loadRequest, requestOut, type RequestRow } from "./queries"
import { ArchiveReason, RequestOut, requestCreateInput, requestCreated } from "./schemas"

/** The request's Home row is done with once someone has opened it, made a quote of it or archived it. */
export const resolveRequestAlert = (ctx: Parameters<typeof requestOut>[0], requestId: string) =>
  ctx.db.update(s.adminAlert).set({ resolvedAt: ctx.now }).where(and(eq(s.adminAlert.organizationId, ctx.organizationId), eq(s.adminAlert.kind, "quote-request"), eq(s.adminAlert.key, requestId), isNull(s.adminAlert.resolvedAt)))

export const requestsCreate = defineHandler({
  name: "requests.create",
  tech: "deny",
  method: "POST",
  path: "/requests",
  scope: "write",
  checkout: true,
  status: 201,
  summary:
    "Save a request: a message from someone who is not yet a customer (the website's contact form, the booking form's quote path and its no-day-open Season Pass, an agent). It is kept exactly as sent and held outside Customers, Jobs and the schedule until a person acts: no customer, job or visit is made, and nothing is sent to the person. The office gets one Home row and one email. A phone or an email is needed. The anonymous caller is also held to a mail server for the email and to three requests per email and three per address an hour; it learns only the new request's id and can never read one back. With `clientKey` (the booking form's key) a repeat call answers the request already made; a request from the booking form (`source: booking-quote`) is refused to the anonymous caller while the booking form is off.",
  input: requestCreateInput,
  output: requestCreated,
  async run(ctx, input) {
    // The booking form's requests are held to its flag (the contact form's are not); with the booking's key a double press makes one request.
    if (input.source === "booking-quote") assertBookingOpen(ctx)
    const make = async () => ({ id: (await createRequest(ctx, input)).id, received: true as const })
    return input.clientKey ? withIdempotency(ctx.db, ctx.organizationId, ctx.principal.id, `booking:${input.clientKey}`, hashRequest("requests.create", input), make) : make()
  },
})

export const requestsList = defineHandler({
  name: "requests.list",
  tech: "deny",
  method: "GET",
  path: "/requests",
  scope: "read",
  summary: "The requests on the Requests list, newest first: New and Seen ones, and archived ones. A request that became a quote leaves the list (the quote holds its words) unless that quote was archived, which brings it back as archived. Filter by `state`.",
  input: z.object({ state: z.enum(["new", "seen", "archived"]).optional() }),
  output: z.object({ data: z.array(RequestOut) }),
  async run(ctx, input) {
    const rows = await ctx.db.select().from(s.request).where(eq(s.request.organizationId, ctx.organizationId)).orderBy(desc(s.request.receivedAt), desc(s.request.id))
    return { data: rows.filter((r) => requestOnList(r) && (!input.state || requestStateOf(r) === input.state)).slice(0, 500).map((r) => requestOut(ctx, r)) }
  },
})

export const requestsGet = defineHandler({
  name: "requests.get",
  tech: "deny",
  method: "GET",
  path: "/requests/{id}",
  scope: "read",
  summary: "One request with what the person wrote. The phone and email go only to a key or person that may write.",
  input: idInput,
  output: RequestOut,
  async run(ctx, input) {
    return requestOut(ctx, await loadRequest(ctx, input.id))
  },
})

export const requestsMarkSeen = defineHandler({
  name: "requests.markSeen",
  tech: "deny",
  method: "POST",
  path: "/requests/{id}/seen",
  scope: "write",
  summary: "Mark a request seen (it reads New until someone opens it). Done once: a second call changes nothing and writes no second event.",
  input: idInput,
  output: RequestOut,
  async run(ctx, input) {
    const row = await loadRequest(ctx, input.id)
    if (row.seenAt) return requestOut(ctx, row)
    const [seen] = await ctx.db.update(s.request).set({ seenAt: ctx.now, updatedAt: ctx.now }).where(and(eq(s.request.id, row.id), isNull(s.request.seenAt))).returning()
    if (seen) await recordEvent(ctx.db, { organizationId: ctx.organizationId, about: "request", aboutId: row.id, kind: "request.seen", who: whoOf(ctx), at: ctx.now })
    await resolveRequestAlert(ctx, row.id)
    return requestOut(ctx, seen ?? (await loadRequest(ctx, input.id)))
  },
})

export const requestsSendQuote = defineHandler({
  name: "requests.sendQuote",
  tech: "deny",
  method: "POST",
  path: "/requests/{id}/quote",
  scope: "write",
  status: 201,
  summary:
    "Start a quote from a request: the person is added to Customers right now (found by email or phone, else made), the property is found or made, and one Draft quote is made with the service's line. Nothing is sent to the customer; the quote is priced and sent from `quotes.send`. The request leaves the Requests list and keeps its words. Called twice for one request it answers the same quote. An archived request, or one that became a job, is refused.",
  input: idInput,
  output: QuoteOut,
  async run(ctx, input) {
    const quote = await startQuoteFromRequest(ctx, input.id)
    return quoteOut(ctx, quote)
  },
})

export const requestsCreateJob = defineHandler({
  name: "requests.createJob",
  tech: "deny",
  method: "POST",
  path: "/requests/{id}/job",
  scope: "write",
  status: 201,
  summary:
    "Make a job of a request, for a catalogue service with a set price: the person is added to Customers right now (found by email or phone, else made), the property is found or made, and one job is made as the office's own (sold today, one Unscheduled visit, the service's line at its price). Nothing is sent to the customer: a visit with no day sends nothing. The request leaves the Requests list and its words are a note on the job. Called twice for one request it answers the same job. `serviceKey` is the service the office chose for it (an active catalogue service; for one sold by zone band, one of its bands); left out, the request's own service is used. A service with no set price (or a request that named none, with none chosen) is refused: use `requests.sendQuote`. An archived request, or one that became a quote, is refused.",
  input: z.object({ id: idInput.shape.id, serviceKey: z.string().min(1).max(60).optional().describe("The active catalogue service the job is for (`services.list`), when the office chose one; left out, the request's own.") }),
  output: z.object({ jobId: idInput.shape.id, customerId: idInput.shape.id }),
  async run(ctx, input) {
    return startJobFromRequest(ctx, input.id, input.serviceKey)
  },
})

export const requestsArchive = defineHandler({
  name: "requests.archive",
  tech: "deny",
  method: "POST",
  path: "/requests/{id}/archive",
  scope: "write",
  summary: "Archive a request with a reason (spam, question-answered, not-a-fit, duplicate or no-answer). A request that became a quote is archived by archiving the quote. Archiving again with the same reason changes nothing.",
  input: z.object({ id: idInput.shape.id, reason: ArchiveReason }),
  output: RequestOut,
  async run(ctx, input) {
    const row: RequestRow = await loadRequest(ctx, input.id)
    if (row.archivedAt) return requestOut(ctx, row)
    if (row.becameQuoteId) throw new ApiError("conflict", "This request became a quote. Archive the quote instead.")
    if (row.becameJobId) throw new ApiError("conflict", "This request already became a job")
    const [archived] = await ctx.db.update(s.request).set({ archivedAt: ctx.now, archiveReason: input.reason, seenAt: row.seenAt ?? ctx.now, updatedAt: ctx.now }).where(and(eq(s.request.id, row.id), isNull(s.request.archivedAt), isNull(s.request.becameQuoteId))).returning()
    if (!archived) return requestOut(ctx, await loadRequest(ctx, input.id))
    await recordEvent(ctx.db, { organizationId: ctx.organizationId, about: "request", aboutId: row.id, kind: "request.archived", detail: { reason: input.reason }, who: whoOf(ctx), at: ctx.now })
    await resolveRequestAlert(ctx, row.id)
    return requestOut(ctx, archived)
  },
})
