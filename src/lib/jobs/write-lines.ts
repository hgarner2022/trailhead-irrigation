// What every writer does with a job's lines: insert them beside the visits with
// the organization's service row attached, cancel a visit's line, reprice it, or
// take it away with its visit. No `server-only` here on purpose: the seed runs
// this under tsx with its own database handle (see `src/db/seed.ts`). It touches
// only the handle it is given. The words and prices come from `lines.ts`.
// neon-http has no interactive transactions, so a visit can exist briefly without its line if the second
// statement fails. Recovery is a retry of the creating call; the reconciliation query is "visits not
// cancelled with no line_item row naming them".
import { and, asc, eq, inArray, isNull, notInArray } from "drizzle-orm"
import * as s from "@/db/schema"
import type { Database } from "@/db/types"
import type { ServiceKind } from "@/lib/services"
import { lineForVisitKind, type Line } from "./lines"

/** A line the writer has attached to its visit. The id is the row's default unless the writer fixes one (the seed uses the backfill's `line_<visit id>`). */
export type VisitLine = Line & { id?: string; visitId?: string | null }

export interface InsertLinesOptions {
  organizationId: string
  jobId: string
  /** the sale's own time; the row's default otherwise */
  now?: Date
  /** keep a row that already holds the id (the seed, run again) */
  keepExisting?: boolean
  /**
   * A Season Pass sale's lines (checkout, office sale, renewal, the July inspection, the seed): always `taxable = false`, whatever the
   * service row says, so the card is charged what the checkout, the confirmation and the pass page show.
   */
  untaxed?: boolean
  /** the lines of an approved quote: what the customer read and approved stands (its description and tax flag), not what the service row says today */
  asQuoted?: boolean
}

/** The organization's service rows the lines name, by key: the id, and the description and taxable flag the row holds at the sale. */
async function servicesByKey(db: Database, organizationId: string, keys: readonly string[]) {
  const unique = [...new Set(keys)]
  const rows = unique.length
    ? await db
        .select({ id: s.service.id, key: s.service.key, description: s.service.description, taxable: s.service.taxable })
        .from(s.service)
        .where(and(eq(s.service.organizationId, organizationId), inArray(s.service.key, unique)))
    : []
  return new Map(rows.map((r) => [r.key, r]))
}

/**
 * Inserts a job's lines. Each takes the organization's service row for its key (none when no service fits), that row's
 * description and taxable flag as they are at the sale (the catalogue's words when the row has none), and the visit it is
 * invoiced after. A pass sale passes `untaxed`: its lines are never taxable.
 */
export async function insertLines(db: Database, { organizationId, jobId, now, keepExisting, untaxed, asQuoted }: InsertLinesOptions, lines: readonly VisitLine[]): Promise<void> {
  if (lines.length === 0) return
  const services = await servicesByKey(db, organizationId, lines.flatMap((l) => (l.serviceKey ? [l.serviceKey] : [])))
  // a moment apart, so the lines read back in the order they were given (every reader sorts by `created_at`, and the job is named by its first)
  const start = (now ?? new Date()).getTime()
  const rows = lines.map((line, i) => {
    const at = new Date(start + i)
    const service = line.serviceKey ? services.get(line.serviceKey) : undefined
    return {
      ...(line.id ? { id: line.id } : {}),
      organizationId,
      jobId,
      serviceId: service?.id ?? null,
      visitId: line.visitId ?? null,
      name: line.name,
      description: (asQuoted ? (line.description ?? service?.description) : (service?.description ?? line.description)) ?? null,
      quantity: line.quantity,
      unitPrice: line.unitPrice,
      taxable: untaxed ? false : asQuoted ? line.taxable : (service?.taxable ?? line.taxable),
      cancelledAt: line.cancelledAt ?? null,
      createdAt: at,
      updatedAt: at,
    }
  })
  const insert = db.insert(s.lineItem).values(rows)
  if (keepExisting) await insert.onConflictDoNothing()
  else await insert
}

/** A skipped or canceled visit's line counts for nothing from now on; a line already canceled keeps its time. */
export async function cancelVisitLines(db: Database, visitIds: readonly string[], now: Date): Promise<void> {
  if (visitIds.length === 0) return
  await db
    .update(s.lineItem)
    .set({ cancelledAt: now, updatedAt: now })
    .where(and(inArray(s.lineItem.visitId, [...visitIds]), isNull(s.lineItem.cancelledAt)))
}

/**
 * Makes the visit come to `price` before tax. Its first live line takes the change and its other lines keep their own prices, so a visit with two lines never comes to twice the
 * amount; a price below what those come to cannot be reached that way, so nothing changes and it answers false. A visit with no live line gets one of its kind.
 */
