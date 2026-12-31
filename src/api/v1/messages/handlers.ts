import "server-only"
import { and, desc, eq, inArray, isNotNull, isNull, notInArray, or, sql } from "drizzle-orm"
import { z } from "zod"
import * as s from "@/db/schema"
import { randomUUID } from "node:crypto"
import { readAppUrl } from "@/lib/env"
import { refreshDelivery } from "@/lib/messaging/delivery-refresh"
import { baseData, loadVisitFacts } from "@/lib/messaging/data"
import { NOTE_MAX, queueMessage, queueNote } from "@/lib/messaging/queue"
import { markConversationRead } from "@/lib/messaging/conversations"
import { recordEvent, whoOf } from "@/lib/events/record"
import { visitName } from "@/lib/events/names"
import { TECH_HIDDEN_MESSAGE_KINDS } from "@/lib/events/timeline"
import { textsPaused } from "@/lib/messaging/paused"
import { queuePurchaseConfirmation } from "@/lib/pass/server/purchase"
import { hasScope } from "@/lib/auth/principal"
import type { Ctx } from "../../core/context"
import { ApiError } from "../../core/errors"
import { defineHandler } from "../../core/handler"
import { afterTimeCursor, cursorPage, ID_LIST_LIMIT, page, pageInput, timeCursor, WHOLE_LIST_CAP } from "../../core/pagination"
import { canSeeContact, Channel, Id, Iso, today } from "../shared"
import { assertSees, inScope, isTech } from "../visible"

export const MESSAGE_KINDS = ["purchase-confirmation", "date-set", "date-moved", "day-before", "on-the-way", "receipt", "card-failed", "cancelled", "note"] as const

const MessageOut = z.object({
  id: Id, customerId: Id, visitId: Id.nullable(), jobId: Id.nullable().optional().describe("The job an invoice message is about (an invoice text is queued on the job, not a visit); null for any other message."), channel: Channel, kind: z.string(), subject: z.string().nullable(), body: z.string(),
  status: z.enum(["queued", "sent", "delivered", "failed", "bounced", "skipped"]), sentAt: Iso.nullable(), createdAt: Iso,
  deliveryStatus: z.string().nullable().optional().describe("Twilio's last delivery report for a text (queued, sending, sent, delivered, undelivered, failed); null until one arrives and for an email."),
  deliveryError: z.string().nullable().optional().describe("Twilio's error code when the report is undelivered or failed. Only for callers with the write scope."),
  to: z.string().optional().describe("The address or number it went to. Only for callers with the write scope."),
})

type MessageRow = typeof s.messageLog.$inferSelect

/**
 * A tech's messages: those about their own visits, and a typed text that names no visit to a customer of theirs (the one they sent from the customer's page or Messages, which the thread shows too).
 * Nothing narrows anyone else.
 */
const ownMessages = (ctx: Ctx) =>
  isTech(ctx) ? or(inScope(ctx, s.messageLog.visitId, "visit"), and(isNull(s.messageLog.visitId), eq(s.messageLog.kind, "note"), inScope(ctx, s.messageLog.customerId, "customer"))) : undefined

/** Message rows, newest first: the organization's, on the caller's own visits for a tech, with whatever else the caller filters by. */
const messageRows = (ctx: Ctx, where: ReturnType<typeof and>, limit: number) =>
  ctx.db
    .select()
    .from(s.messageLog)
    // a tech never reads an invoice, receipt, quote or card message, here as in the thread and the story
    .where(and(eq(s.messageLog.organizationId, ctx.organizationId), ownMessages(ctx), isTech(ctx) ? notInArray(s.messageLog.kind, [...TECH_HIDDEN_MESSAGE_KINDS]) : undefined, where))
    .orderBy(desc(s.messageLog.createdAt), desc(s.messageLog.id))
    .limit(limit)

