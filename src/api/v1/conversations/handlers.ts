import "server-only"
import { and, desc, eq, inArray, ne, or, sql } from "drizzle-orm"
import { z } from "zod"
import * as s from "@/db/schema"
import { whoOf } from "@/lib/events/record"
import { TECH_HIDDEN_MESSAGE_KINDS } from "@/lib/events/timeline"
import { deliveryWords } from "@/lib/messaging/delivery"
import { customerConversationId, fullName, inboundRowsOf, markConversationRead, parseConversationId, phoneConversationId, previewOf, raiseReplyAlert, type ConversationRef } from "@/lib/messaging/conversations"
import type { Ctx } from "../../core/context"
import { ApiError, notFound } from "../../core/errors"
import { defineHandler } from "../../core/handler"
import { Iso, canSeeContact, Id } from "../shared"
import { isTech } from "../photos/access"

const SCAN = 5000

const Direction = z.enum(["in", "out"])
const Summary = z.object({
  id: z.string().describe("`customer:<customer id>` or, for a number no customer has, `phone:<number>`."),
  customerId: Id.nullable(),
  name: z.string().describe("The customer's name, or Unknown for a number no customer has."),
  unknown: z.boolean(),
  phone: z.string().nullable().describe("Only for callers with the write scope."),
  street: z.string().nullable().describe("Only for callers with the write scope."),
  last: z.object({ preview: z.string(), at: Iso, direction: Direction }),
  unread: z.boolean().describe("The customer wrote and nobody on the team has opened the conversation since."),
  unreadCount: z.number().int(),
  count: z.number().int().describe("Texts in the conversation, both directions."),
})
const Message = z.object({
  id: Id, direction: Direction, body: z.string(), at: Iso,
  sender: z.string().describe("The first name of the person who typed an office text, the customer's first name (Unknown for a number no customer has) for a reply, and Trailhead for every automatic text."),
  kind: z.string().nullable().describe("What an outbound text is (`note` is one a person typed); null for a reply."),
  delivery: z.object({ label: z.enum(["Sent", "Delivered", "Not delivered", "Queued", "Not sent"]), reason: z.string().nullable(), trouble: z.boolean() }).nullable().describe("Outbound texts only, in the words of the delivery report."),
  about: z.object({ type: z.enum(["visit", "invoice"]), id: Id }).nullable().describe("The visit or invoice an outbound text is about, when the row knows it."),
  mediaCount: z.number().int().describe("Pictures sent with a reply (not kept yet)."),
  keyword: z.enum(["stop", "start"]).nullable().describe("Set when the reply was an opt-out or opt-in word."),
})

type Row = typeof s.inboundMessage.$inferSelect
type Out = typeof s.messageLog.$inferSelect

interface Thread {
  id: string
  ref: ConversationRef
  customerId: string | null
  phone: string | null
  inbound: Row[]
  outbound: Out[]
}

/** The customers a tech has had a visit with, by their email (the same rule as a tech's photos). Null for everyone else, who sees all. */
export async function techCustomerIds(ctx: Ctx): Promise<Set<string> | null> {
  const p = ctx.principal
  if (!isTech(ctx) || p.kind !== "person") return null
  const rows = await ctx.db
    .selectDistinct({ customerId: s.visit.customerId })
    .from(s.visit)
    .innerJoin(s.person, eq(s.person.id, s.visit.personId))
    .where(and(eq(s.visit.organizationId, ctx.organizationId), sql`lower(${s.person.email}) = lower(${p.email})`))
  return new Set(rows.map((r) => r.customerId))
}

const atOf = (m: { kind: "in"; row: Row } | { kind: "out"; row: Out }) => (m.kind === "in" ? m.row.receivedAt : (m.row.sentAt ?? m.row.createdAt))

