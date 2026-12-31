import "server-only"
import { customerStreet } from "@/lib/admin/address-needed"
import { and, desc, eq, isNull, sql } from "drizzle-orm"
import { z } from "zod"
import * as s from "@/db/schema"
import { recordEvent, whoOf } from "@/lib/events/record"
import { maskEmail } from "@/lib/auth/mask-email"
import { canQuote, depositProblem, quoteMoney, quoteStateOf } from "@/lib/quotes/rules"
import { getStripe } from "@/lib/stripe/client"
import { ApiError, notFound } from "../../core/errors"
import { defineHandler } from "../../core/handler"
import { Id, idInput, today } from "../shared"
import { expireCheckoutSession } from "../invoices/cancel"
import { recordOfficePayment } from "../payments/record"
import { resolveRequestAlert } from "../requests/handlers"
import { ArchiveReason } from "../requests/schemas"
import { canSee, isTech, ownProperties } from "../visible"
import { servicePriceFor } from "../visits/office"
import { propertiesOfCustomer } from "../properties/queries"
import { approveQuote, declineQuote } from "./approve"
import { depositReceipt, settleQuoteDeposit, startQuoteDeposit } from "./deposit"
import { depositPaidOf, insertQuote, loadQuote, quoteOut, quoteOutPaid, taxRuleFor, type QuoteRow } from "./queries"
import { QuoteDepositIn, QuoteLineIn, QuoteOut, QuoteViewOut, type QuoteViewOutType } from "./schemas"
import { peopleOf, remindQuote, sendQuote } from "./send"

const lineRow = (l: z.infer<typeof QuoteLineIn>) => ({ name: l.name, description: l.description ?? null, quantity: l.quantity, unitPrice: l.unitPrice, taxable: l.taxable, ...(l.serviceKey ? { serviceKey: l.serviceKey } : {}) })

/** A quote's lines or service change only while it is a Draft: the one update a Draft passes, so an edit racing a send loses and the sent lines never change. */
const draftOnly = (ctx: { organizationId: string }, id: string) => and(eq(s.quote.id, id), eq(s.quote.organizationId, ctx.organizationId), isNull(s.quote.sentOn), isNull(s.quote.archivedAt))

export const quotesCreate = defineHandler({
  name: "quotes.create",
  tech: { refs: (i) => [["customer", i.customerId], ["property", i.propertyId]] },
  method: "POST",
  path: "/quotes",
  scope: "write",
  status: 201,
  summary:
    "Make a Draft quote by hand for an existing customer: a catalogue service (its line, with the service's price and tax flag; a `serviceName` given with it is the name the quote and the line carry, so a service sold by zone band reads by its plain name) or a service named by hand with one unpriced line. Where the work is: one of the customer's properties, else their newest. It takes the next number of the year (Q-2027-0007). Nothing is sent. A tech may make one for a customer they see and then sees only the quotes they made.",
  input: z.object({
    customerId: Id,
    propertyId: Id.optional(),
    serviceKey: z.string().min(1).max(60).optional().describe("A catalogue service (`services.list`)."),
    serviceName: z.string().trim().min(1).max(120).optional().describe("The service named by hand, when no catalogue service fits."),
    words: z.string().trim().max(2000).optional().describe("What the customer asked."),
  }),
  output: QuoteOut,
  async run(ctx, input) {
    const org = ctx.organizationId
    if (!input.serviceKey && !input.serviceName) throw new ApiError("invalid", "Give a serviceKey or a serviceName", [{ path: "serviceKey", message: "A service is needed" }])
    const [customer] = await ctx.db.select({ id: s.customer.id }).from(s.customer).where(and(eq(s.customer.id, input.customerId), eq(s.customer.organizationId, org)))
    if (!customer || !canSee(ctx, "customer", customer.id)) throw notFound("Customer")
    const every = await propertiesOfCustomer(ctx, customer.id)
    const properties = ownProperties(ctx, every)
    const property = input.propertyId ? properties.find((p) => p.id === input.propertyId) : properties[0]
    if (input.propertyId && !property) throw new ApiError("unprocessable", "That property does not belong to this customer")
    if (!property) throw new ApiError("unprocessable", "This customer has no property to quote for yet")
    const [service] = input.serviceKey ? await ctx.db.select().from(s.service).where(and(eq(s.service.organizationId, org), eq(s.service.key, input.serviceKey))) : []
    if (input.serviceKey && (!service || !service.active)) throw new ApiError("invalid", "That service is not offered", [{ path: "serviceKey", message: "No active service has that key" }])
    const name = input.serviceName ?? service!.name
    const line = { name, description: null, quantity: 1, unitPrice: (service ? servicePriceFor(service, property.zones) : undefined) ?? 0, taxable: service?.taxable ?? false, ...(service ? { serviceKey: service.key } : {}) }
    const day = today(ctx)
    const quote = await insertQuote(ctx, Number(day.slice(0, 4)), {
      customerId: customer.id, propertyId: property.id, createdBy: whoOf(ctx), serviceName: name, words: input.words ?? null,
      lines: [line], ...quoteMoney([line], await taxRuleFor(ctx)), createdOn: day, createdAt: ctx.now, updatedAt: ctx.now,
    })
    await recordEvent(ctx.db, { organizationId: org, about: "quote", aboutId: quote.id, customerId: customer.id, kind: "quote.created", detail: { number: quote.number }, who: whoOf(ctx), at: ctx.now })
    return quoteOut(ctx, quote)
  },
})