/** Message rows as `messages.list` answers them, an invoice message with its job: what the list handler and the admin's data load both return. */
async function messageItems(ctx: Ctx, rows: MessageRow[]) {
  // An invoice text is queued on the job (its key is invoice-<id>, with a day on a reminder), so the job comes from the invoice.
  const invoiceKinds = rows.filter((m) => m.kind === "invoice" || m.kind === "invoice-reminder")
  const customerIds = [...new Set(invoiceKinds.map((m) => m.customerId))]
  const invoices = invoiceKinds.length ? await ctx.db.select({ id: s.invoice.id, jobId: s.invoice.jobId }).from(s.invoice).where(and(eq(s.invoice.organizationId, ctx.organizationId), customerIds.length <= ID_LIST_LIMIT ? inArray(s.invoice.customerId, customerIds) : undefined)) : []
  const jobOf = (m: { kind: string; key: string }) => (m.kind === "invoice" || m.kind === "invoice-reminder" ? (invoices.find((i) => m.key === `invoice-${i.id}` || m.key.startsWith(`invoice-${i.id}-`))?.jobId ?? null) : null)
  return rows.map((m) => ({
    id: m.id, customerId: m.customerId, visitId: m.visitId, jobId: jobOf(m), channel: m.channel, kind: m.kind, subject: m.subject, body: m.body, status: m.status,
    sentAt: m.sentAt?.toISOString() ?? null, createdAt: m.createdAt.toISOString(), deliveryStatus: m.deliveryStatus, ...(canSeeContact(ctx) ? { to: m.to, deliveryError: m.deliveryError } : {}),
  }))
}

/** The newest messages the caller sees, as `messages.list` answers them, in one pass (at most `WHOLE_LIST_CAP`, older ones left out): the admin's data load. */
export const allMessages = async (ctx: Ctx) => messageItems(ctx, await messageRows(ctx, undefined, WHOLE_LIST_CAP))

export const messagesList = defineHandler({
  name: "messages.list",
  tech: { refs: (i) => [["customer", i.customerId], ["visit", i.visitId]] }, method: "GET", path: "/messages", scope: "read",
  summary: "The messages the app sent, newest first. Every message is outbound; filter by customer or visit.",
  input: z.object({ customerId: Id.optional(), visitId: Id.optional(), ...pageInput }), output: page(MessageOut),
  async run(ctx, input) {
    const rows = await messageRows(ctx, and(input.customerId ? eq(s.messageLog.customerId, input.customerId) : undefined, input.visitId ? eq(s.messageLog.visitId, input.visitId) : undefined, afterTimeCursor(s.messageLog.createdAt, s.messageLog.id, input.cursor)), input.limit + 1)
    const result = cursorPage(rows, input.limit, timeCursor)
    return { next_cursor: result.next_cursor, data: await messageItems(ctx, result.data) }
  },
})

const RefreshedOut = z.object({ id: Id, status: z.string().describe("Twilio's status for the text now: queued, sending, sent, delivered, undelivered or failed."), errorCode: z.string().nullable() })

export const messagesRefreshDelivery = defineHandler({
  name: "messages.refreshDelivery",
  tech: "filtered", method: "POST", path: "/messages/refresh-delivery", scope: "write",
  summary: "Ask Twilio what became of the newest texts that have no final delivery report (none yet, or only queued, sending or sent) and store the answers, the same way a delivery report from Twilio is stored. A text that came back undelivered or failed raises its Home row. Answers each text checked.",
  input: z.object({ limit: z.number().int().min(1).max(200).default(50).describe("How many of the newest texts to check.") }),
  output: z.array(RefreshedOut),
  async run(ctx, input) {
    // a tech checks, and is told about, only the texts of their own visits; the office checks the organization's
    return refreshDelivery(ctx.db, { organizationId: ctx.organizationId, limit: input.limit, now: ctx.now, only: inScope(ctx, s.messageLog.visitId, "visit") })
  },
})