/** Every conversation of the organization, grouped; a reply stored with no customer joins the customer who now holds its number. */
async function loadThreads(ctx: Ctx): Promise<Map<string, Thread>> {
  const org = ctx.organizationId
  const inbound = await ctx.db.select().from(s.inboundMessage).where(eq(s.inboundMessage.organizationId, org)).orderBy(desc(s.inboundMessage.receivedAt)).limit(SCAN)
  const outbound = await ctx.db
    .select()
    .from(s.messageLog)
    // A skipped text is kept as the history of what was not sent; only the office's own typed texts (kind note) are shown in a thread, so automatic skipped texts stay out of it.
    .where(and(eq(s.messageLog.organizationId, org), eq(s.messageLog.channel, "sms"), or(ne(s.messageLog.status, "skipped"), eq(s.messageLog.kind, "note"))))
    .orderBy(desc(s.messageLog.createdAt))
    .limit(SCAN)
  const byPhone = new Map<string, string>()
  const unlinked = inbound.filter((r) => r.customerId === null)
  if (unlinked.length > 0) {
    const owners = await ctx.db.select({ id: s.customer.id, phone: s.customer.phone }).from(s.customer).where(and(eq(s.customer.organizationId, org), inArray(s.customer.phone, [...new Set(unlinked.map((r) => r.fromPhone))])))
    for (const o of owners) if (o.phone && !byPhone.has(o.phone)) byPhone.set(o.phone, o.id)
  }
  const threads = new Map<string, Thread>()
  const thread = (customerId: string | null, phone: string): Thread => {
    const id = customerId ? customerConversationId(customerId) : phoneConversationId(phone)
    let t = threads.get(id)
    if (!t) threads.set(id, (t = { id, ref: customerId ? { customerId } : { phone }, customerId, phone: customerId ? null : phone, inbound: [], outbound: [] }))
    return t
  }
  for (const r of inbound) thread(r.customerId ?? byPhone.get(r.fromPhone) ?? null, r.fromPhone).inbound.push(r)
  // Our texts only join a conversation a customer has started or a person has typed into: a customer who only ever got automatic texts is not an inbox row.
  const typedTo = new Set(outbound.filter((m) => m.kind === "note").map((m) => m.customerId))
  for (const m of outbound) {
    const id = customerConversationId(m.customerId)
    if (threads.has(id) || typedTo.has(m.customerId)) thread(m.customerId, m.to).outbound.push(m)
  }
  // A tech never reads what was invoiced or that a card needs attention, in a preview or a thread.
  if (isTech(ctx)) for (const [id, th] of threads) {
    th.outbound = th.outbound.filter((m) => !TECH_HIDDEN_MESSAGE_KINDS.has(m.kind))
    if (th.inbound.length + th.outbound.length === 0) threads.delete(id)
  }
  return threads
}

const timeline = (t: Thread) =>
  [...t.inbound.map((row) => ({ kind: "in" as const, row })), ...t.outbound.map((row) => ({ kind: "out" as const, row }))].sort((a, b) => atOf(a).getTime() - atOf(b).getTime() || (a.row.id < b.row.id ? -1 : 1))

async function customersOf(ctx: Ctx, ids: string[]) {
  const out = new Map<string, { name: string; first: string; phone: string | null; street: string | null }>()
  if (ids.length === 0) return out
  const rows = await ctx.db.select().from(s.customer).where(and(eq(s.customer.organizationId, ctx.organizationId), inArray(s.customer.id, ids)))
  const props = await ctx.db.select({ customerId: s.property.customerId, address: s.property.address }).from(s.property).where(and(eq(s.property.organizationId, ctx.organizationId), inArray(s.property.customerId, ids))).orderBy(s.property.createdAt)
  for (const c of rows) out.set(c.id, { name: fullName(c), first: c.firstName, phone: c.phone, street: props.find((p) => p.customerId === c.id)?.address ?? null })
  return out
}

function summaryOf(ctx: Ctx, t: Thread, who: { name: string; phone: string | null; street: string | null } | undefined): z.infer<typeof Summary> {
  const all = timeline(t)
  const last = all[all.length - 1]!
  const unread = t.inbound.filter((r) => r.readAt === null)
  // a tech sees the phone and street of the customers on their own visits, as an admin does (`docs/plans/2026-12-02-tech-scope.md`); `techCustomerIds` already holds them to those customers and never to an unknown number
  const contact = canSeeContact(ctx) || isTech(ctx)
  return {
    id: t.id, customerId: t.customerId, name: who?.name ?? "Unknown", unknown: !t.customerId,
    phone: contact ? (who?.phone ?? t.phone) : null, street: contact ? (who?.street ?? null) : null,
    last: { preview: previewOf(last.row.body), at: atOf(last).toISOString(), direction: last.kind },
    unread: unread.length > 0, unreadCount: unread.length, count: all.length,
  }
}

const digits = (v: string) => v.replace(/\D/g, "")
const cursorOf = (c: { last: { at: string }; id: string }) => `${c.last.at}|${c.id}`