export const quotesCreateFromJob = defineHandler({
  name: "quotes.createFromJob",
  tech: "deny",
  method: "POST",
  path: "/quotes/from-job",
  scope: "write",
  status: 201,
  summary:
    "Make the one Draft quote for a job that already exists and is still waiting for a quote (the old way of asking, `jobs.create` with `needsQuote`): the job's live lines are copied, the customer and property carried, and the job is attached. When the customer approves, the job is the one that becomes sold (its unpriced lines are replaced by the quote's priced ones), and no second job is made. Called again for the same job it answers the same quote. A job that was sold, canceled or never waited for a quote is refused.",
  input: z.object({ jobId: Id }),
  output: QuoteOut,
  async run(ctx, input) {
    const org = ctx.organizationId
    // a revision keeps the job, so the quote to open is the one nothing replaced
    const [existing] = await ctx.db.select().from(s.quote).where(and(eq(s.quote.organizationId, org), eq(s.quote.jobId, input.jobId))).orderBy(sql`${s.quote.replacedByQuoteId} is not null`)
    if (existing) return quoteOut(ctx, existing)
    const [job] = await ctx.db.select().from(s.job).where(and(eq(s.job.id, input.jobId), eq(s.job.organizationId, org)))
    if (!job) throw notFound("Job")
    if (job.cancelledAt) throw new ApiError("conflict", "This job was canceled")
    if (job.soldOn || job.season !== null) throw new ApiError("conflict", "This job was already sold, so it needs no quote")
    const lines = await ctx.db
      .select({ name: s.lineItem.name, description: s.lineItem.description, quantity: s.lineItem.quantity, unitPrice: s.lineItem.unitPrice, taxable: s.lineItem.taxable, serviceKey: s.service.key })
      .from(s.lineItem)
      .leftJoin(s.service, eq(s.service.id, s.lineItem.serviceId))
      .where(and(eq(s.lineItem.jobId, job.id), eq(s.lineItem.organizationId, org), isNull(s.lineItem.cancelledAt)))
      .orderBy(s.lineItem.createdAt, s.lineItem.id)
    if (lines.length === 0) throw new ApiError("unprocessable", "This job has no lines to quote")
    const rows = lines.map((l) => ({ name: l.name, description: l.description, quantity: l.quantity, unitPrice: l.unitPrice, taxable: l.taxable, ...(l.serviceKey ? { serviceKey: l.serviceKey } : {}) }))
    const day = today(ctx)
    const quote = await insertQuote(ctx, Number(day.slice(0, 4)), {
      customerId: job.customerId, propertyId: job.propertyId, jobId: job.id, createdBy: whoOf(ctx), serviceName: rows[0]!.name, words: null,
      lines: rows, ...quoteMoney(rows, await taxRuleFor(ctx)), createdOn: day, createdAt: ctx.now, updatedAt: ctx.now,
    })
    await recordEvent(ctx.db, { organizationId: org, about: "quote", aboutId: quote.id, customerId: quote.customerId, jobId: job.id, kind: "quote.created", detail: { number: quote.number, fromJob: true }, who: whoOf(ctx), at: ctx.now })
    return quoteOut(ctx, quote)
  },
})

