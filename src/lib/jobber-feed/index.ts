import "server-only"
import { and, eq, gt, inArray, isNotNull, like, lt, or, sql } from "drizzle-orm"
import * as s from "@/db/schema"
import type { Database } from "@/db/types"
import { zonedToUtc } from "@/lib/admin/calendar"
import { feedWindow, parseIcs, type FeedEvent } from "./ical"

export const FEED_ZONE = "America/Denver"
/** Every mirror row this module writes has an id starting with this and the person's id. */
export const feedPrefix = (personId: string) => `feed:${personId}:`

/** The key a busy row written before people existed carries in its id (`feed:truck-1:<uid>`): the person's id without the `person_` prefix migration 0010 gave it. Null for an id that has no such prefix. */
const oldKeyOf = (personId: string): string | null => (personId.startsWith("person_") ? personId.slice("person_".length) : null)
/** This person's own busy rows, under either key. */
const rowsOf = (personId: string) => {
  const oldKey = oldKeyOf(personId)
  return or(like(s.jobberVisit.id, `${feedPrefix(personId)}%`), oldKey ? like(s.jobberVisit.id, `${feedPrefix(oldKey)}%`) : undefined)
}

export interface FeedBlock { id: string; personId: string; startAt: Date; endAt: Date; title: string }

/** A person who reads a Jobber calendar feed: what the sync and the cron take. */
export interface FeedPerson { id: string; organizationId: string; calendarFeedUrl: string | null }

