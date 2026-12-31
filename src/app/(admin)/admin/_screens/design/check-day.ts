import type { GridBlock } from "@/components/blocks/time-grid-model"
import { driveMinutes, gap, startOf, type OfferLocus } from "@/lib/scheduling/offer"
import { orderStops } from "@/lib/scheduling/order"
import type { Person } from "@/lib/admin/types"
import type { Meta } from "./schedule-prototype-model"

// PROTOTYPE (docs/plans/2026-12-28-scheduling-efficiency-research.md, step 7): one person's day read for two things, a tight gap (less room than the offer rule's own cushion, `gap`) and doubling
// back (a town left and come back to), with an order that drives less, from that person's start point and home again. Drive minutes are the straight-line estimate. It changes nothing. Pure.

export interface CheckStop {
  id: string
  customer: string
  address: string
  town: GridBlock["town"]
  service: string
  start: number
  /** what is wrong between the visit before and this one, in words */
  flags: string[]
}

export interface DayCheck {
  personId: string
  name: string
  /** the visits with a time, as booked */
  stops: CheckStop[]
  tight: number
  back: number
  /** minutes of driving as booked, from the start point and back to it */
  driving: number
  /** an order that drives less, or null when there is none */
  better: { stops: CheckStop[]; driving: number } | null
}

export function checkDay(day: string, person: Person, visits: readonly GridBlock[], meta: Record<string, Meta>, start: OfferLocus = startOf()): DayCheck {
  const at = (b: GridBlock): OfferLocus => ({ town: b.town, point: meta[b.id] ? { lat: meta[b.id]!.lat, lng: meta[b.id]!.lng } : null })
  const mine = visits.filter((b): b is GridBlock & { start: number } => b.day === day && b.personId === person.id && b.start !== null).sort((a, b) => a.start - b.start)
  const stops = mine.map((b, n): CheckStop => {
    const flags: string[] = []
    const prev = mine[n - 1]
    if (prev) {
      const drive = driveMinutes(at(prev), at(b))
      const free = b.start - (prev.start + prev.minutes)
      if (free < 0) flags.push("Overlaps the visit before")
      else if (free < gap(drive)) flags.push(`Tight: ${free} min free, ${Math.round(drive)} min driving`)
      if (prev.town !== b.town && mine.slice(0, n - 1).some((e) => e.town === b.town)) flags.push(`Back to ${b.town}`)
    }
    return { id: b.id, customer: meta[b.id]?.customer ?? b.name, address: meta[b.id]?.address ?? b.title, town: b.town, service: b.service, start: b.start, flags }
  })
  const drivingOf = (ids: readonly string[]) => {
    const path = [start, ...ids.map((id) => at(mine.find((b) => b.id === id)!)), start]
    return Math.round(path.slice(1).reduce((sum, to, n) => sum + driveMinutes(path[n]!, to), 0))
  }
  const driving = drivingOf(mine.map((b) => b.id))
  const order = orderStops(mine.map((b) => ({ id: b.id, lat: at(b).point?.lat ?? null, lng: at(b).point?.lng ?? null })), start.point ?? undefined)
  const shorter = drivingOf(order)
  return {
    personId: person.id,
    name: person.name,
    stops,
    tight: stops.filter((s) => s.flags.some((f) => !f.startsWith("Back to"))).length,
    back: stops.filter((s) => s.flags.some((f) => f.startsWith("Back to"))).length,
    driving,
    better: shorter < driving ? { stops: order.map((id) => ({ ...stops.find((s) => s.id === id)!, flags: [] })), driving: shorter } : null,
  }
}

/** "1 tight gap, doubles back once", or null when the day has neither. */
export function checkWords(checks: readonly DayCheck[]): string | null {
  const tight = checks.reduce((n, c) => n + c.tight, 0)
  const back = checks.reduce((n, c) => n + c.back, 0)
  const parts = [tight ? `${tight} tight ${tight === 1 ? "gap" : "gaps"}` : null, back ? `doubles back ${back === 1 ? "once" : back === 2 ? "twice" : `${back} times`}` : null].filter(Boolean)
  return parts.length ? parts.join(", ") : null
}

export const NOTHING_TO_FLAG = "No tight gaps or doubling back."
