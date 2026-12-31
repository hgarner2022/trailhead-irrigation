// Which Unscheduled visits the Schedule's map draws (docs/plans/2026-12-31-schedule-map.md). Unfiltered, it is what is coming in the next two weeks, judged by the visit's Recommended day, else the
// start of its Preference; a visit with neither is work waiting now. With none that soon it draws them all, so the map still says where they are. The pressed visit is added, never shown alone.

const AHEAD_DAYS = 14

export interface PinJob {
  id: string
  pick?: { day: string }
  preference?: { from: string }
}

export function mapPins<T extends PinJob>(jobs: readonly T[], { today, left, chosen }: { today: string; left: readonly string[] | null; chosen?: T }): { pins: T[]; soonOnly: boolean } {
  const isSoon = (j: T) => {
    const day = j.pick?.day ?? j.preference?.from
    return !day || (Date.parse(day) - Date.parse(today)) / 86_400_000 <= AHEAD_DAYS
  }
  const soon = jobs.filter(isSoon)
  const base = left ? jobs.filter((j) => left.includes(j.id)) : soon.length ? soon : [...jobs]
  const pins = !chosen || base.some((j) => j.id === chosen.id) ? base : [...base, chosen]
  return { pins, soonOnly: !left && soon.length > 0 && pins.every(isSoon) }
}
