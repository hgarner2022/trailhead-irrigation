"use client"

import { useEffect, useRef, useState } from "react"
import { MapPinOff } from "lucide-react"
import type { Map as MapLibreMap, Marker } from "maplibre-gl"
import "maplibre-gl/dist/maplibre-gl.css"
import "mapbox-gl/dist/mapbox-gl.css"
import { cn } from "@/lib/utils"
import type { Person, Visit } from "@/lib/admin/types"
import { loadMapLibrary, webglSupported } from "./day-map-style"
import { EmptyState } from "./EmptyState"
import { fillMarker, focusMarker, hereElement, officeMarkers, placeMarkerLabels, spreadPoints, startLabel, type MarkerMode } from "./day-map-markers"
import { hasPoint, personClass, routeNumbers, stopLine, stopsDescription, townBounds, type HollowStop } from "./day-map-helpers"

// One day's stops on real geography (Home, the Schedule's Map panel and Day view, the team app's Home): Mapbox's map (day-map-style.ts) and ONE numbered pin per visit in its person's colour
// (the number is the stop's place in that person's route) with its start time beside it, a check once done, the next one emphasised. No route lines and no patches (the owner rejected them, Dec 3 2026);
// pins that would sit on top of each other are moved apart a little, and a time that would collide is left off. A pin is a button (44 px to press): it reports itself through `onSelect`, so the grid and the
// stop list beside the map highlight the same visit. The map library is loaded on the client after mount, so the server, jsdom and a browser without WebGL render the fallback instead.
// Colours are never written here: each pin is a token class.

export interface DayMapProps {
  /** the day's visits, everyone's; a visit without a point is left off */
  stops: Visit[]
  /** the people on the schedule, in order: each takes the colour of their position */
  people: Person[]
  selectedId?: string
  onSelect: (visitId: string | undefined) => void
  /** jobs with no day, drawn as hollow pins (the Schedule's Map panel); they are not part of any route */
  hollow?: readonly HollowStop[]
  /** the pin to light, a stop's id or a hollow stop's id, from outside the map */
  hoverId?: string
  /** the pointer is on a pin (its id) or has left it (undefined) */
  onHover?: (id: string | undefined) => void
  /** the time beside each pin; left out, the visit's start ("8:30 am") */
  pinLabel?: (stop: Visit) => string
  /** what a screen reader and an agent hear for a pin; left out, "Visit 3, 11:45 am, Cherry Ave" */
  pinName?: (stop: Visit, number: number | string) => string
  /** which pin is done, which is the next one, and the person's own dot (the team app's Home); left out, read from each visit's status */
  markers?: MarkerMode
  className?: string
}

interface Pin {
  marker: Marker
  el: HTMLDivElement
  /** what the element was last drawn from, so an unchanged pin is left alone */
  key: string
}

/** the room the Home map keeps clear of its day line and the cards that overlap its foot, and of the labels at the right of a pin */
const MARKER_PADDING = { top: 28, bottom: 128, left: 36, right: 84 }
const HOVER_PIN = ["ring-4", "ring-primary", "scale-125", "z-10"]
const HOLLOW_PIN = "flex size-6 cursor-pointer items-center justify-center rounded-full border-2 border-dashed border-navy bg-background shadow-md transition-transform"