export const conversationsList = defineHandler({
  name: "conversations.list", method: "GET", path: "/conversations", scope: "read",
  summary: "The team's text inbox: one row per customer (or per number no customer has) who has texted us or been texted by a person, newest first, with the newest text as a preview and whether the customer wrote and nobody has opened it. Filter to unread, or search by name, street or phone. A tech reads only the conversations of customers they have had a visit with, with their phone and street.",
  input: z.object({
    unread: z.coerce.boolean().optional().describe("Only conversations where the customer wrote and nobody has opened it."),
    q: z.string().trim().max(100).optional().describe("Name, street or phone."),
    limit: z.coerce.number().int().min(1).max(100).default(25).describe("Rows per page, 1 to 100."),
    cursor: z.string().optional().describe("The `next_cursor` of the previous page."),
  }),
  output: z.object({ data: z.array(Summary), next_cursor: z.string().nullable(), unreadCount: z.number().int().describe("Conversations with an unread reply, before the filters.") }),
  async run(ctx, input) {
    const mine = await techCustomerIds(ctx)
    const threads = [...(await loadThreads(ctx)).values()].filter((t) => (mine ? t.customerId !== null && mine.has(t.customerId) : true))
    const people = await customersOf(ctx, [...new Set(threads.flatMap((t) => (t.customerId ? [t.customerId] : [])))])
    const all = threads.map((t) => summaryOfWithSearch(ctx, t, people.get(t.customerId ?? "")))
    const unreadCount = all.filter((c) => c.unread).length
    const q = input.q?.toLowerCase()
    const found = all
      .filter((c) => !input.unread || c.unread)
      .filter((c) => !q || c.name.toLowerCase().includes(q) || c.search.street.toLowerCase().includes(q) || (digits(q) !== "" && digits(c.search.phone).includes(digits(q))))
      .sort((a, b) => (a.last.at < b.last.at ? 1 : a.last.at > b.last.at ? -1 : a.id < b.id ? 1 : -1))
    const after = input.cursor ? found.findIndex((c) => cursorOf(c) === input.cursor) : -1
    const rest = input.cursor ? (after >= 0 ? found.slice(after + 1) : found.filter((c) => cursorOf(c) < input.cursor!)) : found
    const data = rest.slice(0, input.limit)
    return { data: data.map(({ search: _search, ...c }) => c), next_cursor: rest.length > input.limit ? cursorOf(data[data.length - 1]!) : null, unreadCount }
  },
})

/** A summary that also keeps the contact details the search reads. */
function summaryOfWithSearch(ctx: Ctx, t: Thread, who: Parameters<typeof summaryOf>[2]) {
  return { ...summaryOf(ctx, t, who), search: { phone: who?.phone ?? t.phone ?? "", street: who?.street ?? "" } }
}

/** The conversation or a not-found; a tech is shown only their own customers'. */
async function loadThread(ctx: Ctx, id: string): Promise<Thread> {
  const ref = parseConversationId(id)
  if (!ref) throw notFound("Conversation")
  const thread = (await loadThreads(ctx)).get(id)
  if (!thread) throw notFound("Conversation")
  const mine = await techCustomerIds(ctx)
  if (mine && (thread.customerId === null || !mine.has(thread.customerId))) throw notFound("Conversation")
  return thread
}

const idInput = z.object({ id: z.string().min(1).describe("A conversation id: `customer:<customer id>` or `phone:<number>`.") })