const QuoteListItem = QuoteOut.extend({ customerName: z.string(), address: z.string().describe("The street the quote is for.") })

export const quotesList = defineHandler({
  name: "quotes.list",
  tech: "filtered",
  method: "GET",
  path: "/quotes",
  scope: "read",
  summary: "List quotes, newest first, each with its customer's name and street. Filter by customer, by request, by state (draft, sent, approved, declined, replaced, archived), or search by number (Q-2027-0005 or just 0005), customer name or street. A tech sees only the quotes they made.",
  input: z.object({ customerId: Id.optional(), requestId: Id.optional(), state: z.enum(["draft", "sent", "approved", "declined", "replaced", "archived"]).optional(), search: z.string().trim().min(1).max(100).optional() }),
  output: z.object({ data: z.array(QuoteListItem) }),
  async run(ctx, input) {
    const org = ctx.organizationId
    const email = ctx.principal.kind === "person" ? ctx.principal.email.toLowerCase() : ""
    const rows = await ctx.db
      .select({ quote: s.quote, firstName: s.customer.firstName, lastName: s.customer.lastName, address: s.property.address })
      .from(s.quote)
      .innerJoin(s.customer, eq(s.customer.id, s.quote.customerId))
      .innerJoin(s.property, eq(s.property.id, s.quote.propertyId))
      .where(and(eq(s.quote.organizationId, org), input.customerId ? eq(s.quote.customerId, input.customerId) : undefined, input.requestId ? eq(s.quote.requestId, input.requestId) : undefined, isTech(ctx) ? sql`lower(${s.quote.createdBy}) = ${email}` : undefined))
      .orderBy(desc(s.quote.createdAt), desc(s.quote.id))
      .limit(500)
    const words = (input.search ?? "").toLowerCase().split(/\s+/).filter(Boolean)
    const paid = await depositPaidOf(ctx, rows.map((r) => r.quote))
    const data = rows
      .filter((r) => (!input.state || quoteStateOf(r.quote) === input.state) && words.every((w) => `${r.quote.number} ${r.firstName} ${r.lastName ?? ""} ${r.address} ${r.quote.serviceName}`.toLowerCase().includes(w)))
      .map((r) => ({ ...quoteOut(ctx, r.quote, paid), customerName: [r.firstName, r.lastName].filter(Boolean).join(" "), address: r.address }))
    return { data }
  },
})

export const quotesGet = defineHandler({
  name: "quotes.get",
  tech: { refs: (i) => [["quote", i.id]] },
  method: "GET",
  path: "/quotes/{id}",
  scope: "read",
  summary: "One quote with its lines, what they come to, its deposit (and how it was paid, once it was), every date and id its state is read from, and (once sent, for a key or person that may write) the customer's quote link.",
  input: idInput,
  output: QuoteOut,
  async run(ctx, input) {
    return quoteOutPaid(ctx, await loadQuote(ctx, input.id))
  },
})