export function DayMap({ stops, people, selectedId, onSelect, hollow = [], hoverId, onHover, pinLabel, pinName, markers, className }: DayMapProps) {
  const container = useRef<HTMLDivElement>(null)
  const mapRef = useRef<MapLibreMap | null>(null)
  const MarkerCtor = useRef<typeof Marker | null>(null)
  const pins = useRef(new globalThis.Map<string, Pin>())
  const hollowPins = useRef(new globalThis.Map<string, Pin>())
  const hereDot = useRef<Marker | null>(null)
  const eased = useRef<string | undefined>(undefined)
  const layout = useRef<() => void>(() => undefined)
  const mode = useRef<MarkerMode>(markers ?? officeMarkers(stops))
  const hover = useRef(onHover)
  const select = useRef(onSelect)
  const selected = useRef(selectedId)
  const latest = useRef(stops)
  const [state, setState] = useState<"loading" | "ready" | "unsupported">("loading")
  useEffect(() => {
    select.current = onSelect
    hover.current = onHover
    selected.current = selectedId
    mode.current = markers ?? officeMarkers(stops)
    latest.current = stops
  })

  useEffect(() => {
    const el = container.current
    if (!el || !webglSupported()) {
      // only the browser knows whether WebGL is there, so this is set after mount
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setState("unsupported")
      return
    }
    let cancelled = false
    let map: MapLibreMap | undefined
    const livePins = pins.current
    const liveHollow = hollowPins.current
    // The map library is resolved once here; the effects below then run synchronously.
    loadMapLibrary().then(({ Map: MapLibre, Marker: MapMarker, style }) => {
      if (cancelled) return
      try {
        // the map opens on the day's own pins (no flash of the whole area first), on the six towns when there are none
        const first = latest.current.filter(hasPoint)
        const own = first.length > 0 ? ([[Math.min(...first.map((s) => s.lng)), Math.min(...first.map((s) => s.lat))], [Math.max(...first.map((s) => s.lng)), Math.max(...first.map((s) => s.lat))]] as [[number, number], [number, number]]) : undefined
        map = new MapLibre({ container: el, style, attributionControl: { compact: true }, bounds: own ?? townBounds(), fitBoundsOptions: { padding: own ? MARKER_PADDING : 40, maxZoom: 14 } })
      } catch (error) {
        console.error("day map: could not start", error)
        setState("unsupported")
        return
      }
      map.getCanvas().setAttribute("role", "img")
      // A missed tile or glyph is only logged: the pins draw over whatever loaded.
      map.on("error", (event) => console.error("day map error", event.error))
      // The pins are DOM, not map layers, so they are drawn as soon as the map exists: the day's pins are on screen with the first paint, not after the tiles.
      const arm = () => {
        if (cancelled || !map || mapRef.current) return
        // each time sits on the free side of its pin, or is left off when two pins are closer than a label is wide; pins that overlap are moved apart first
        layout.current = () => {
          if (!map) return
          const at = [...pins.current].map(([id, pin]) => ({ id, ...map!.project(pin.marker.getLngLat()) }))
          const spread = spreadPoints(at)
          for (const [id, pin] of pins.current) pin.marker.setOffset(spread.get(id) ?? [0, 0])
          placeMarkerLabels(pins.current, (point) => map!.project(point), el.getBoundingClientRect(), mode.current.stateOf, selected.current, spread)
        }
        map.on("moveend", () => layout.current())
        MarkerCtor.current = MapMarker
        mapRef.current = map
        setState("ready")
      }
      arm()
    })
    return () => {
      cancelled = true
      mapRef.current = null
      MarkerCtor.current = null
      livePins.clear()
      hereDot.current = null
      liveHollow.clear()
      map?.remove()
    }
  }, [])

  // Pins, the canvas name and the view follow the stops. A pin is kept by visit id and only touched when its point, number, time or state changed.
  useEffect(() => {
    const map = mapRef.current
    const el = container.current
    const MarkerClass = MarkerCtor.current
    if (state !== "ready" || !map || !el || !MarkerClass) return
    const placed = stops.filter(hasPoint)
    map.getCanvas().setAttribute("aria-label", stopsDescription(placed))
    const keep = new Set(placed.map((s) => s.id))
    for (const [id, pin] of pins.current) {
      if (!keep.has(id)) {
        pin.marker.remove()
        pins.current.delete(id)
      }
    }
    const numbers = routeNumbers(placed)
    const m = mode.current
    placed.forEach((stop) => {
      const colour = personClass(Math.max(0, people.findIndex((p) => p.id === stop.personId)))
      const label = pinLabel?.(stop) ?? startLabel(stop)
      const state = m.stateOf(stop.id)
      const key = `${stop.lng},${stop.lat},${colour},${label},${state},${stop.id === selected.current}`
      const name = pinName ? pinName(stop, numbers.get(stop.id) ?? "") : `Visit ${numbers.get(stop.id) ?? ""}, ${label}, ${stopLine(stop)}`
      // a pin is a real button for a screen reader and an agent, named by its place in the day, its time and its street
      const paint = (pinEl: HTMLElement) => {
        pinEl.setAttribute("role", "button")
        pinEl.setAttribute("tabindex", "0")
        pinEl.setAttribute("aria-label", name)
        fillMarker(pinEl, { number: numbers.get(stop.id) ?? "", time: label, state, colour, focused: stop.id === selected.current })
      }
      const existing = pins.current.get(stop.id)
      if (existing?.key === key) return
      if (existing) {
        paint(existing.el)
        existing.marker.setLngLat([stop.lng, stop.lat])
        existing.key = key
        return
      }
      const pin = document.createElement("div")
      pin.dataset.visit = stop.id
      paint(pin)
      pin.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") (event.preventDefault(), select.current(stop.id))
      })
      pin.addEventListener("click", (event) => {
        event.stopPropagation()
        select.current(stop.id)
      })
      pin.addEventListener("mouseenter", () => hover.current?.(stop.id))
      pin.addEventListener("mouseleave", () => hover.current?.(undefined))
      pins.current.set(stop.id, { marker: new MarkerClass({ element: pin }).setLngLat([stop.lng, stop.lat]).addTo(map), el: pin, key })
    })
    hereDot.current?.remove()
    hereDot.current = m.here ? new MarkerClass({ element: hereElement() }).setLngLat([...m.here]).addTo(map) : null
    if (placed.length > 0) {
      const lngs = [...placed.map((s) => s.lng), ...(m.here ? [m.here[0]] : [])]
      const lats = [...placed.map((s) => s.lat), ...(m.here ? [m.here[1]] : [])]
      map.fitBounds([[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]], { padding: MARKER_PADDING, maxZoom: 14, duration: 0 })
    }
    layout.current()
  }, [state, stops, people])

  // The chosen pin is emphasised and moved to the middle of the map (the card or the row beside the map says the rest).
  useEffect(() => {
    const map = mapRef.current
    if (state !== "ready" || !map) return
    const chosen = stops.filter(hasPoint).find((s) => s.id === selectedId)
    for (const [id, pin] of pins.current) focusMarker(pin.el, id === selectedId)
    layout.current()
    // the first selection is the next visit and the view stays on the whole day; a later one (a card swiped, a pin pressed) moves the map to it
    if (chosen && eased.current !== undefined && eased.current !== selectedId) map.easeTo({ center: [chosen.lng, chosen.lat], padding: MARKER_PADDING, duration: 350 })
    eased.current = selectedId
  }, [state, stops, selectedId])

  // Hollow pins are the jobs with no day: dashed rings at their points, kept by id like the stops' pins.
  useEffect(() => {
    const map = mapRef.current
    const MarkerClass = MarkerCtor.current
    if (state !== "ready" || !map || !MarkerClass) return
    const keep = new Set(hollow.map((h) => h.id))
    for (const [id, pin] of hollowPins.current) {
      if (!keep.has(id)) {
        pin.marker.remove()
        hollowPins.current.delete(id)
      }
    }
    for (const h of hollow) {
      const key = `${h.lng},${h.lat}`
      const existing = hollowPins.current.get(h.id)
      if (existing?.key === key) continue
      if (existing) {
        existing.marker.setLngLat([h.lng, h.lat])
        existing.key = key
        continue
      }
      const pin = document.createElement("div")
      pin.className = HOLLOW_PIN
      pin.dataset.unscheduled = h.id
      pin.setAttribute("aria-hidden", "true")
      pin.addEventListener("mouseenter", () => hover.current?.(h.id))
      pin.addEventListener("mouseleave", () => hover.current?.(undefined))
      hollowPins.current.set(h.id, { marker: new MarkerClass({ element: pin }).setLngLat([h.lng, h.lat]).addTo(map), el: pin, key })
    }
    if (stops.filter(hasPoint).length === 0 && hollow.length > 0) {
      const lngs = hollow.map((h) => h.lng)
      const lats = hollow.map((h) => h.lat)
      map.fitBounds([[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]], { padding: 60, maxZoom: 14, duration: 0 })
    }
  }, [state, hollow, stops])

  // A pin lit from outside (a row or a block under the pointer) is ringed and a little larger.
  useEffect(() => {
    if (state !== "ready") return
    for (const [id, pin] of pins.current) pin.el.toggleAttribute("data-hover", id === hoverId)
    for (const [id, pin] of hollowPins.current) for (const c of HOVER_PIN) pin.el.classList.toggle(c, id === hoverId)
  }, [state, stops, hollow, hoverId])

  if (state === "unsupported") {
    return (
      <div data-slot="day-map" data-state="unsupported" className={cn("flex items-center rounded-lg border border-border bg-stone", className)}>
        <EmptyState icon={MapPinOff} title="Map needs a browser" line="The day's visits draw on a map here once the page is open in a browser with WebGL." className="w-full" />
      </div>
    )
  }
  return (
    <div
      ref={container}
      data-slot="day-map"
      data-state={state}
      role="region"
      aria-label="Map of the day's visits"
      className={cn("h-96 overflow-hidden rounded-lg border border-border bg-stone lg:h-[32rem]", className)}
    />
  )
}