export const messagesSend = defineHandler({
  name: "messages.send",
  tech: { refs: (i) => [["customer", i.customerId], ["visit", i.visitId]] }, method: "POST", path: "/messages", scope: "collect", status: 201,
  summary: "A tech may send only On my way and a free-text text, and only to a customer and about a visit they see; every other kind needs a manager. Send one of the app's messages to a customer (on-the-way is a text only, for a scheduled visit that is today, once per visit per day), on the channel its kind uses, through the same consent gate as every automatic message: transactional kinds by email always and by text when there is a mobile and no STOP. Receipts and card messages go out on their own events and are not sent here.",
  input: z.object({ customerId: Id, kind: z.enum(MESSAGE_KINDS), visitId: Id.optional(), text: z.string().trim().min(1).max(NOTE_MAX).optional().describe("The words of a note: a free-text text to the customer's phone, up to 320 characters.") }),
  output: MessageOut,
  async run(ctx, input) {
    // A key made only to collect sends none. A tech holds write too, but sends only On my way and a note, to a customer and about a visit they see
    // (`callApi` has checked both ids through the scope model, and they are asked again here).
    if (!hasScope(ctx.principal, "write")) throw new ApiError("forbidden", "This call needs the write scope")
    if (isTech(ctx) && input.kind !== "note" && input.kind !== "on-the-way") throw new ApiError("forbidden", "A tech may send only On my way and a text")
    assertSees(ctx, "customer", input.customerId)
    if (input.visitId) assertSees(ctx, "visit", input.visitId)
    const [customer] = await ctx.db.select().from(s.customer).where(and(eq(s.customer.id, input.customerId), eq(s.customer.organizationId, ctx.organizationId)))
    if (!customer) throw new ApiError("not_found", "Customer not found")
    const origin = readAppUrl()
    const key = `admin-${randomUUID()}`
    const base = { organizationId: ctx.organizationId, customerId: customer.id, key }
    let queued: boolean
    if (input.kind === "note") {
      if (!input.text) throw new ApiError("invalid", "Write the text to send")
      if (input.visitId) {
        const [v] = await ctx.db.select({ customerId: s.visit.customerId }).from(s.visit).where(and(eq(s.visit.id, input.visitId), eq(s.visit.organizationId, ctx.organizationId)))
        if (!v || v.customerId !== customer.id) throw new ApiError("not_found", "Visit not found")
      }
      const note = await queueNote(ctx.db, { organizationId: ctx.organizationId, customerId: customer.id, visitId: input.visitId, text: input.text, key, sentBy: whoOf(ctx) })
      if (!note.ok) throw new ApiError("unprocessable", note.reason === "no-phone" ? "This customer has no phone number to text." : note.reason === "paused-no-email" ? "Texts are paused and this customer has no email." : "This customer replied STOP, so no texts can go until they reply START.")
      // Answering a customer reads their conversation for the whole team and clears its Home row.
      await markConversationRead(ctx.db, ctx.organizationId, { customerId: customer.id }, whoOf(ctx), ctx.now)
      queued = true
    } else if (input.kind === "date-set" || input.kind === "date-moved" || input.kind === "day-before" || input.kind === "on-the-way") {
      if (!input.visitId) throw new ApiError("invalid", "A visit is needed for this message")
      const [visit] = await ctx.db.select({ id: s.visit.id, customerId: s.visit.customerId, jobId: s.visit.jobId, kind: s.visit.kind, status: s.visit.status }).from(s.visit).where(and(eq(s.visit.id, input.visitId), eq(s.visit.organizationId, ctx.organizationId)))
      if (!visit || visit.customerId !== customer.id) throw new ApiError("not_found", "Visit not found")
      // On my way names the person (and any window) itself: it is the moment Ryan tells the customer who is coming.
      const facts = await loadVisitFacts(ctx.db, visit.id, origin, undefined, { told: input.kind === "on-the-way" })
      if (!facts) throw new ApiError("unprocessable", "That visit is unscheduled")
      if (input.kind === "on-the-way") {
        // The "On my way" button: only for a visit that is today, and once per visit per day.
        if (visit.status !== "scheduled") throw new ApiError("unprocessable", "On my way is for a visit that is scheduled, not one that is complete or canceled")
        if (facts.day !== today(ctx)) throw new ApiError("unprocessable", "On my way is for a visit that is today")
        const sentKey = `on-the-way-${visit.id}-${facts.day}`
        // On my way starts the visit (owner, Dec 3 2026): it is Active from this press until it is marked complete, whether or not a text can go
        // (no mobile, STOP, texts paused: the refusal below keeps its words and the visit is Active all the same). Once per visit: a second
        // press never moves the time. One line in the story, which says the text went only when it did.
        const start = async (texted: boolean) => {
          const [began] = await ctx.db.update(s.visit).set({ startedAt: ctx.now }).where(and(eq(s.visit.id, visit.id), eq(s.visit.organizationId, ctx.organizationId), isNull(s.visit.startedAt))).returning({ id: s.visit.id })
          if (began) await recordEvent(ctx.db, { organizationId: ctx.organizationId, about: "visit", aboutId: visit.id, customerId: visit.customerId, jobId: visit.jobId, visitId: visit.id, kind: "visit.started", detail: { name: visitName(visit.kind), day: facts.day, ...(texted ? { texted: true } : {}) }, who: whoOf(ctx), at: ctx.now })
        }
        const [already] = await ctx.db.select({ id: s.messageLog.id }).from(s.messageLog).where(and(eq(s.messageLog.customerId, customer.id), eq(s.messageLog.key, sentKey)))
        if (already) {
          await start(false)
          throw new ApiError("conflict", "This customer was already told you are on the way today")
        }
        const sentNow = await queueMessage(ctx.db, { ...base, key: sentKey, visitId: visit.id, kind: input.kind, data: { ...baseData(origin, customer), visit: facts } })
        await start(sentNow)
        if (!sentNow) {
          const [raced] = await ctx.db.select({ id: s.messageLog.id, status: s.messageLog.status }).from(s.messageLog).where(and(eq(s.messageLog.customerId, customer.id), eq(s.messageLog.key, sentKey)))
          throw raced?.status === "skipped" && textsPaused() ? new ApiError("unprocessable", "Texts are paused and this customer has no email.") : raced ? new ApiError("conflict", "This customer was already told you are on the way today") : new ApiError("unprocessable", "This customer has no phone to text, or replied STOP")
        }
        const [row] = await ctx.db.select().from(s.messageLog).where(and(eq(s.messageLog.customerId, customer.id), eq(s.messageLog.key, sentKey)))
        return { id: row!.id, customerId: row!.customerId, visitId: row!.visitId, channel: row!.channel, kind: row!.kind, subject: row!.subject, body: row!.body, status: row!.status, sentAt: row!.sentAt?.toISOString() ?? null, createdAt: row!.createdAt.toISOString(), ...(canSeeContact(ctx) ? { to: row!.to } : {}) }
      }
      queued = await queueMessage(ctx.db, { ...base, visitId: visit.id, kind: input.kind, data: { ...baseData(origin, customer), visit: facts } })
    } else {
      const passes = await ctx.db
        .select({ job: s.job })
        .from(s.job)
        .where(and(eq(s.job.customerId, customer.id), eq(s.job.organizationId, ctx.organizationId), isNotNull(s.job.season)))
        .orderBy(desc(s.job.season))
      // A pass that is not pending (sold or canceled) speaks for the customer; a canceled message needs the canceled one.
      const found = passes.find((p) => (input.kind === "cancelled" ? p.job.cancelledAt !== null : p.job.soldOn !== null || p.job.cancelledAt !== null))
      const pass = found?.job
      if (input.kind === "purchase-confirmation" || input.kind === "cancelled") {
        if (!pass) throw new ApiError("unprocessable", "This customer has no pass for that message")
        if (input.kind === "purchase-confirmation") queued = await queuePurchaseConfirmation(ctx.db, pass.id, origin, key, { organizationId: ctx.organizationId })
        else queued = await queueMessage(ctx.db, { ...base, kind: "cancelled", data: { ...baseData(origin, customer), season: pass.season } })
      } else throw new ApiError("unprocessable", "That message goes out on its own event: a receipt after a visit is charged, a card message when a card fails or is removed")
    }
    if (!queued) throw new ApiError("unprocessable", "The customer has not agreed to that message, or has no address or number for it")
    const [row] = await ctx.db.select().from(s.messageLog).where(and(eq(s.messageLog.customerId, customer.id), eq(s.messageLog.key, key)))
    return { id: row!.id, customerId: row!.customerId, visitId: row!.visitId, channel: row!.channel, kind: row!.kind, subject: row!.subject, body: row!.body, status: row!.status, sentAt: row!.sentAt?.toISOString() ?? null, createdAt: row!.createdAt.toISOString(), ...(canSeeContact(ctx) ? { to: row!.to } : {}) }
  },
})
