import "server-only"
import { and, asc, eq, inArray, isNull } from "drizzle-orm"
import * as s from "@/db/schema"
import { customerConversationId, phoneConversationId } from "@/lib/messaging/conversations"
import type { Ctx } from "../../core/context"
import { canSee, isTech } from "../visible"

// Which conversation a reply belongs to and who may see it, in ONE place: the inbox (`loadThreads` in handlers.ts) and the top bar's badge
// (`countUnreadConversations`) both read these, so the badge can never disagree with the list's own unread count.

/** The customer who now holds each number, for replies stored with no customer. When several share a number, the lowest id (the same one every time). */
export async function phoneOwners(ctx: Pick<Ctx, "db" | "organizationId">, phones: readonly string[]): Promise<Map<string, string>> {
  const byPhone = new Map<string, string>()
  if (phones.length === 0) return byPhone
  const owners = await ctx.db.select({ id: s.customer.id, phone: s.customer.phone }).from(s.customer).where(and(eq(s.customer.organizationId, ctx.organizationId), inArray(s.customer.phone, [...new Set(phones)]))).orderBy(asc(s.customer.id))
  for (const o of owners) if (o.phone && !byPhone.has(o.phone)) byPhone.set(o.phone, o.id)
  return byPhone
}

/** The customer a reply's conversation is with: the one stored on it, else the one who now holds its number, else nobody (an unknown number). */
export const replyCustomer = (row: { customerId: string | null; fromPhone: string }, owners: ReadonlyMap<string, string>): string | null => row.customerId ?? owners.get(row.fromPhone) ?? null

/** The conversation id: `customer:<id>`, or `phone:<number>` for a number no customer has. */
export const conversationIdOf = (customerId: string | null, phone: string) => (customerId ? customerConversationId(customerId) : phoneConversationId(phone))

/** Everyone but a tech sees every conversation; a tech only those of customers inside their scope (`visible.ts`), never an unknown number. */
export const seesConversation = (ctx: Pick<Ctx, "principal">, customerId: string | null) => !isTech(ctx) || (customerId !== null && canSee(ctx, "customer", customerId))

/**
 * How many conversations have an unread reply, as the caller may see them: the number `conversations.list` answers as `unreadCount`, read with one small query
 * (the unread replies' customer and number, distinct) and, only when one of them has no customer, a second for who holds those numbers now. A conversation is
 * unread when a reply in it has not been read, so only the unread replies are read. The caller loads a tech's scope first (`loadVisibleScope`, as `callApi` does before a handler); a tech whose scope was never loaded counts nothing.
 */
export async function countUnreadConversations(ctx: Ctx): Promise<number> {
  const unread = await ctx.db
    .selectDistinct({ customerId: s.inboundMessage.customerId, fromPhone: s.inboundMessage.fromPhone })
    .from(s.inboundMessage)
    .where(and(eq(s.inboundMessage.organizationId, ctx.organizationId), isNull(s.inboundMessage.readAt)))
  const owners = await phoneOwners(ctx, unread.filter((r) => r.customerId === null).map((r) => r.fromPhone))
  const ids = new Set<string>()
  for (const r of unread) {
    const customerId = replyCustomer(r, owners)
    if (seesConversation(ctx, customerId)) ids.add(conversationIdOf(customerId, r.fromPhone))
  }
  return ids.size
}
