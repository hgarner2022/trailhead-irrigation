import "server-only"
import { and, eq, inArray, or } from "drizzle-orm"
import * as s from "@/db/schema"
import type { Database } from "@/db/types"

/**
 * Puts queue rows that are retrying or gave up back at the front of the line with a fresh count, for one organization.
 * Home's Retry on a failed-task row calls this with the row's ids (a grouped row carries all of them); the cron drain
 * picks them up. Returns how many rows it moved.
 */
export async function retryQueueTasks(db: Database, organizationId: string, ids: string[]): Promise<number> {
  if (ids.length === 0) return 0
  const moved = await db
    .update(s.queueItem)
    .set({ status: "pending", attempts: 0, runAfter: new Date(), lastError: null, claimedAt: null })
    .where(and(eq(s.queueItem.organizationId, organizationId), inArray(s.queueItem.id, ids), or(eq(s.queueItem.status, "pending"), eq(s.queueItem.status, "failed"))))
    .returning({ id: s.queueItem.id, kind: s.queueItem.kind, payload: s.queueItem.payload })
  // A message that gave up is waiting again too, or its task would find nothing to send. What is known of its earlier tries stays on it (`sent_at`).
  const messages = moved.flatMap((q) => (q.kind === "message" && typeof (q.payload as { messageId?: unknown }).messageId === "string" ? [(q.payload as { messageId: string }).messageId] : []))
  if (messages.length) await db.update(s.messageLog).set({ status: "queued" }).where(and(eq(s.messageLog.organizationId, organizationId), eq(s.messageLog.status, "failed"), inArray(s.messageLog.id, messages)))
  return moved.length
}