export const quotesUpdateLines = defineHandler({
  name: "quotes.updateLines",
  tech: { refs: (i) => [["quote", i.id]] },
  method: "PATCH",
  path: "/quotes/{id}/lines",
  scope: "write",
  summary: "Replace a Draft quote's lines (one to thirty) and read what they come to again. Only a Draft changes: a sent quote's lines are fixed, and to change them you revise it.",
  input: z.object({ id: Id, lines: z.array(QuoteLineIn).min(1).max(30) }),
  output: QuoteOut,
  async run(ctx, input) {
    const quote = await loadQuote(ctx, input.id)
    if (!canQuote(quoteStateOf(quote), "edit")) throw new ApiError("conflict", "Only a draft quote can be changed. Revise it instead.")
    const lines = input.lines.map(lineRow)
    const [updated] = await ctx.db.update(s.quote).set({ lines, ...quoteMoney(lines, await taxRuleFor(ctx)), updatedAt: ctx.now }).where(draftOnly(ctx, quote.id)).returning()
    if (!updated) throw new ApiError("conflict", "This quote was sent a moment ago. Revise it instead.")
    return quoteOut(ctx, updated)
  },
})

export const quotesSetDeposit = defineHandler({
  name: "quotes.setDeposit",
  tech: { refs: (i) => [["quote", i.id]] },
  method: "PATCH",
  path: "/quotes/{id}/deposit",
  scope: "write",
  summary:
    "Set, change or take away a Draft quote's deposit: whole dollars (`{ amount }`), a percent of the total (`{ percent }`, read against the lines as they are and fixed as whole dollars when the quote is sent), or `null` for none (the default). A deposit is more than $0 and never above the quote's total. Only a Draft changes: a sent quote's deposit is fixed with its lines, and to change it you revise the quote.",
  input: z.object({ id: Id, deposit: QuoteDepositIn.nullable() }),
  output: QuoteOut,
  async run(ctx, input) {
    const quote = await loadQuote(ctx, input.id)
    if (!canQuote(quoteStateOf(quote), "edit")) throw new ApiError("conflict", "Only a draft quote can be changed. Revise it instead.")
    const next = input.deposit === null ? { depositAmount: null, depositPercent: null } : "amount" in input.deposit ? { depositAmount: input.deposit.amount, depositPercent: null } : { depositAmount: null, depositPercent: input.deposit.percent }
    const problem = depositProblem(quoteMoney(quote.lines, await taxRuleFor(ctx)).total, next)
    if (problem) throw new ApiError("unprocessable", problem, [{ path: "deposit", message: problem }])
    const [updated] = await ctx.db.update(s.quote).set({ ...next, updatedAt: ctx.now }).where(draftOnly(ctx, quote.id)).returning()
    if (!updated) throw new ApiError("conflict", "This quote was sent a moment ago. Revise it instead.")
    return quoteOut(ctx, updated)
  },
})

export const quotesChangeService = defineHandler({
  name: "quotes.changeService",
  tech: { refs: (i) => [["quote", i.id]] },
  method: "PATCH",
  path: "/quotes/{id}/service",
  scope: "write",
  summary: "Change the service a Draft quote is for (the name its page and messages use). Only a Draft that is not a revision of an earlier quote changes.",
  input: z.object({ id: Id, serviceName: z.string().trim().min(1).max(120) }),
  output: QuoteOut,
  async run(ctx, input) {
    const quote = await loadQuote(ctx, input.id)
    if (!canQuote(quoteStateOf(quote), "edit")) throw new ApiError("conflict", "Only a draft quote can be changed.")
    if (quote.replacesQuoteId) throw new ApiError("conflict", "A revision keeps the service of the quote it replaces.")
    const [updated] = await ctx.db.update(s.quote).set({ serviceName: input.serviceName, updatedAt: ctx.now }).where(draftOnly(ctx, quote.id)).returning()
    if (!updated) throw new ApiError("conflict", "This quote was sent a moment ago.")
    return quoteOut(ctx, updated)
  },
})

export const quotesSend = defineHandler({
  name: "quotes.send",
  tech: { refs: (i) => [["quote", i.id]] },
  method: "POST",
  path: "/quotes/{id}/send",
  scope: "write",
  summary:
    "Send a Draft quote. At least one line must have a price. The lines and what they come to (the tax from Settings › Billing, per line) are fixed as they are now, the deposit (when one was set) is fixed as whole dollars against that total and refused when it is above it, the quote is sent today, and one message with the signed quote link goes to the customer (a text when they have a mobile, an email otherwise; the queue's consent, practice-mode and paused-number rules apply). With `tell: false` (\"Send without telling\") nothing is sent and the link is for the office to hand over. A customer with no mobile or email is refused. A quote already sent is refused.",
  input: z.object({ id: Id, tell: z.boolean().default(true) }),
  output: QuoteOut,
  async run(ctx, input) {
    return quoteOut(ctx, await sendQuote(ctx, input.id, input.tell))
  },
})

