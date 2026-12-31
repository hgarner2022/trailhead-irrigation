import { shortDay } from "@/lib/admin/format"
import { HORIZON_DAYS } from "@/lib/scheduling/offer"
import { addDays } from "@/lib/admin/calendar"
import type { Person } from "@/lib/admin/types"
import type { TownDay } from "@/components/blocks/scheduler-panels-types"
import { dayOpenings } from "./schedule-prototype-find"
import type { ProtoJob, ProtoState } from "./schedule-prototype-model"

// PROTOTYPE (docs/plans/2026-12-28-scheduling-efficiency-research.md, step 6): the soonest day that already has work in a waiting visit's town, with an open time for it. It only suggests:
// nothing is placed or held, and the Recommended time and every other day stay as they were. Pure.

export function townDayFor(job: ProtoJob, i: { state: Pick<ProtoState, "visits" | "timeOff" | "meta">; people: readonly Person[]; today: string }): TownDay | null {
  const from = job.preference?.from ?? addDays(i.today, 1)
  const to = job.preference?.to ?? addDays(i.today, HORIZON_DAYS)
  const days = [...new Set(i.state.visits.filter((v) => v.town === job.town && v.day > i.today && v.day >= from && v.day <= to).map((v) => v.day))].sort()
  const point = typeof job.lat === "number" && typeof job.lng === "number" ? { lat: job.lat, lng: job.lng } : null
  for (const day of days) {
    // least added driving first
    const opening = dayOpenings({ state: i.state, people: i.people, town: job.town, point, minutes: job.minutes, kind: job.kind, today: i.today }, day).openings[0]
    if (opening) return { words: `${job.town} already on ${shortDay(day)}`, opening }
  }
  return null
}