export const conversationsGet = defineHandler({
  name: "conversations.get", method: "GET", path: "/conversations/{id}", scope: "read",
  summary: "One conversation: the texts both ways, oldest first, each with who sent it (a person's first name, the customer, or Trailhead for an automatic text), its delivery in words and the visit or invoice it is about. Emails are not in it. Reading it does not mark it read: call conversations.markRead. A tech sees their customers' conversations, without receipts, invoices or card texts.",
  input: idInput.extend({ limit: z.coerce.number().int().min(1).max(500).default(100).describe("The newest texts to return, 1 to 500.") }),
  output: z.object({ conversation: Summary, messages: z.array(Message), truncated: z.boolean().describe("There are older texts than the ones returned.") }),
  async run(ctx, input) {
    const t = await loadThread(ctx, input.id)
    const people = await customersOf(ctx, t.customerId ? [t.customerId] : [])
    const who = people.get(t.customerId ?? "")
    const all = timeline(t)
    const shown = all.slice(-input.limit)
    const senders = [...new Set(shown.flatMap((m) => (m.kind === "out" && m.row.sentBy ? [m.row.sentBy.toLowerCase()] : [])))]
    const names = new Map<string, string>()
    if (senders.length > 0) for (const p of await ctx.db.select({ email: s.person.email, name: s.person.name }).from(s.person).where(and(eq(s.person.organizationId, ctx.organizationId), inArray(sql`lower(${s.person.email})`, senders)))) if (p.email) names.set(p.email.toLowerCase(), p.name)
    const invoices = shown.some((m) => m.kind === "out" && /^invoice/.test(m.row.kind)) && t.customerId
      ? await ctx.db.select({ id: s.invoice.id }).from(s.invoice).where(and(eq(s.invoice.organizationId, ctx.organizationId), eq(s.invoice.customerId, t.customerId)))
      : []
    const messages = shown.map((m): z.infer<typeof Message> => {
      if (m.kind === "in") return { id: m.row.id, direction: "in", body: m.row.body, at: m.row.receivedAt.toISOString(), sender: who?.first ?? "Unknown", kind: null, delivery: null, about: null, mediaCount: m.row.mediaCount, keyword: m.row.keyword === "stop" || m.row.keyword === "start" ? m.row.keyword : null }
      const o = m.row
      const first = o.sentBy ? names.get(o.sentBy.toLowerCase())?.trim().split(/\s+/)[0] : undefined
      const invoice = /^invoice/.test(o.kind) ? invoices.find((i) => o.key === `invoice-${i.id}` || o.key.startsWith(`invoice-${i.id}-`)) : undefined
      const failed = o.status === "failed" || o.status === "bounced"
      return {
        id: o.id, direction: "out", body: o.body, at: atOf(m).toISOString(), sender: first ?? "Trailhead", kind: o.kind,
        delivery: o.status === "skipped" ? { label: "Not sent", reason: null, trouble: false } : o.status === "queued" ? { label: "Queued", reason: null, trouble: false } : deliveryWords(failed && !o.deliveryStatus ? "failed" : o.deliveryStatus, o.deliveryError),
        about: o.visitId ? { type: "visit", id: o.visitId } : invoice ? { type: "invoice", id: invoice.id } : null, mediaCount: 0, keyword: null,
      }
    })
    return { conversation: summaryOf(ctx, t, who), messages, truncated: all.length > shown.length }
  },
})

const Marked = z.object({ id: z.string(), unread: z.boolean(), unreadCount: z.number().int() })

export const conversationsMarkRead = defineHandler({
  name: "conversations.markRead", method: "POST", path: "/conversations/{id}/read", scope: "write",
  summary: "Mark a conversation read for the whole team (opening it does this) and clear its Home row. Safe to call twice.",
  input: idInput, output: Marked,
  async run(ctx, input) {
    const ref = await existing(ctx, input.id)
    await markConversationRead(ctx.db, ctx.organizationId, ref, whoOf(ctx), ctx.now)
    return { id: input.id, unread: false, unreadCount: 0 }
  },
})

export const conversationsMarkUnread = defineHandler({
  name: "conversations.markUnread", method: "POST", path: "/conversations/{id}/unread", scope: "write",
  summary: "Put a conversation back to unread for the whole team: its newest reply is marked unread and its Home row comes back. A conversation with no reply from the customer cannot be unread.",
  input: idInput, output: Marked,
  async run(ctx, input) {
    const ref = await existing(ctx, input.id)
    const replies = (await inboundRowsOf(ctx.db, ctx.organizationId, ref)).filter((r) => r.keyword === null)
    const newest = replies[replies.length - 1]
    if (!newest) throw new ApiError("unprocessable", "This conversation has no reply to mark unread")
    await ctx.db.update(s.inboundMessage).set({ readAt: null, readBy: null }).where(and(eq(s.inboundMessage.organizationId, ctx.organizationId), eq(s.inboundMessage.id, newest.id)))
    const who = "customerId" in ref ? (await customersOf(ctx, [ref.customerId])).get(ref.customerId)?.name : undefined
    await raiseReplyAlert(ctx.db, ctx.organizationId, input.id, `${who ?? ("phone" in ref ? ref.phone : "A customer")} texted: ${previewOf(newest.body) || "(no words)"}`, ctx.now)
    return { id: input.id, unread: true, unreadCount: 1 }
  },
})

/** The reference of a conversation that exists in the caller's organization (for the writes, which are for staff and so see every conversation). */
async function existing(ctx: Ctx, id: string): Promise<ConversationRef> {
  const ref = parseConversationId(id)
  if (!ref) throw notFound("Conversation")
  if (!(await loadThreads(ctx)).has(id)) throw notFound("Conversation")
  return ref
}