export const quotesRemind = defineHandler({
  name: "quotes.remind",
  tech: { refs: (i) => [["quote", i.id]] },
  method: "POST",
  path: "/quotes/{id}/remind",
  scope: "write",
  summary: "Send the customer a reminder of a quote that is waiting, with the quote link. Only a button press sends one (nothing reminds on its own), and two presses in one day send one message. Only a Sent quote is reminded.",
  input: idInput,
  output: QuoteOut,
  async run(ctx, input) {
    return quoteOut(ctx, await remindQuote(ctx, input.id))
  },
})

export const quotesRevise = defineHandler({
  name: "quotes.revise",
  tech: { refs: (i) => [["quote", i.id]] },
  method: "POST",
  path: "/quotes/{id}/revise",
  scope: "write",
  status: 201,
  summary: "Revise a Sent quote: the old quote becomes Replaced (its link opens a page that says so) and a new Draft is made under a new number with the same lines and deposit, to change and send. Only a Sent quote is revised; two presses make one revision.",
  input: idInput,
  output: QuoteOut,
  async run(ctx, input) {
    const quote = await loadQuote(ctx, input.id)
    const state = quoteStateOf(quote)
    if (!canQuote(state, "revise")) throw new ApiError("conflict", "Only a quote that is waiting for an answer can be revised")
    const newId = `quote_${crypto.randomUUID()}`
    const [claimed] = await ctx.db
      .update(s.quote)
      .set({ replacedByQuoteId: newId, updatedAt: ctx.now })
      .where(and(eq(s.quote.id, quote.id), eq(s.quote.organizationId, ctx.organizationId), sql`${s.quote.sentOn} is not null`, isNull(s.quote.outcome), isNull(s.quote.replacedByQuoteId), isNull(s.quote.archivedAt)))
      .returning()
    if (!claimed) {
      const again = await loadQuote(ctx, quote.id)
      if (again.replacedByQuoteId) {
        // another press is writing the revision: wait for it a moment and answer it
        for (let i = 0; i < 8; i++) {
          const [made] = await ctx.db.select().from(s.quote).where(and(eq(s.quote.id, again.replacedByQuoteId), eq(s.quote.organizationId, ctx.organizationId)))
          if (made) return quoteOut(ctx, made)
          await new Promise((resolve) => setTimeout(resolve, 50))
        }
      }
      throw new ApiError("conflict", "This quote was decided a moment ago")
    }
    const day = today(ctx)
    const revised = await insertQuote(ctx, Number(day.slice(0, 4)), {
      id: newId, customerId: quote.customerId, propertyId: quote.propertyId, requestId: quote.requestId, jobId: quote.jobId, createdBy: whoOf(ctx), serviceName: quote.serviceName, words: quote.words,
      lines: quote.lines, amount: quote.amount, tax: quote.tax, total: quote.total, createdOn: day, replacesQuoteId: quote.id, createdAt: ctx.now, updatedAt: ctx.now,
      // the replaced quote's deposit is where the next one starts: the percent when it was typed as one, else the dollars
      depositAmount: quote.depositPercent !== null ? null : quote.depositAmount, depositPercent: quote.depositPercent,
    })
    // The card page the customer may still have open for the old quote's deposit is closed, so nothing is paid on a quote that was replaced.
    await expireCheckoutSession(claimed.stripeCheckoutSessionId)
    await recordEvent(ctx.db, { organizationId: ctx.organizationId, about: "quote", aboutId: quote.id, customerId: quote.customerId, kind: "quote.revised", detail: { number: quote.number, newNumber: revised.number, newQuoteId: revised.id }, who: whoOf(ctx), at: ctx.now })
    await recordEvent(ctx.db, { organizationId: ctx.organizationId, about: "quote", aboutId: revised.id, customerId: quote.customerId, kind: "quote.created", detail: { number: revised.number, replaces: quote.number }, who: whoOf(ctx), at: ctx.now })
    return quoteOut(ctx, revised)
  },
})

