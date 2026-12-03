"use client"

import { useEffect, useRef, useState } from "react"
import { MapPinOff } from "lucide-react"
import type { Map as MapLibreMap, Marker, Popup } from "maplibre-gl"
import "maplibre-gl/dist/maplibre-gl.css"
import { cn } from "@/lib/utils"
import type { Person, Visit } from "@/lib/admin/types"
import { routeFeatures, shadeFeatures, styleOrBlank, webglSupported } from "./day-map-style"
import { EmptyState } from "./EmptyState"
import { fillMarker, focusMarker, hereElement, placeMarkerLabels, type MarkerMode } from "./day-map-markers"
import { hasPoint, personClass, routeNumbers, stopLine, stopsDescription, townBounds, type HollowStop } from "./day-map-helpers"

// One day's stops on real geography: open tiles from OpenFreeMap (no key),
// one numbered pin per visit in its person's colour (the number is the stop's place in that person's route), a line through each person's route in their colour, a translucent patch
// around each person's stops, and a popup with the name, town and kind of
// the selected stop. Clicking a pin reports it through `onSelect`, so the
// grid and the stop list beside the map highlight the same visit; the pins
// themselves are hidden from assistive tech because the list beside the map
// is the accessible path, and the map canvas carries an `img` role whose
// name lists the stops. MapLibre is loaded on the client after mount, so the
// server, jsdom and a browser without WebGL render the fallback instead.
// Colours are never written here: each pin is a token class, and the patch
// colour is read back from that class through a probe (`readTokenColour`).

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
  /** what each pin says (Home: the start); left out, the stop's route number */
  pinLabel?: (stop: Visit) => string
  /** Home's markers: what a screen reader and an agent hear for a pin ("Visit 3, 11:45 am, 792 Cherry Ave"); left out, the pins stay hidden from them (the office's list beside the map is the accessible path) */
  pinName?: (stop: Visit, number: number | string) => string
  /** Home's markers (opt-in, the office's map leaves it out): a numbered pin with its start time beside it, the next one emphasised, the person's own dot, no route lines or patches; the selected one is centred */
  markers?: MarkerMode
  className?: string
}

const SHADES = "person-shades"
const ROUTES = "person-routes"
const PIN = "flex h-7 min-w-7 cursor-pointer items-center justify-center whitespace-nowrap rounded-full px-1.5 text-xs font-semibold text-white shadow-md ring-2 ring-white"

interface Pin {
  marker: Marker
  el: HTMLDivElement
  /** what the element was last drawn from, so an unchanged pin is left alone */
  key: string
}

/** the room the Home map keeps clear of its day line and the cards that overlap its foot, and of the labels at the right of a pin */
const MARKER_PADDING = { top: 28, bottom: 128, left: 36, right: 84 }
const SELECTED_PIN = "ring-4 ring-primary/50"
const HOVER_PIN = ["ring-4", "ring-primary", "scale-125", "z-10"]
const HOLLOW_PIN = "flex size-6 cursor-pointer items-center justify-center rounded-full border-2 border-dashed border-navy bg-background shadow-md transition-transform"

