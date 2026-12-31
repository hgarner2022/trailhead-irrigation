// Waiting visits on the map grouped by place (docs/plans/2026-12-31-schedule-map.md): several jobs at one address are one circle with a count, not circles stacked out of sight.
import type { HollowStop } from "./day-map-helpers"

export interface Place {
  /** the first job's id: the marker's key */
  id: string
  /** every job at this place */
  ids: string[]
  lat: number
  lng: number
  /** the customers here, each once */
  names: string[]
}

/** Jobs whose points agree to about a metre are one place, in the order given. */
export function placesOf(stops: readonly HollowStop[]): Place[] {
  const at = new Map<string, Place>()
  for (const s of stops) {
    const key = `${s.lat.toFixed(5)},${s.lng.toFixed(5)}`
    const place = at.get(key)
    if (!place) at.set(key, { id: s.id, ids: [s.id], lat: s.lat, lng: s.lng, names: [s.name] })
    else {
      place.ids.push(s.id)
      if (!place.names.includes(s.name)) place.names.push(s.name)
    }
  }
  return [...at.values()]
}

export const placeLabel = (p: Place) => p.names.join(", ")
/** What a screen reader and an agent hear: "Andrea Dalton, 4 unscheduled". */
export const placeName = (p: Place) => `${placeLabel(p)}, ${p.ids.length} unscheduled`