export const quotesMarkApproved = defineHandler({
  name: "quotes.markApproved",
  tech: "deny",
  method: "POST",
  path: "/quotes/{id}/mark-approved",
  scope: "write",
  summary:
    "Mark a Sent quote approved after the customer said yes by phone: the same approval as the customer's own tap (one job is made, once, with the quote's lines). With `tell: true` the customer gets the one approval confirmation; by default nothing is sent. A quote that asks for a deposit may carry how it was handed over (`deposit`: check, cash or Venmo, with a check number or handle): the deposit is then recorded as a payment on the new job, exactly as `payments.record` would, and its receipt goes out. Without `deposit` the quote is approved with no deposit paid, and the money is taken later like any payment on the job. The deposit is recorded only by the call that approves the quote, so a repeat never records it twice. Only a Sent quote is approved.",
  input: z.object({
    id: Id,
    tell: z.boolean().default(false),
    deposit: z.object({ how: z.enum(["check", "cash", "venmo"]), reference: z.string().trim().max(60).optional().describe("A check number or a Venmo handle.") }).optional(),
  }),
  output: QuoteOut,
  async run(ctx, input) {
    const before = await loadQuote(ctx, input.id)
    if (input.deposit && !before.depositAmount) throw new ApiError("invalid", "This quote asks for no deposit", [{ path: "deposit", message: "No deposit was set on this quote" }])
    const { quote, jobId, fresh } = await approveQuote(ctx, input.id, { by: "staff", tell: input.tell, depositPaid: Boolean(input.deposit) })
    // The card page the customer may still have open is closed: the quote is decided, and a deposit handed over must not be paid again by card.
    if (fresh) await expireCheckoutSession(quote.stripeCheckoutSessionId)
    if (!fresh || !input.deposit || !quote.depositAmount || !jobId) return quoteOutPaid(ctx, quote)
    const row = await recordOfficePayment(ctx, { jobId, amount: quote.depositAmount, method: input.deposit.how, reference: input.deposit.reference ?? null, receipt: depositReceipt(quote, quote.depositAmount) })
    const [named] = await ctx.db.update(s.quote).set({ depositPaymentId: row.id, updatedAt: ctx.now }).where(and(eq(s.quote.id, quote.id), eq(s.quote.organizationId, ctx.organizationId), isNull(s.quote.depositPaymentId))).returning()
    return quoteOutPaid(ctx, named ?? quote)
  },
})

