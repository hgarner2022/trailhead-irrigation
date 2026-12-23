import "server-only"
import { noticeFrom } from "@/api/v1/schedule/offers"
import { and, eq, gt, inArray, like, lte, or, sql } from "drizzle-orm"
import { ApiError } from "@/api/core/errors"
import type { Ctx } from "@/api/core/context"
import * as s from "@/db/schema"
import type { Database } from "@/db/types"
import { loadOpenDays } from "./offers"
import { routePeople } from "@/api/v1/people/handlers"
import { today } from "@/api/v1/shared"
import type { Town } from "@/lib/admin/types"
import { SLOT_REFUSAL } from "./book-time"

/** How long a slot stays held while someone finishes booking (docs/plans/2026-11-18-scheduling-engine-design.md, section 4.4: ten minutes). */
export const HOLD_MINUTES = 10
/** A booking that keeps calling renews its hold, but never past this long from the first call, so one open page cannot hold a slot all day. */
export const HOLD_LIFETIME_MINUTES = 30
/** The most slots one caller may hold at once (two Season Pass visits, twice over): a caller past it is refused until a hold runs out. */
export const MAX_HELD_SLOTS = 4

/** The most slots that may be held at once by every anonymous caller together, so a flood of callers cannot take the schedule's open times (a caller with a hold of its own may still renew it). */
export const MAX_PUBLIC_HOLDS = 30

const MS = 60_000

/** Who is holding: the signed-in customer, a key, or the anonymous checkout's client address. */
export function holderOf(ctx: Pick<Ctx, "principal" | "clientIp">): string {
  const p = ctx.principal
  if (p.kind === "public") return `ip:${ctx.clientIp ?? "unknown"}`
  if (p.kind === "person") return p.customerId ? `customer:${p.customerId}` : `person:${p.id}`
  return `key:${p.id}`
}

export interface HoldRequest {
  kind: "turn-on" | "inspection" | "blowout" | "repair" | "install" | "water-efficiency" | string
  serviceKey?: string
  town: Town
  zones?: number
  /** a pass for a later season starts on January 1 of it */
  season?: number
  day: string
  start: string
  personId?: string
}

export interface HeldSlot {
  day: string
  start: string
  personId: string
  personName: string
  expiresAt: string
}

/**
 * Holds every slot asked for, or none. Each slot must be open by the one offer rule (`loadOpenDays`, which already treats other callers' holds as busy), so a held slot
 * is never offered to anyone else. A second call with the same `bookingKey` renews the slots it names (up to `HOLD_LIFETIME_MINUTES` from the first) and lets go of the ones it
 * does not. A hold that has run out is gone the moment it has (it is read as expired and its row is replaced by the next holder; no job removes it).
 */
export async function holdSlots(ctx: Ctx, bookingKey: string, slots: HoldRequest[]): Promise<HeldSlot[]> {
  const { db, organizationId, now } = ctx
  const holder = holderOf(ctx)
  const expires = new Date(now.getTime() + HOLD_MINUTES * MS)
  await db.delete(s.slotHold).where(and(eq(s.slotHold.organizationId, organizationId), lte(s.slotHold.expiresAt, now)))

  const mine = await db.select().from(s.slotHold).where(and(eq(s.slotHold.organizationId, organizationId), eq(s.slotHold.holder, holder)))
  const sameBooking = mine.filter((h) => h.bookingKey === bookingKey)
  const others = mine.length - sameBooking.length
  if (others + slots.length > MAX_HELD_SLOTS) throw new ApiError("rate_limited", "Too many requests. Wait a minute and try again.", [{ path: "reason", message: "slow-down" }])

  if (ctx.principal.kind === "public") {
    const [all] = await db.select({ n: sql<number>`count(*)::int` }).from(s.slotHold).where(and(eq(s.slotHold.organizationId, organizationId), gt(s.slotHold.expiresAt, now), like(s.slotHold.holder, "ip:%")))
    if ((all?.n ?? 0) - sameBooking.length + slots.length > MAX_PUBLIC_HOLDS) throw new ApiError("rate_limited", "Too many times are being held right now. Try again in a few minutes.", [{ path: "reason", message: "holds-full" }])
  }

  const resolved: { req: HoldRequest; personId: string; minutes: number; kind: string }[] = []
  for (const req of slots) {
    const { inputs, open } = await loadOpenDays(db, { organizationId, kind: req.kind, serviceKey: req.serviceKey, town: req.town, zones: req.zones, season: req.season, seasonWindow: true, today: today(ctx), noticeFrom: noticeFrom(ctx), holder, now }, 120)
    const slot = open.find((o) => o.day === req.day)?.slots.find((x) => x.start === req.start && (!req.personId || x.personId === req.personId))
    if (!slot) throw new ApiError("unprocessable", SLOT_REFUSAL)
    resolved.push({ req, personId: slot.personId, minutes: inputs.service.minutes, kind: req.kind })
  }

  const inserted: string[] = []
  const out: HeldSlot[] = []
  try {
    for (const r of resolved) {
      const first = sameBooking.find((h) => h.personId === r.personId && h.day === r.req.day && h.startTime === r.req.start)?.createdAt ?? now
      const until = new Date(Math.min(expires.getTime(), first.getTime() + HOLD_LIFETIME_MINUTES * MS))
      // One row per slot: a conflict is taken over only by its holder or once it has run out; anyone else's live hold refuses this one.
      const [row] = await db
        .insert(s.slotHold)
        .values({ organizationId, personId: r.personId, day: r.req.day, startTime: r.req.start, minutes: r.minutes, holder, bookingKey, kind: r.kind, expiresAt: until, createdAt: now })
        .onConflictDoUpdate({
          target: [s.slotHold.organizationId, s.slotHold.personId, s.slotHold.day, s.slotHold.startTime],
          set: { holder, bookingKey, minutes: r.minutes, kind: r.kind, expiresAt: until },
          setWhere: or(eq(s.slotHold.holder, holder), lte(s.slotHold.expiresAt, now)),
        })
        .returning()
      if (!row) throw new ApiError("unprocessable", SLOT_REFUSAL)
      if (!sameBooking.some((h) => h.id === row.id)) inserted.push(row.id)
      out.push({ day: row.day, start: row.startTime, personId: row.personId, personName: "", expiresAt: row.expiresAt.toISOString() })
    }
  } catch (error) {
    if (inserted.length) await db.delete(s.slotHold).where(inArray(s.slotHold.id, inserted))
    throw error
  }
  // what this booking held before and no longer asks for is let go
  const kept = new Set(out.map((h) => `${h.personId}|${h.day}|${h.start}`))
  const drop = sameBooking.filter((h) => !kept.has(`${h.personId}|${h.day}|${h.startTime}`)).map((h) => h.id)
  if (drop.length) await db.delete(s.slotHold).where(inArray(s.slotHold.id, drop))
  const names = new Map((await routePeople({ db, organizationId })).map((p) => [p.id, p.name]))
  return out.map((h) => ({ ...h, personName: names.get(h.personId) ?? "" }))
}

/** Uses up the caller's hold on a slot once the booking is saved. Nothing else is touched; a slot the caller did not hold is left alone. */
export async function consumeHold(db: Database, ctx: Pick<Ctx, "organizationId" | "principal" | "clientIp">, slot: { personId: string; day: string; start: string }): Promise<void> {
  await db.delete(s.slotHold).where(and(eq(s.slotHold.organizationId, ctx.organizationId), eq(s.slotHold.holder, holderOf(ctx)), eq(s.slotHold.personId, slot.personId), eq(s.slotHold.day, slot.day), eq(s.slotHold.startTime, slot.start)))
}
