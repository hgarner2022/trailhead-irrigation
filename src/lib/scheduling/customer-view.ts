/**
 * What a customer may read about an offer (docs/plans/2026-11-25-scheduler-design.md section 5.2): the day, the open start times, and the one time marked
 * `recommended`. Never why: no label, tier, same-town or near count, added minutes, score, person, neighbour or town. Pure, so the one rule is read by the
 * handlers (`visits.areaDays`, `schedule.offerDays`, `schedule.slots`) and by the tests that hold them to it. The office gets the full offer.
 */

export interface CustomerSlot {
  start: string
  end: string
  recommended: boolean
}

export interface CustomerOffer {
  day: string
  slots: CustomerSlot[]
}

/** Each key is copied by name: a field added to the engine's offer later is never read through to a customer. Slots in time order, a day with none left out. */
export function customerOffers(offers: readonly { day: string; slots: readonly { start: string; end: string; recommended: boolean }[] }[]): CustomerOffer[] {
  return offers
    .map((o) => ({ day: o.day, slots: dedupe(o.slots).sort((a, b) => a.start.localeCompare(b.start)) }))
    .filter((o) => o.slots.length > 0)
    .sort((a, b) => a.day.localeCompare(b.day))
}

/** One entry per start (two people free at one start is one choice), recommended when either is. */
function dedupe(slots: readonly { start: string; end: string; recommended: boolean }[]): CustomerSlot[] {
  const byStart = new Map<string, CustomerSlot>()
  for (const x of slots) {
    const have = byStart.get(x.start)
    byStart.set(x.start, { start: x.start, end: x.end, recommended: Boolean(have?.recommended || x.recommended) })
  }
  return [...byStart.values()]
}

/** The keys and words a customer-scope answer must never carry (the test reads every answer for them). */
export const CUSTOMER_FORBIDDEN_KEYS: readonly string[] = ["label", "tier", "same", "near", "best", "added", "addedMinutes", "score", "personId", "personName", "person", "nextTo", "neighbour", "neighbor", "town", "estimated", "startIndex", "conflicts", "forced", "startAddress", "startPointFound", "startLat", "startLng"]
export const CUSTOMER_FORBIDDEN_WORDS: RegExp = /already in|next to|close by|close to|near|soonest|route|drive/i
