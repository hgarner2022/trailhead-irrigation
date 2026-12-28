import "server-only"
import { noticeFrom } from "@/api/v1/schedule/offers"
import { and, eq, gt, inArray, like, lte, or, sql } from "drizzle-orm"
import { ApiError } from "@/api/core/errors"
import type { Ctx } from "@/api/core/context"
import * as s from "@/db/schema"
import type { Database } from "@/db/types"
import { loadOfferShared, loadOpenDays } from "./offers"
import { today } from "@/api/v1/shared"
import type { Town } from "@/lib/admin/types"
import type { LatLng } from "../order"
import { loadBookingLimits } from "@/lib/settings/server/booking-limits"
import { SLOT_REFUSAL } from "./book-time"

// How long a time is held, how long it may be renewed and how many one caller and everyone together may hold are settings (`settings.bookingLimits`: `holdMinutes`,
// `holdLifetimeMinutes`, `heldTimesPerCaller`, `heldTimesSite`), read here on every call. The cap on everyone together keeps a flood of callers from taking the schedule's open
// times; a caller with a hold of its own may still renew it.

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
  /** the customer's own point (`streetPoint`), so a hold is checked as the offer and the booking are */
  point?: LatLng | null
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
 * is never offered to anyone else. A second call with the same `bookingKey` renews the slots it names (up to the saved `holdLifetimeMinutes` from the first) and lets go of the ones it
 * does not. A hold that has run out is gone the moment it has (it is read as expired and its row is replaced by the next holder; no job removes it).
 */
export async function holdSlots(ctx: Ctx, bookingKey: string, slots: HoldRequest[]): Promise<HeldSlot[]> {
  const { db, organizationId, now } = ctx
  const holder = holderOf(ctx)
  const limits = await loadBookingLimits(db, organizationId)
  const expires = new Date(now.getTime() + limits.holdMinutes * MS)
  const wait = limits.holdMinutes * 60
  // more in one call than a caller may ever hold: waiting would not help, so it is the input that is refused
  if (slots.length > limits.heldTimesPerCaller) throw new ApiError("invalid", "The input did not match the schema", [{ path: "slots", message: `Too big: expected array to have <=${limits.heldTimesPerCaller} items` }])
  await db.delete(s.slotHold).where(and(eq(s.slotHold.organizationId, organizationId), lte(s.slotHold.expiresAt, now)))

  const mine = await db.select().from(s.slotHold).where(and(eq(s.slotHold.organizationId, organizationId), eq(s.slotHold.holder, holder)))
  const sameBooking = mine.filter((h) => h.bookingKey === bookingKey)
  const others = mine.length - sameBooking.length
  if (others + slots.length > limits.heldTimesPerCaller) throw new ApiError("rate_limited", "Too many requests. Wait a minute and try again.", [{ path: "reason", message: "slow-down" }], wait)

  if (ctx.principal.kind === "public") {
    const [all] = await db.select({ n: sql<number>`count(*)::int` }).from(s.slotHold).where(and(eq(s.slotHold.organizationId, organizationId), gt(s.slotHold.expiresAt, now), like(s.slotHold.holder, "ip:%")))
    if ((all?.n ?? 0) - sameBooking.length + slots.length > limits.heldTimesSite) throw new ApiError("rate_limited", "Too many times are being held right now. Try again in a few minutes.", [{ path: "reason", message: "holds-full" }], wait)
  }

  const resolved: { req: HoldRequest; personId: string; minutes: number; kind: string }[] = []
  // the organization's schedule is read once for every slot asked (nothing is held until each has been found open)
  const shared = await loadOfferShared(db, organizationId, slots.map((req) => ({ today: today(ctx), season: req.season })), now)
  for (const req of slots) {
    const { inputs, open } = await loadOpenDays(db, { organizationId, kind: req.kind, serviceKey: req.serviceKey, town: req.town, point: req.point, zones: req.zones, season: req.season, seasonWindow: true, today: today(ctx), noticeFrom: noticeFrom(ctx), holder, now }, 120, shared)
    const slot = open.find((o) => o.day === req.day)?.slots.find((x) => x.start === req.start && (!req.personId || x.personId === req.personId))
    if (!slot) throw new ApiError("unprocessable", SLOT_REFUSAL)
    resolved.push({ req, personId: slot.personId, minutes: inputs.service.minutes, kind: req.kind })
  }

  const inserted: string[] = []
  const out: HeldSlot[] = []
  try {
    for (const r of resolved) {
      const first = sameBooking.find((h) => h.personId === r.personId && h.day === r.req.day && h.startTime === r.req.start)?.createdAt ?? now
      const until = new Date(Math.min(expires.getTime(), first.getTime() + limits.holdLifetimeMinutes * MS))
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
  const names = new Map(shared.people.map((p) => [p.id, p.name]))
  return out.map((h) => ({ ...h, personName: names.get(h.personId) ?? "" }))
}

/** Uses up the caller's hold on a slot once the booking is saved. Nothing else is touched; a slot the caller did not hold is left alone. */
export async function consumeHold(db: Database, ctx: Pick<Ctx, "organizationId" | "principal" | "clientIp">, slot: { personId: string; day: string; start: string }): Promise<void> {
  await db.delete(s.slotHold).where(and(eq(s.slotHold.organizationId, ctx.organizationId), eq(s.slotHold.holder, holderOf(ctx)), eq(s.slotHold.personId, slot.personId), eq(s.slotHold.day, slot.day), eq(s.slotHold.startTime, slot.start)))
}
