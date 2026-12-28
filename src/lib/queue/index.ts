import "server-only"
import { and, eq, gte, inArray, lt, or, sql } from "drizzle-orm"
import * as s from "@/db/schema"
import type { Database } from "@/db/types"

export type QueueKind = (typeof s.queueKindEnum.enumValues)[number]
export type QueueRow = typeof s.queueItem.$inferSelect
export type QueueHandler = (db: Database, item: QueueRow) => Promise<void>

export const MAX_ATTEMPTS = 5

/** A claimed item whose run never reported back (the function was killed) is due again after this many minutes, longer than any function may run. */
export const CLAIM_MINUTES = 15
/** What an item that was killed says: Home's own words for a task with no error (`src/lib/admin/shape.ts`). */
const NO_ERROR = "no error recorded"

/**
 * Items left `claimed` by a run that was killed: due again, or `failed` (which Home shows, with Retry) after the last attempt. A charge is never run again by the clock: it fails at once and waits for a person.
 */
async function releaseKilled(db: Database, kinds: QueueKind[], now: Date): Promise<void> {
  const stale = and(eq(s.queueItem.status, "claimed"), lt(s.queueItem.claimedAt, new Date(now.getTime() - CLAIM_MINUTES * 60_000)), inArray(s.queueItem.kind, kinds))
  await db.update(s.queueItem).set({ status: "failed", lastError: NO_ERROR, updatedAt: now }).where(and(stale, or(gte(s.queueItem.attempts, MAX_ATTEMPTS), eq(s.queueItem.kind, "pass-charge"))))
  await db.update(s.queueItem).set({ status: "pending", lastError: NO_ERROR, runAfter: now, updatedAt: now }).where(stale)
}

/** Add an item; a second item with the same kind and key is ignored, so a repeated trigger queues one job. */
export async function enqueue(db: Database, organizationId: string, kind: QueueKind, key: string, payload: Record<string, unknown> = {}, runAfter = new Date()) {
  const rows = await db.insert(s.queueItem).values({ organizationId, kind, key, payload, runAfter }).onConflictDoNothing().returning({ id: s.queueItem.id })
  return rows.length > 0
}

/** Claim the oldest due item of the given kinds with one atomic UPDATE ... RETURNING, so two drains never run the same item. */
export async function claimNext(db: Database, kinds: QueueKind[], now = new Date()): Promise<QueueRow | undefined> {
  const list = sql.join(kinds.map((k) => sql`${k}`), sql`, `)
  const result = (await db.execute(sql`
    update queue_item set status = 'claimed', claimed_at = ${now}, attempts = attempts + 1, updated_at = ${now}
    where id = (select id from queue_item where status = 'pending' and run_after <= ${now} and kind::text in (${list})
                order by run_after, created_at limit 1 for update skip locked)
    returning id`)) as unknown as { rows: { id: string }[] }
  const id = result.rows[0]?.id
  if (!id) return undefined
  const [row] = await db.select().from(s.queueItem).where(sql`${s.queueItem.id} = ${id}`)
  return row
}

/**
 * Run the due items of `handlers`' kinds; a throw retries with a growing delay until MAX_ATTEMPTS, then the item is `failed` with its error.
 * One batch of `limit` items by default (what a drain after a request does). With `budgetMs` (the crons) it goes on past the batch until nothing is due or that much real
 * time has gone: the clock is read before each item, never during one, so a run ends at the budget plus its last item. A failed item is due later, so it is never taken twice in one run.
 */
export async function drain(db: Database, handlers: Partial<Record<QueueKind, QueueHandler>>, now = () => new Date(), limit = 50, budgetMs = 0) {
  const kinds = Object.keys(handlers) as QueueKind[]
  await releaseKilled(db, kinds, now())
  let done = 0
  let failed = 0
  const started = Date.now()
  for (let i = 0; budgetMs > 0 ? Date.now() - started < budgetMs : i < limit; i++) {
    const item = await claimNext(db, kinds, now())
    if (!item) break
    try {
      await handlers[item.kind]!(db, item)
      await db.update(s.queueItem).set({ status: "done", doneAt: now(), lastError: null }).where(sql`${s.queueItem.id} = ${item.id}`)
      done++
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      const dead = item.attempts >= MAX_ATTEMPTS
      await db.update(s.queueItem)
        .set({ status: dead ? "failed" : "pending", lastError: message.slice(0, 500), runAfter: new Date(now().getTime() + 60_000 * 2 ** item.attempts) })
        .where(sql`${s.queueItem.id} = ${item.id}`)
      failed++
    }
  }
  return { done, failed }
}