export const quotesArchive = defineHandler({
  name: "quotes.archive",
  tech: { refs: (i) => [["quote", i.id]] },
  method: "POST",
  path: "/quotes/{id}/archive",
  scope: "write",
  summary: "Archive a Draft, Sent or Declined quote, or an Approved one whose job is canceled, with a reason. The request it came from is archived with the same reason. An approved quote whose job is not canceled and a replaced quote are refused. Its old link opens a page that says so.",
  input: z.object({ id: Id, reason: ArchiveReason }),
  output: QuoteOut,
  async run(ctx, input) {
    const quote = await loadQuote(ctx, input.id)
    const state = quoteStateOf(quote)
    if (state === "archived") return quoteOut(ctx, quote)
    // an approved quote stands for its job, so it is archived only once that job is canceled (a canceled job never comes back)
    const [job] = state === "approved" && quote.jobId ? await ctx.db.select({ cancelledAt: s.job.cancelledAt }).from(s.job).where(and(eq(s.job.id, quote.jobId), eq(s.job.organizationId, ctx.organizationId))) : []
    const jobCanceled = Boolean(job?.cancelledAt)
    if (!canQuote(state, "archive") && !jobCanceled) throw new ApiError("conflict", state === "approved" ? "An approved quote cannot be archived. Cancel the job instead." : "This quote was replaced and stays as it is")
    const [archived] = await ctx.db
      .update(s.quote)
      .set({ archivedAt: ctx.now, archiveReason: input.reason, updatedAt: ctx.now })
      .where(and(eq(s.quote.id, quote.id), eq(s.quote.organizationId, ctx.organizationId), isNull(s.quote.archivedAt), isNull(s.quote.replacedByQuoteId), jobCanceled ? undefined : sql`(${s.quote.outcome} is null or ${s.quote.outcome} = 'declined')`))
      .returning()
    if (!archived) throw new ApiError("conflict", "This quote was decided a moment ago")
    await expireCheckoutSession(archived.stripeCheckoutSessionId)
    await recordEvent(ctx.db, { organizationId: ctx.organizationId, about: "quote", aboutId: archived.id, customerId: archived.customerId, kind: "quote.archived", detail: { number: archived.number, reason: input.reason }, who: whoOf(ctx), at: ctx.now })
    if (archived.requestId) {
      const [request] = await ctx.db.update(s.request).set({ archivedAt: ctx.now, archiveReason: input.reason, seenAt: ctx.now, updatedAt: ctx.now }).where(and(eq(s.request.id, archived.requestId), eq(s.request.organizationId, ctx.organizationId), isNull(s.request.archivedAt))).returning({ id: s.request.id })
      if (request) await recordEvent(ctx.db, { organizationId: ctx.organizationId, about: "request", aboutId: request.id, kind: "request.archived", detail: { reason: input.reason, quote: archived.number }, who: whoOf(ctx), at: ctx.now })
      await resolveRequestAlert(ctx, archived.requestId)
    }
    return quoteOut(ctx, archived)
  },
})

// ---- the customer's own link (the quote page) ---------------------------------------------------------------------------------------------------------------

/** The quote as its customer reads it, from the quote and the street. */
async function viewOf(ctx: Parameters<typeof peopleOf>[0], quote: QuoteRow): Promise<QuoteViewOutType> {
  if (!quote.sentOn) throw notFound("Quote")
  const { customer, property } = await peopleOf(ctx, quote)
  const state = quoteStateOf(quote)
  return {
    id: quote.id, number: quote.number, firstName: customer.firstName, serviceName: quote.serviceName, address: customerStreet(property.address),
    lines: quote.lines.map((l) => ({ name: l.name, description: l.description, quantity: l.quantity, unitPrice: l.unitPrice })),
    amount: quote.amount, tax: quote.tax, total: quote.total,
    deposit: quote.depositAmount, depositPaid: Boolean(quote.depositAmount && quote.depositPaymentId), depositPaymentId: quote.depositAmount ? quote.depositPaymentId : null,
    receiptEmail: quote.depositAmount && quote.depositPaymentId && customer.email ? maskEmail(customer.email) : null,
    status: state === "sent" ? "open" : (state as Exclude<typeof state, "draft" | "sent">), decidedOn: quote.decidedOn,
  }
}

/** Only the customer's own signed link approves or declines: a key or a signed-in person never does it for them (the office uses `quotes.markApproved`). */
const customerLinkOnly = (ctx: { principal: { kind: string } }) => {
  if (ctx.principal.kind !== "public") throw new ApiError("forbidden", "Only the customer's own link approves or declines a quote")
}

export const quotesView = defineHandler({
  name: "quotes.view",
  tech: "deny",
  method: "GET",
  path: "/quotes/{id}/view",
  scope: "read",
  checkout: "own-quote",
  summary: "The quote as its customer reads it on the quote page: the service, the street, the lines, the total, the deposit due at approval (only when one was set, and whether it was paid) and whether it is still waiting (`open`), approved, declined, replaced or archived (the old link of a replaced or archived quote says so). A draft was never sent, so its link does not exist. The page calls it as the visitor of the signed link, who may read only the one quote that link opens.",
  input: idInput,
  output: QuoteViewOut,
  async run(ctx, input) {
    return viewOf(ctx, await loadQuote(ctx, input.id))
  },
})

