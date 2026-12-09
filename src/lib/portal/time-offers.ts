// The open days a customer's Reschedule shows, with each day's open exact start times, read from what `visits.areaDays` answers. Pure: no I/O, safe for any module.
// A day with no open time is not offered, a start two people have open is one choice, the starts run in time order, and the one the engine ranks first for the day is marked
// (the sheet writes "Recommended" under it, never selects it for the customer).
import type { DayTimeOffer } from "@/lib/booking/day-time"

/** The slice of an `OfferOut` this reads. */
export interface OfferedDay {
  day: string
  slots: readonly { start: string }[]
}

export function timeOffersOf(offers: readonly OfferedDay[]): DayTimeOffer[] {
  return offers
    .filter((o) => o.slots.length > 0)
    .map((o) => {
      const first = o.slots[0]!.start
      const starts = [...new Set(o.slots.map((x) => x.start))].sort()
      return { day: o.day, times: starts.map((start) => (start === first ? { start, best: true } : { start })) }
    })
    .sort((a, b) => a.day.localeCompare(b.day))
}

/** "10:30" from the visit's exact time as the API words it ("10:30 am"); null when it has none. */
export function startOfPhrase(phrase: string | null | undefined): string | null {
  const m = phrase?.match(/^(\d{1,2}):(\d{2}) (am|pm)$/)
  if (!m) return null
  const h = (Number(m[1]) % 12) + (m[3] === "pm" ? 12 : 0)
  return `${String(h).padStart(2, "0")}:${m[2]}`
}