export async function setVisitLinePrice(db: Database, visit: { id: string; organizationId: string; jobId: string; kind: ServiceKind }, price: number, now: Date): Promise<boolean> {
  const [first, ...rest] = await db.select().from(s.lineItem).where(and(eq(s.lineItem.visitId, visit.id), isNull(s.lineItem.cancelledAt))).orderBy(asc(s.lineItem.createdAt), asc(s.lineItem.id))
  if (first) {
    const left = price - rest.reduce((sum, l) => sum + l.quantity * l.unitPrice, 0)
    if (left < 0) return false
    const each = left / first.quantity
    await db.update(s.lineItem).set({ ...(Number.isInteger(each) ? { unitPrice: each } : { quantity: 1, unitPrice: left }), updatedAt: now }).where(eq(s.lineItem.id, first.id))
    return true
  }
  await insertLines(db, { organizationId: visit.organizationId, jobId: visit.jobId, now }, [{ ...lineForVisitKind(visit.kind, price), visitId: visit.id }])
  return true
}

/** The lines of visits being taken away (a refused day takes a New visit back): gone before the visits they point at. */
export async function deleteVisitLines(db: Database, visitIds: readonly string[]): Promise<void> {
  if (visitIds.length === 0) return
  await db.delete(s.lineItem).where(inArray(s.lineItem.visitId, [...visitIds]))
}

/** The lines of every visit of the jobs given (a held pending pass rebuilt): gone before the visits. */
export async function deleteJobVisitLines(db: Database, jobIds: readonly string[]): Promise<void> {
  if (jobIds.length === 0) return
  const visits = db.select({ id: s.visit.id }).from(s.visit).where(inArray(s.visit.jobId, [...jobIds]))
  await db.delete(s.lineItem).where(inArray(s.lineItem.visitId, visits))
}

/** What `addJobLine` takes: a line the office types or picks from the catalogue, for a job that is already sold. */
export interface NewJobLine {
  organizationId: string
  jobId: string
  name: string
  description?: string | null
  quantity: number
  unitPrice: number
  taxable: boolean
  /** the catalogue service the line was picked from */
  serviceId?: string | null
  now: Date
}

/** The job's one live visit: what its lines are paid for. None when it has no visit yet, or several. */
async function onlyVisitOf(db: Database, jobId: string): Promise<string | null> {
  const live = await db.select({ id: s.visit.id }).from(s.visit).where(and(eq(s.visit.jobId, jobId), notInArray(s.visit.status, ["cancelled", "skipped"])))
  return live.length === 1 ? live[0]!.id : null
}

/**
 * Whether the job has priced work and no visit yet (an approved quote's lines wait on the job until the office adds the visit): its first visit is that work, so it takes these lines and no
 * second price. False once a live visit is there: another visit is work of its own.
 */
export async function hasWaitingLines(db: Database, jobId: string): Promise<boolean> {
  const live = await db.select({ id: s.visit.id }).from(s.visit).where(and(eq(s.visit.jobId, jobId), notInArray(s.visit.status, ["cancelled", "skipped"]))).limit(1)
  if (live.length > 0) return false
  const waiting = await db.select({ id: s.lineItem.id }).from(s.lineItem).where(and(eq(s.lineItem.jobId, jobId), isNull(s.lineItem.visitId), isNull(s.lineItem.cancelledAt))).limit(1)
  return waiting.length > 0
}

/** Moves the job's waiting lines onto its first visit (`to` the visit, `from` null), or back onto the job when that visit is taken away again. */
export async function moveWaitingLines(db: Database, jobId: string, { from, to }: { from: string | null; to: string | null }, now: Date): Promise<void> {
  await db.update(s.lineItem).set({ visitId: to, updatedAt: now }).where(and(eq(s.lineItem.jobId, jobId), from ? eq(s.lineItem.visitId, from) : isNull(s.lineItem.visitId), isNull(s.lineItem.cancelledAt)))
}

/** Adds one line to a sold job and answers the row. On a job with one visit it is paid with that visit, so it goes on it; with no visit yet, or several, it is on the job as a whole. */
export async function addJobLine(db: Database, line: NewJobLine): Promise<typeof s.lineItem.$inferSelect> {
  const { now, ...rest } = line
  const [row] = await db
    .insert(s.lineItem)
    .values({ ...rest, description: rest.description ?? null, serviceId: rest.serviceId ?? null, visitId: await onlyVisitOf(db, rest.jobId), createdAt: now, updatedAt: now })
    .returning()
  return row!
}

/** Changes a line's name, quantity or unit price; a field left out stays. A visit's price is its lines', so nothing else follows. */
export async function updateLineRow(db: Database, line: { id: string }, changes: { name?: string; description?: string | null; quantity?: number; unitPrice?: number }, now: Date): Promise<typeof s.lineItem.$inferSelect> {
  const set = Object.fromEntries(Object.entries(changes).filter(([, v]) => v !== undefined))
  const [row] = await db.update(s.lineItem).set({ ...set, updatedAt: now }).where(eq(s.lineItem.id, line.id)).returning()
  return row!
}

/** Cancels one line: it counts for nothing from now on. */
export async function cancelLineRow(db: Database, line: { id: string }, now: Date): Promise<typeof s.lineItem.$inferSelect> {
  const [row] = await db.update(s.lineItem).set({ cancelledAt: now, updatedAt: now }).where(eq(s.lineItem.id, line.id)).returning()
  return row!
}
