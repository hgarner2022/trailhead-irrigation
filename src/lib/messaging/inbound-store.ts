import "server-only"
import { and, asc, desc, eq, inArray } from "drizzle-orm"
import * as s from "@/db/schema"
import type { Database } from "@/db/types"
import { recordEventSafe } from "@/lib/events/record"
import { normalizePhone } from "@/lib/format/contact"
import { BODY_MAX, customerConversationId, fullName, phoneConversationId, phoneForms, previewOf, raiseReplyAlert } from "./conversations"
import { handleInboundText, type InboundOutcome } from "./inbound"

export interface InboundText {
  from: string
  body: string
  /** Twilio's MessageSid; a text without one is acted on (STOP, START) but not stored */
  sid?: string
  /** Twilio's NumMedia, as sent */
  numMedia?: string
}

export interface InboundResult {
  outcome: InboundOutcome
  /** false for a repeat of a text already stored, and for one with no sid */
  stored: boolean
  /** the customer it was given to; null for a number no customer has */
  customerId: string | null
  ambiguous: boolean
}

/** The organization a text to the company number belongs to: the oldest, and today the only one (like the checkout's). */
async function inboundOrganization(db: Database): Promise<string | null> {
  const [org] = await db.select({ id: s.organization.id }).from(s.organization).orderBy(asc(s.organization.createdAt)).limit(1)
  return org?.id ?? null
}

/** The customers who hold this number, the most recently active first (the newest message we sent them, else their own last change). */
async function customersWithPhone(db: Database, organizationId: string, from: string) {
  const people = await db.select().from(s.customer).where(and(eq(s.customer.organizationId, organizationId), inArray(s.customer.phone, phoneForms(from))))
  if (people.length < 2) return people
  const last = new Map<string, number>()
  for (const m of await db.select({ customerId: s.messageLog.customerId, at: s.messageLog.createdAt }).from(s.messageLog).where(and(eq(s.messageLog.organizationId, organizationId), inArray(s.messageLog.customerId, people.map((p) => p.id)))).orderBy(desc(s.messageLog.createdAt)))
    if (!last.has(m.customerId)) last.set(m.customerId, m.at.getTime())
  const active = (c: (typeof people)[number]) => Math.max(last.get(c.id) ?? 0, c.updatedAt.getTime())
  return people.sort((a, b) => active(b) - active(a) || (a.id < b.id ? -1 : 1))
}

/**
 * Everything that happens when someone texts the company number. STOP and START do exactly what they did (`handleInboundText`);
 * then the text is stored once per Twilio sid, given to the customer with that number (the most recently active when several
 * share it, marked ambiguous), and the team is told: unread, with one Home row per conversation, whatever the words are. A text that is
 * only "Cancel" opts the number out (the carriers' word) but may well mean the visit, so a person has to see it. No reply goes to the
 * sender. An opt-out or opt-in word writes no `message.received` event: a changed answer writes the `consent` one, a repeat neither.
 */
export async function receiveInboundText(db: Database, text: InboundText, now = new Date()): Promise<InboundResult> {
  const outcome = await handleInboundText(db, text.from, text.body, now)
  const none: InboundResult = { outcome, stored: false, customerId: null, ambiguous: false }
  const sid = text.sid?.trim()
  const organizationId = await inboundOrganization(db)
  if (!sid || !organizationId) return none

  const fromPhone = normalizePhone(text.from) ?? text.from.trim()
  const matches = await customersWithPhone(db, organizationId, fromPhone)
  const customer = matches[0] ?? null
  const ambiguous = matches.length > 1
  const keyword = outcome === "ignored" ? null : outcome
  const media = Number.parseInt(text.numMedia ?? "0", 10)
  const [added] = await db
    .insert(s.inboundMessage)
    .values({
      organizationId, customerId: customer?.id ?? null, fromPhone, body: text.body.slice(0, BODY_MAX), twilioSid: sid, mediaCount: Number.isFinite(media) && media > 0 ? media : 0, ambiguous, keyword, receivedAt: now,
    })
    .onConflictDoNothing()
    .returning({ id: s.inboundMessage.id })
  if (!added) return { ...none, customerId: customer?.id ?? null, ambiguous }

  const preview = previewOf(text.body)
  if (customer && !keyword) await recordEventSafe(db, { organizationId, about: "customer", aboutId: customer.id, customerId: customer.id, kind: "message.received", detail: { preview, ...(ambiguous ? { ambiguous: true } : {}) }, who: "customer", at: now })
  const conversation = customer ? customerConversationId(customer.id) : phoneConversationId(fromPhone)
  try {
    await raiseReplyAlert(db, organizationId, conversation, `${customer ? fullName(customer) : fromPhone} texted: ${preview || (media > 0 ? "(picture)" : "(no words)")}`, now)
  } catch (error) {
    console.error(`reply alert was not raised: ${error instanceof Error ? error.message : String(error)}`)
  }
  return { outcome, stored: true, customerId: customer?.id ?? null, ambiguous }
}