const midnight = (day: string) => zonedToUtc(Number(day.slice(0, 4)), Number(day.slice(5, 7)), Number(day.slice(8, 10)), 0, 0, 0, FEED_ZONE)
const nextDay = (day: string) => new Date(Date.parse(`${day}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10)

/**
 * Events to busy blocks. A timed event is one block; an all-day event is one block per day it covers, midnight to midnight Mountain, so it takes the whole working day whatever
 * the person's hours are. An item that repeats has one block per occurrence, each with its own id. Two different events with one UID both stand.
 */
export function toBlocks(personId: string, events: FeedEvent[]): FeedBlock[] {
  const out = new Map<string, FeedBlock>()
  const add = (b: FeedBlock) => {
    const have = out.get(b.id)
    const id = have && have.startAt.getTime() !== b.startAt.getTime() ? `${b.id}:${b.startAt.toISOString()}` : b.id
    out.set(id, { ...b, id })
  }
  for (const e of events) {
    const id = `${feedPrefix(personId)}${e.uid}${e.occurrence ? `:${e.occurrence}` : ""}`
    if (!e.allDay) { add({ id, personId, startAt: e.start!, endAt: e.end!, title: e.title }); continue }
    for (let day = e.startDay!; day < e.endDay!; day = nextDay(day)) add({ id: `${id}:${day}`, personId, title: e.title, startAt: midnight(day), endAt: midnight(nextDay(day)) })
  }
  return [...out.values()]
}

/**
 * Fetch an iCal feed, always over https (`webcal://` and the `http://` link Jobber hands out are the same address). The link is private: no error from here ever carries it,
 * because a queue item's error is shown on Home. Injectable so tests never touch the network.
 */
export async function fetchFeed(url: string, fetchImpl: typeof fetch = fetch, timeoutMs = 15_000): Promise<string> {
  let status: number
  let text: string
  try {
    const res = await fetchImpl(url.replace(/^(webcal|http):/i, "https:"), { headers: { accept: "text/calendar" }, signal: AbortSignal.timeout(timeoutMs), cache: "no-store" })
    status = res.status
    text = res.ok ? await res.text() : ""
  } catch {
    throw new Error("calendar feed did not answer")
  }
  if (status < 200 || status > 299) throw new Error(`calendar feed answered ${status}`)
  if (!/BEGIN:VCALENDAR/i.test(text)) throw new Error("calendar feed is not an iCalendar document")
  return text
}

// When each person's feed was last read: one `sync_run` row a person (kind "feed"), written over and over. `started_at` is the last try, `finished_at` the last time it worked.
const FEED_RUN = "feed"
const runId = (personId: string) => `feed:${personId}`

/**
 * Mirror one person's feed into `jobber_visit` as busy blocks (`is_block`, id `feed:<person id>:<uid>`), keyed by event uid so a
 * re-run updates in place; blocks that left the feed are deleted. Rows from other sources are never touched. The delete runs
 * only after every upsert succeeded, so a failed run leaves the old blocks standing. Blocks written before people existed sit
 * under the old truck key (`feed:truck-1:`, the person's id without `person_`); the first run under the person's id replaces them.
 * Whether it worked is kept on the person's `sync_run` row; a run that works also closes the Home rows of the ones that did not.
 */
export async function syncPersonFeed(db: Database, person: FeedPerson, deps: { fetch?: typeof fetch; now?: Date; timeoutMs?: number } = {}) {
  if (!person.calendarFeedUrl) return { upserted: 0, removed: 0 }
  const started = deps.now ?? new Date()
  const run = { id: runId(person.id), organizationId: person.organizationId, kind: FEED_RUN, startedAt: started }
  let blocks: FeedBlock[]
  try {
    blocks = toBlocks(person.id, parseIcs(await fetchFeed(person.calendarFeedUrl, deps.fetch, deps.timeoutMs), FEED_ZONE, feedWindow(started)))
  } catch (error) {
    const failed = { status: "failed" as const, error: error instanceof Error ? error.message : "calendar feed did not answer" }
    await db.insert(s.syncRun).values({ ...run, ...failed }).onConflictDoUpdate({ target: s.syncRun.id, set: { startedAt: started, ...failed } })
    throw error
  }
  for (let i = 0; i < blocks.length; i += 100) {
    const rows = blocks.slice(i, i + 100).map((b) => ({
      id: b.id, organizationId: person.organizationId, title: b.title, startAt: b.startAt, endAt: b.endAt, isBlock: true, syncedAt: started,
    }))
    await db.insert(s.jobberVisit).values(rows).onConflictDoUpdate({
      target: s.jobberVisit.id,
      // the later of the two reads: two reads at once never make one delete what the other just wrote
      set: { title: sql`excluded.title`, startAt: sql`excluded.start_at`, endAt: sql`excluded.end_at`, syncedAt: sql`greatest(excluded.synced_at, ${s.jobberVisit.syncedAt})`, isBlock: sql`excluded.is_block` },
    })
  }
  const gone = await db.delete(s.jobberVisit)
    .where(and(eq(s.jobberVisit.organizationId, person.organizationId), eq(s.jobberVisit.isBlock, true), rowsOf(person.id), lt(s.jobberVisit.syncedAt, started)))
    .returning({ id: s.jobberVisit.id })
  const ok = { status: "ok" as const, finishedAt: started, error: null, counts: { blocks: blocks.length } }
  await db.insert(s.syncRun).values({ ...run, ...ok }).onConflictDoUpdate({ target: s.syncRun.id, set: { startedAt: started, ...ok } })
  await closeFeedProblems(db, person)
  return { upserted: blocks.length, removed: gone.length }
}

/** The feed works again (or has no link any more): the tasks that failed on it are done, so Home stops listing them. */
async function closeFeedProblems(db: Database, person: Pick<FeedPerson, "id" | "organizationId">): Promise<void> {
  await db.update(s.queueItem).set({ status: "done", lastError: null })
    .where(and(eq(s.queueItem.organizationId, person.organizationId), eq(s.queueItem.kind, "jobber-feed-sync"), like(s.queueItem.key, `${person.id}:%`), isNotNull(s.queueItem.lastError), inArray(s.queueItem.status, ["pending", "failed"])))
}

/** The link changed: what was known about the old one is forgotten, and with no link left its busy blocks go too. */
export async function forgetFeed(db: Database, person: FeedPerson): Promise<void> {
  await db.delete(s.syncRun).where(eq(s.syncRun.id, runId(person.id)))
  await closeFeedProblems(db, person)
  if (!person.calendarFeedUrl) await db.delete(s.jobberVisit).where(and(eq(s.jobberVisit.organizationId, person.organizationId), eq(s.jobberVisit.isBlock, true), rowsOf(person.id)))
}

/** Whether the office should hear that a person's feed cannot be read: it never worked, or it last worked more than `alertHours` ago. */
export async function feedDown(db: Database, personId: string, alertHours: number, now = new Date()): Promise<boolean> {
  const [run] = await db.select({ ok: s.syncRun.finishedAt }).from(s.syncRun).where(eq(s.syncRun.id, runId(personId)))
  return !run?.ok || now.getTime() - run.ok.getTime() >= alertHours * 3_600_000
}

/** How long an offer waits for Jobber before it goes on with the last good copy, and how long after a try nobody tries again. */
const OFFER_TIMEOUT_MS = 4_000
const RETRY_AFTER_MS = 2 * 60_000
/** Reads under way in this process: a second offer waits for the first one's read instead of going on without it. */
const reading = new Map<string, Promise<unknown>>()

/**
 * Before an offer: reads again each feed last read more than `refreshMinutes` ago. One caller reads a feed at a time (the try is claimed on its `sync_run` row) and a failed read is
 * left alone for two minutes. It never throws and never holds an offer longer than the timeout: on any trouble the last good copy stands.
 */
export async function refreshStaleFeeds(db: Database, people: readonly FeedPerson[], opts: { refreshMinutes: number; now?: Date; fetch?: typeof fetch }): Promise<void> {
  const fed = people.filter((p) => p.calendarFeedUrl)
  if (fed.length === 0) return
  const now = opts.now ?? new Date()
  try {
    const runs = new Map((await db.select().from(s.syncRun).where(inArray(s.syncRun.id, fed.map((p) => runId(p.id))))).map((r) => [r.id, r]))
    await Promise.all(fed.map(async (person) => {
      const run = runs.get(runId(person.id))
      if (run?.finishedAt && now.getTime() - run.finishedAt.getTime() < opts.refreshMinutes * 60_000) return
      const under = reading.get(person.id)
      if (under) return void (await under)
      const read = (async () => {
        const [claimed] = await db.insert(s.syncRun).values({ id: runId(person.id), organizationId: person.organizationId, kind: FEED_RUN, startedAt: now, status: "running" })
          .onConflictDoUpdate({ target: s.syncRun.id, set: { startedAt: now, status: "running" }, setWhere: lt(s.syncRun.startedAt, new Date(now.getTime() - RETRY_AFTER_MS)) })
          .returning({ id: s.syncRun.id })
        if (claimed) await syncPersonFeed(db, person, { fetch: opts.fetch, now, timeoutMs: OFFER_TIMEOUT_MS })
      })().catch(() => undefined)
      reading.set(person.id, read)
      await read
      reading.delete(person.id)
    }))
  } catch {
    // the last good copy stands
  }
}

/** The people in service of an organization (or of every organization) that have a feed URL. */
export async function peopleWithFeed(db: Database, organizationId?: string): Promise<FeedPerson[]> {
  return db.select({ id: s.person.id, organizationId: s.person.organizationId, calendarFeedUrl: s.person.calendarFeedUrl }).from(s.person)
    .where(and(isNotNull(s.person.calendarFeedUrl), eq(s.person.active, true), organizationId ? eq(s.person.organizationId, organizationId) : undefined))
}

/**
 * The busy blocks on or after `from` (an instant) for an organization's people, as the calendar helpers take them. A block's
 * person is the key inside its id (`feed:<key>:<uid>`): a person's id, or for a row written before people existed the old truck
 * key ("truck-1"), which names the person `person_<key>`. A block nobody owns is left out.
 */
export async function loadBlocks(db: Database, organizationId: string, from: Date, to?: Date) {
  const [rows, people] = await Promise.all([
    db.select().from(s.jobberVisit).where(and(eq(s.jobberVisit.organizationId, organizationId), eq(s.jobberVisit.isBlock, true), isNotNull(s.jobberVisit.startAt), gt(s.jobberVisit.endAt, from), to ? lt(s.jobberVisit.startAt, to) : undefined)),
    db.select({ id: s.person.id }).from(s.person).where(eq(s.person.organizationId, organizationId)),
  ])
  const ids = new Set(people.map((p) => p.id))
  const personOf = (key: string | undefined) => (key ? (ids.has(key) ? key : ids.has(`person_${key}`) ? `person_${key}` : undefined) : undefined)
  return rows
    .flatMap((r) => {
      const personId = personOf(/^feed:([^:]+):/.exec(r.id)?.[1])
      return personId ? [{ personId, startAt: r.startAt!.toISOString(), endAt: r.endAt!.toISOString(), title: r.title ?? "Busy" }] : []
    })
}
