import "server-only"
import { and, eq, inArray, isNull, ne, or, sql } from "drizzle-orm"
import * as s from "@/db/schema"
import type { Database } from "@/db/types"
import { normalizePhone } from "@/lib/format/contact"

// Two-way texting: a conversation is every text to and from one customer, or from one number no customer has.
// Inbound texts live in `inbound_message`; outbound texts are the `message_log` rows on the sms channel (docs/plans/2026-12-04-two-way-texting-backend.md).

/** The kind of Home row a customer's unread reply raises (`admin_alert`, key = the conversation id). */
export const TEXT_REPLY = "text-reply"

export const PREVIEW_MAX = 120
/** The longest text stored (Twilio's own limit for one inbound message). */
export const BODY_MAX = 1600

export type ConversationRef = { customerId: string } | { phone: string }

export const customerConversationId = (customerId: string) => `customer:${customerId}`
export const phoneConversationId = (phone: string) => `phone:${phone}`

/** Reads a conversation id (`customer:<id>` or `phone:<number>`); null when it is neither. */
export function parseConversationId(id: string): ConversationRef | null {
  if (id.startsWith("customer:") && id.length > 9) return { customerId: id.slice(9) }
  if (id.startsWith("phone:") && id.length > 6) return { phone: id.slice(6) }
  return null
}

/** One line of a text for a list or a Home row: whitespace folded, cut to `PREVIEW_MAX`. */
export function previewOf(body: string, max = PREVIEW_MAX): string {
  const line = body.replace(/\s+/g, " ").trim()
  return line.length > max ? `${line.slice(0, max - 1).trimEnd()}…` : line
}

/** The first and last name as one name. */
export const fullName = (c: { firstName: string; lastName: string | null }) => [c.firstName, c.lastName].filter(Boolean).join(" ")

/** The phones a customer's number could be stored as on an inbound row. */
export const phoneForms = (phone: string): string[] => [...new Set([phone, normalizePhone(phone) ?? phone])]

type InboundRow = typeof s.inboundMessage.$inferSelect

/** The inbound rows of one conversation, oldest first. A row stored with no customer still belongs to a customer who has since been given its number. */
export async function inboundRowsOf(db: Database, organizationId: string, ref: ConversationRef): Promise<InboundRow[]> {
  if ("phone" in ref) {
    return db.select().from(s.inboundMessage).where(and(eq(s.inboundMessage.organizationId, organizationId), eq(s.inboundMessage.fromPhone, ref.phone), isNull(s.inboundMessage.customerId))).orderBy(s.inboundMessage.receivedAt, s.inboundMessage.id)
  }
  const [customer] = await db.select({ phone: s.customer.phone }).from(s.customer).where(and(eq(s.customer.id, ref.customerId), eq(s.customer.organizationId, organizationId)))
  const unlinked = customer?.phone ? and(isNull(s.inboundMessage.customerId), inArray(s.inboundMessage.fromPhone, phoneForms(customer.phone))) : undefined
  return db
    .select()
    .from(s.inboundMessage)
    .where(and(eq(s.inboundMessage.organizationId, organizationId), unlinked ? or(eq(s.inboundMessage.customerId, ref.customerId), unlinked) : eq(s.inboundMessage.customerId, ref.customerId)))
    .orderBy(s.inboundMessage.receivedAt, s.inboundMessage.id)
}

/** Opening a conversation marks it read for the whole team; the Home row for it is cleared. Returns how many texts were newly read. */
export async function markConversationRead(db: Database, organizationId: string, ref: ConversationRef, by: string, now: Date): Promise<number> {
  const unread = (await inboundRowsOf(db, organizationId, ref)).filter((r) => r.readAt === null).map((r) => r.id)
  if (unread.length > 0) await db.update(s.inboundMessage).set({ readAt: now, readBy: by }).where(and(eq(s.inboundMessage.organizationId, organizationId), inArray(s.inboundMessage.id, unread)))
  const id = "phone" in ref ? phoneConversationId(ref.phone) : customerConversationId(ref.customerId)
  await db
    .update(s.adminAlert)
    .set({ resolvedAt: now, updatedAt: now })
    .where(and(eq(s.adminAlert.organizationId, organizationId), eq(s.adminAlert.kind, TEXT_REPLY), inArray(s.adminAlert.key, [id, ...(await unknownIdsOf(db, organizationId, ref))]), isNull(s.adminAlert.resolvedAt), ne(s.adminAlert.message, "Dismissed")))
  return unread.length
}

/** The conversation ids a customer's thread had while their number was unknown. */
async function unknownIdsOf(db: Database, organizationId: string, ref: ConversationRef): Promise<string[]> {
  if ("phone" in ref) return []
  const [c] = await db.select({ phone: s.customer.phone }).from(s.customer).where(and(eq(s.customer.id, ref.customerId), eq(s.customer.organizationId, organizationId)))
  return c?.phone ? [phoneConversationId(c.phone)] : []
}

/** One Home row per conversation: a repeat updates the words and opens the row again (a row that was already open keeps its age). */
export async function raiseReplyAlert(db: Database, organizationId: string, conversationId: string, message: string, now: Date): Promise<void> {
  await db
    .insert(s.adminAlert)
    .values({ organizationId, kind: TEXT_REPLY, key: conversationId, message, createdAt: now })
    .onConflictDoUpdate({
      target: [s.adminAlert.organizationId, s.adminAlert.kind, s.adminAlert.key],
      set: { message, resolvedAt: null, updatedAt: now, createdAt: sql`case when ${s.adminAlert.resolvedAt} is null then ${s.adminAlert.createdAt} else excluded.created_at end` },
    })
}