export function DayMap({ stops, people, selectedId, onSelect, hollow = [], hoverId, onHover, pinLabel, pinName, markers, className }: DayMapProps) {
  const container = useRef<HTMLDivElement>(null)
  const mapRef = useRef<MapLibreMap | null>(null)
  const MarkerCtor = useRef<typeof Marker | null>(null)
  const pins = useRef(new globalThis.Map<string, Pin>())
  const hollowPins = useRef(new globalThis.Map<string, Pin>())
  const popup = useRef<Popup | null>(null)
  const hereDot = useRef<Marker | null>(null)
  const eased = useRef<string | undefined>(undefined)
  const layout = useRef<() => void>(() => undefined)
  const mode = useRef(markers)
  const hover = useRef(onHover)
  const select = useRef(onSelect)
  const selected = useRef(selectedId)
  const [state, setState] = useState<"loading" | "ready" | "unsupported">("loading")
  useEffect(() => {
    select.current = onSelect
    hover.current = onHover
    selected.current = selectedId
    mode.current = markers
  })

  useEffect(() => {
    const el = container.current
    if (!el || !webglSupported()) {
      setState("unsupported")
      return
    }
    let cancelled = false
    let map: MapLibreMap | undefined
    const livePins = pins.current
    const liveHollow = hollowPins.current
    // MapLibre is resolved once here; the effects below then run synchronously.
    Promise.all([import("maplibre-gl"), styleOrBlank()]).then(([{ Map: MapLibre, Popup: MapPopup, Marker: MapMarker }, style]) => {
      if (cancelled) return
      try {
        map = new MapLibre({ container: el, style, attributionControl: { compact: true }, bounds: townBounds(), fitBoundsOptions: { padding: 40 } })
      } catch (error) {
        console.error("day map: could not start", error)
        setState("unsupported")
        return
      }
      map.getCanvas().setAttribute("role", "img")
      let ready = false
      map.on("error", (event) => {
        console.error("day map error", event.error)
        // A missed tile or glyph is only logged: the pins and routes draw over whatever loaded. Only a style that cannot start leaves no map.
        const e = event as unknown as { sourceId?: string; tile?: unknown }
        if (!ready && !cancelled && !e.sourceId && !e.tile) setState("unsupported")
      })
      map.on("load", () => {
        if (cancelled || !map) return
        ready = true
        if (!mode.current) {
        map.addSource(SHADES, { type: "geojson", data: { type: "FeatureCollection", features: [] } })
        map.addLayer({ id: `${SHADES}-fill`, type: "fill", source: SHADES, paint: { "fill-color": ["get", "colour"], "fill-opacity": 0.15 } })
        map.addLayer({ id: `${SHADES}-line`, type: "line", source: SHADES, paint: { "line-color": ["get", "colour"], "line-width": 1.5, "line-opacity": 0.6 } })
        map.addSource(ROUTES, { type: "geojson", data: { type: "FeatureCollection", features: [] } })
        map.addLayer({ id: `${ROUTES}-line`, type: "line", source: ROUTES, layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": ["get", "colour"], "line-width": 3, "line-opacity": 0.8 } })
        }
        // Home's labels: each time sits on the free side of its pin, or is left off when two pins are closer than a label is wide
        layout.current = () => {
          const m = mode.current
          if (m && map) placeMarkerLabels(pins.current, (at) => map!.project(at), el.getBoundingClientRect(), m.stateOf, selected.current)
        }
        map.on("moveend", () => layout.current())
        popup.current = new MapPopup({ closeButton: false, closeOnClick: false, offset: 18 })
        MarkerCtor.current = MapMarker
        mapRef.current = map
        setState("ready")
      })
    })
    return () => {
      cancelled = true
      mapRef.current = null
      popup.current = null
      MarkerCtor.current = null
      livePins.clear()
      hereDot.current = null
      liveHollow.clear()
      map?.remove()
    }
  }, [])

  // Pins, patches, the canvas name and the view follow the stops. A pin is kept
  // by visit id and only touched when its point, number or colour changed.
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
      const label = pinLabel?.(stop) ?? String(numbers.get(stop.id))
      const state = m?.stateOf(stop.id)
      const key = `${stop.lng},${stop.lat},${colour},${label},${state ?? ""},${stop.id === selected.current}`
      const name = m && pinName ? pinName(stop, numbers.get(stop.id) ?? "") : ""
      // a pin is drawn one way in the office's map and another in Home's markers (a number and its time, a check once done)
      const paint = (pinEl: HTMLElement) => {
        // a pin is a real button for a screen reader and an agent only where the screen names it; the office's map keeps its pins hidden
        if (name) (pinEl.setAttribute("role", "button"), pinEl.setAttribute("tabindex", "0"), pinEl.setAttribute("aria-label", name), pinEl.removeAttribute("aria-hidden"))
        if (m) return fillMarker(pinEl, { number: numbers.get(stop.id) ?? "", time: label, state: state!, colour, focused: stop.id === selected.current })
        pinEl.className = cn(PIN, colour, stop.id === selected.current && SELECTED_PIN)
        pinEl.textContent = label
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
      pin.setAttribute("aria-hidden", "true")
      paint(pin)
      pin.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") (event.preventDefault(), select.current(stop.id))
      })
      pin.addEventListener("click", (event) => {
        event.stopPropagation()
        select.current(!mode.current && stop.id === selected.current ? undefined : stop.id)
      })
      pin.addEventListener("mouseenter", () => hover.current?.(stop.id))
      pin.addEventListener("mouseleave", () => hover.current?.(undefined))
      pins.current.set(stop.id, { marker: new MarkerClass({ element: pin }).setLngLat([stop.lng, stop.lat]).addTo(map), el: pin, key })
    })
    hereDot.current?.remove()
    hereDot.current = m?.here ? new MarkerClass({ element: hereElement() }).setLngLat([...m.here]).addTo(map) : null
    const source = map.getSource(SHADES)
    if (source && "setData" in source) (source as { setData: (d: GeoJSON.FeatureCollection) => void }).setData(shadeFeatures(placed, people, el))
    const routes = map.getSource(ROUTES)
    if (routes && "setData" in routes) (routes as { setData: (d: GeoJSON.FeatureCollection) => void }).setData(routeFeatures(placed, people, el))
    if (placed.length > 0) {
      const lngs = [...placed.map((s) => s.lng), ...(m?.here ? [m.here[0]] : [])]
      const lats = [...placed.map((s) => s.lat), ...(m?.here ? [m.here[1]] : [])]
      map.fitBounds([[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]], { padding: m ? MARKER_PADDING : 60, maxZoom: 14, duration: 0 })
    }
    layout.current()
  }, [state, stops, people])

  // The selection only toggles a class on the pins that exist and moves the popup.
  useEffect(() => {
    const map = mapRef.current
    if (state !== "ready" || !map) return
    const chosen = stops.filter(hasPoint).find((s) => s.id === selectedId)
    if (mode.current) {
      // Home's markers: the chosen one is emphasised and moved to the middle of the map (no popup: the card under the map says the rest)
      for (const [id, pin] of pins.current) focusMarker(pin.el, id === selectedId)
      layout.current()
      // the first selection is the next visit and the view stays on the whole day; a later one (a card swiped, a marker pressed) moves the map to it
      if (chosen && eased.current !== undefined && eased.current !== selectedId) map.easeTo({ center: [chosen.lng, chosen.lat], padding: MARKER_PADDING, duration: 350 })
      eased.current = selectedId
      return
    }
    for (const [id, pin] of pins.current) pin.el.classList.toggle("ring-4", id === selectedId), pin.el.classList.toggle("ring-primary/50", id === selectedId)
    if (chosen && popup.current) {
      const line = document.createElement("p")
      line.className = "text-sm text-foreground"
      line.textContent = stopLine(chosen)
      popup.current.setLngLat([chosen.lng, chosen.lat]).setDOMContent(line).addTo(map)
    } else popup.current?.remove()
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
    for (const group of [pins.current, hollowPins.current]) for (const [id, pin] of group) for (const c of HOVER_PIN) pin.el.classList.toggle(c, id === hoverId)
  }, [state, stops, hollow, hoverId])

  if (state === "unsupported") {
    return (
      <div data-slot="day-map" data-state="unsupported" className={cn("flex items-center rounded-lg border border-border bg-stone", className)}>
        <EmptyState icon={MapPinOff} title="Map needs a browser" line="The day's stops draw on a map here once the page is open in a browser with WebGL." className="w-full" />
      </div>
    )
  }
  return (
    <div
      ref={container}
      data-slot="day-map"
      data-state={state}
      role="region"
      aria-label="Map of the day's stops"
      className={cn("h-96 overflow-hidden rounded-lg border border-border bg-stone lg:h-[32rem]", className)}
    />
  )
}
