import type { BookingFact, DayFact } from "./efficiency-model"

// SAMPLE data for the efficiency report prototype: two people (Ryan and a second tech), a fall blowout season, Sep 6 to Nov 9, 2027. Blowouts are 30 minutes,
// repairs 60, a working day 9 to 5. Built by a fixed rule, so every story and test reads the same numbers. Nobody's real visits.

export const EFFICIENCY_TODAY = "2027-11-10"

const TOWNS = ["Erie", "Longmont", "Lafayette", "Louisville", "Broomfield", "Firestone"] as const
const PEOPLE = ["person-ryan", "person-second"] as const
const BLOWOUT = 30
const REPAIR = 60

const addDays = (day: string, n: number) => {
  const date = new Date(`${day}T12:00:00Z`)
  date.setUTCDate(date.getUTCDate() + n)
  return date.toISOString().slice(0, 10)
}

/** how many blowouts a full day holds in each week of the season: a slow September, a full October and early November */
const BLOWOUTS_BY_WEEK = [1, 2, 2, 5, 8, 9, 10, 9, 9, 8]

function sampleDays(): DayFact[] {
  const out: DayFact[] = []
  BLOWOUTS_BY_WEEK.forEach((load, w) => {
    for (let d = 0; d < 5; d++) {
      const day = addDays("2027-09-06", w * 7 + d)
      PEOPLE.forEach((personId, p) => {
        const n = w + d + p
        const blowouts = Math.max(0, load - p - (n % 3 === 0 ? 1 : 0))
        const repairs = load < 5 ? 2 + (n % 2) : n % 4 === 0 ? 1 : 0
        const home = TOWNS[n % TOWNS.length]!
        const mixed = n % 3 !== 1
        const visits = [
          ...Array.from({ length: blowouts }, (_, i) => ({ minutes: BLOWOUT, town: mixed && i % 4 === 3 ? TOWNS[(n + 1) % TOWNS.length]! : home })),
          ...Array.from({ length: repairs }, () => ({ minutes: REPAIR, town: home })),
        ]
        if (visits.length === 0) return
        out.push({ day, personId, visits, driveMinutes: 30 + visits.length * (mixed ? 8 : 5) + (load < 5 ? 25 : 0), workMinutes: 480 })
      })
    }
  })
  return out
}

export const SAMPLE_DAYS: readonly DayFact[] = sampleDays()

/** a few customer bookings a week, about six in ten of them on the Recommended time */
export const SAMPLE_BOOKINGS: readonly BookingFact[] = BLOWOUTS_BY_WEEK.flatMap((load, w) =>
  Array.from({ length: load + 2 }, (_, i) => ({ day: addDays("2027-09-06", w * 7 + (i % 5)), tookRecommended: (w + i) % 5 < 3 })),
)

/** the first week of the report's life: three days with visits and no booking with a record yet */
export const EARLY_TODAY = "2027-09-09"
export const EARLY_DAYS: readonly DayFact[] = SAMPLE_DAYS.filter((d) => d.day < EARLY_TODAY)
