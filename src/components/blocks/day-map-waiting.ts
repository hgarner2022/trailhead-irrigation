// The waiting visits' markers on DayMap: dashed circles. Plain ones are silent; `named` ones (proposed, docs/plans/2026-12-31-schedule-map.md) are one per address, say who is there and can be pressed.
import type { Map as MapLibreMap, Marker } from "maplibre-gl"
import type { HollowStop } from "./day-map-helpers"
import { fillPlace } from "./day-map-markers"
import { placeLabel, placeName, placesOf } from "./day-map-places"

export interface Pin {
  marker: Marker
  el: HTMLDivElement
  /** what the element was last drawn from, so an unchanged pin is left alone */
  key: string
}

const HOLLOW_PIN = "flex size-6 cursor-pointer items-center justify-center rounded-full border-2 border-dashed border-navy bg-background shadow-md transition-transform"

/** Draws, redraws and removes the waiting markers in `pins` (kept by id). Returns the points drawn and, when named, the job ids behind each marker. */
export function drawWaiting(
  MarkerClass: typeof Marker,
  map: MapLibreMap,
  pins: globalThis.Map<string, Pin>,
  stops: readonly HollowStop[],
  o: { named: boolean; onHover: (id: string | undefined) => void; onPress: (id: string) => void },
) {
  const list = o.named ? placesOf(stops) : stops.map((h) => ({ ...h, ids: [h.id], names: [h.name] }))
  const keep = new Set(list.map((p) => p.id))
  for (const [id, pin] of pins) {
    if (keep.has(id)) continue
    pin.marker.remove()
    pins.delete(id)
  }
  for (const p of list) {
    const key = o.named ? `${p.lng},${p.lat},${p.ids.length},${placeLabel(p)}` : `${p.lng},${p.lat}`
    const existing = pins.get(p.id)
    if (existing?.key === key) continue
    const el = existing?.el ?? document.createElement("div")
    if (o.named) {
      fillPlace(el, { count: p.ids.length, label: placeLabel(p) })
      el.setAttribute("aria-label", placeName(p))
    }
    if (existing) {
      existing.marker.setLngLat([p.lng, p.lat])
      existing.key = key
      continue
    }
    el.dataset.unscheduled = p.id
    if (o.named) {
      el.style.zIndex = "1"
      el.setAttribute("role", "button")
      el.setAttribute("tabindex", "0")
      // the pressed circle slides to the upper middle, clear of the card that opens over the foot of the map
      const press = () => {
        const marker = pins.get(p.id)?.marker
        if (marker) map.easeTo({ center: marker.getLngLat(), offset: [0, -Math.round(map.getContainer().clientHeight * 0.32)], duration: 300 })
        o.onPress(p.id)
      }
      el.addEventListener("click", (event) => {
        event.stopPropagation()
        press()
      })
      el.addEventListener("keydown", (event) => {
        if (event.key !== "Enter" && event.key !== " ") return
        event.preventDefault()
        press()
      })
    } else {
      el.className = HOLLOW_PIN
      el.setAttribute("aria-hidden", "true")
    }
    el.addEventListener("mouseenter", () => o.onHover(p.id))
    el.addEventListener("mouseleave", () => o.onHover(undefined))
    pins.set(p.id, { marker: new MarkerClass({ element: el }).setLngLat([p.lng, p.lat]).addTo(map), el, key })
  }
  return { list, places: new globalThis.Map(o.named ? list.map((p) => [p.id, p.ids] as const) : []) }
}