export const quotesApprove = defineHandler({
  name: "quotes.approve",
  tech: "deny",
  method: "POST",
  path: "/quotes/{id}/approve",
  scope: "admin",
  checkout: "own-quote",
  summary:
    "The customer approves from their quote link. The quote becomes Approved and its job is made in the same moment: one job, with the quote's lines (or, for a quote made from a job that was waiting, that job, sold now), once however many times it is pressed or called at the same time. The customer gets one short confirmation (a text or an email by their contact preference, facts only) and the office gets a Home row and an email. A quote that is replaced, archived or declined is refused with its words. A quote that asks for a deposit is refused here: it is approved when its deposit is paid (`quotes.startDeposit`). Only the visitor of the signed quote link may call it.",
  input: idInput,
  output: QuoteViewOut,
  async run(ctx, input) {
    customerLinkOnly(ctx)
    const before = await loadQuote(ctx, input.id)
    if (quoteStateOf(before) === "sent" && before.depositAmount) throw new ApiError("conflict", "This quote asks for a deposit. It is approved when the deposit is paid.")
    const { quote } = await approveQuote(ctx, input.id, { by: "customer", tell: true })
    return viewOf(ctx, quote)
  },
})

const DepositStartOut = z.object({
  url: z.string().nullable().describe("Stripe's card page for the deposit; null when the deposit was already paid and the quote is approved."),
  view: QuoteViewOut,
})

export const quotesStartDeposit = defineHandler({
  name: "quotes.startDeposit",
  tech: "deny",
  method: "POST",
  path: "/quotes/{id}/deposit/start",
  scope: "admin",
  checkout: "own-quote",
  summary:
    "The customer's \"Approve and pay\": opens Stripe's card page (a Checkout Session in payment mode) for exactly the deposit the quote fixed when it was sent, a card only, with Stripe's own unticked box for keeping the card. The quote is approved only when that payment goes through; a closed card page changes nothing. One live page per quote: a second press answers the same page, and a press after the deposit was paid answers the approved quote and no page. A quote with no deposit, or one that is no longer open, is refused. Only the visitor of the signed quote link may call it.",
  input: idInput,
  output: DepositStartOut,
  async run(ctx, input) {
    customerLinkOnly(ctx)
    const started = await startQuoteDeposit(ctx, getStripe(), input.id)
    if ("url" in started) return { url: started.url, view: await viewOf(ctx, await loadQuote(ctx, input.id)) }
    return { url: null, view: await viewOf(ctx, started.approved) }
  },
})

export const quotesFinishDeposit = defineHandler({
  name: "quotes.finishDeposit",
  tech: "deny",
  method: "POST",
  path: "/quotes/{id}/deposit/finish",
  scope: "admin",
  checkout: "own-quote",
  summary:
    "The customer came back from Stripe's card page: reads the deposit session the quote holds and, when Stripe says it was paid, approves the quote and records the deposit at once (the same work the webhook does, done once whichever comes first). A session that was not paid, or no session at all, changes nothing. Answers the quote as it stands. Only the visitor of the signed quote link may call it.",
  input: idInput,
  output: QuoteViewOut,
  async run(ctx, input) {
    customerLinkOnly(ctx)
    return viewOf(ctx, await settleQuoteDeposit(ctx, getStripe(), input.id))
  },
})

export const quotesDecline = defineHandler({
  name: "quotes.decline",
  tech: "deny",
  method: "POST",
  path: "/quotes/{id}/decline",
  scope: "admin",
  checkout: "own-quote",
  summary: "The customer declines from their quote link. No job is made and nothing is sent to the customer; the office gets a Home row and an email. Only a Sent quote can be declined. Only the visitor of the signed quote link may call it.",
  input: idInput,
  output: QuoteViewOut,
  async run(ctx, input) {
    customerLinkOnly(ctx)
    const declined = await declineQuote(ctx, input.id)
    await expireCheckoutSession(declined.stripeCheckoutSessionId)
    return viewOf(ctx, declined)
  },
})

