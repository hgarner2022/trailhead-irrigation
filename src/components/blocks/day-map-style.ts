import type * as MapLibre from "maplibre-gl"
import type { Person } from "@/lib/admin/types"
import { personClass, readTokenColour, routesOf, shadeOf, type Stop } from "./day-map-helpers"

// The pure-ish parts of DayMap kept out of its file: the map library and its style, whether WebGL is there, and the GeoJSON for the shaded patches and the route lines.

export const STYLE = "https://tiles.openfreemap.org/styles/positron"
/** Used when the tiles cannot be fetched: a plain background, so the pins and lines still draw. */
const BLANK_STYLE = { version: 8 as const, sources: {}, layers: [{ id: "background", type: "background" as const, paint: { "background-color": "#F1F5F9" } }] }
const STYLE_WAIT_MS = 4000
async function styleOrBlank(): Promise<string | typeof BLANK_STYLE> {
  try {
    const ctl = new AbortController()
    const timer = setTimeout(() => ctl.abort(), STYLE_WAIT_MS)
    const res = await fetch(STYLE, { signal: ctl.signal })
    clearTimeout(timer)
    return res.ok ? STYLE : BLANK_STYLE
  } catch {
    return BLANK_STYLE
  }
}
/** Mapbox's quiet street map. */
export const MAPBOX_STYLE = "mapbox://styles/mapbox/light-v11"

/**
 * The map is Mapbox's when its public token is set (every deployment), else OpenFreeMap through MapLibre: tests, the e2e harness and a laptop with no token call nothing at Mapbox,
 * and an address the token is not allowed on (it works only on the website's own) still gets streets instead of a blank map.
 * The two libraries share the calls DayMap makes, so it is typed as MapLibre's.
 */
async function mapboxAnswers(token: string): Promise<boolean> {
  try {
    const res = await fetch(`https://api.mapbox.com/v4/mapbox.mapbox-streets-v8.json?access_token=${token}`, { signal: AbortSignal.timeout(STYLE_WAIT_MS) })
    return res.ok
  } catch {
    return false
  }
}

export async function loadMapLibrary(): Promise<Pick<typeof MapLibre, "Map" | "Marker"> & { style: string | typeof BLANK_STYLE }> {
  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN
  if (!token || !(await mapboxAnswers(token))) {
    const [{ Map, Marker }, style] = await Promise.all([import("maplibre-gl"), styleOrBlank()])
    return { Map, Marker, style }
  }
  const { default: mapbox } = await import("mapbox-gl")
  mapbox.accessToken = token
  return { Map: mapbox.Map as unknown as typeof MapLibre.Map, Marker: mapbox.Marker as unknown as typeof MapLibre.Marker, style: MAPBOX_STYLE }
}

/** Folds the compact credit to its button, which both libraries open on a small map until it is dragged. */
export function collapseCredit(container: HTMLElement) {
  for (const el of container.querySelectorAll(".maplibregl-ctrl-attrib.maplibregl-compact, .mapboxgl-ctrl-attrib.mapboxgl-compact")) {
    el.classList.remove("maplibregl-compact-show", "mapboxgl-compact-show")
    el.removeAttribute("open")
  }
}

/** WebGL is there to draw on: false on the server, in jsdom and in a browser that has it switched off. */
export function webglSupported(): boolean {
  if (typeof window === "undefined" || typeof window.WebGLRenderingContext === "undefined") return false
  try {
    const canvas = document.createElement("canvas")
    return Boolean(canvas.getContext("webgl2") ?? canvas.getContext("webgl"))
  } catch {
    return false
  }
}

export function shadeFeatures(stops: Stop[], people: Person[], container: HTMLElement): GeoJSON.FeatureCollection {
  const features = people.flatMap((person, i): GeoJSON.Feature[] => {
    const ring = shadeOf(stops.filter((s) => s.personId === person.id)).map((p) => [...p])
    if (ring.length === 0) return []
    return [{ type: "Feature", properties: { colour: readTokenColour(container, personClass(i)) }, geometry: { type: "Polygon", coordinates: [ring] } }]
  })
  return { type: "FeatureCollection", features }
}

export function routeFeatures(stops: Stop[], people: Person[], container: HTMLElement): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: routesOf(stops).map((r) => ({
      type: "Feature",
      properties: { colour: readTokenColour(container, personClass(Math.max(0, people.findIndex((p) => p.id === r.personId)))) },
      geometry: { type: "LineString", coordinates: r.points.map((p) => [...p]) },
    })),
  }
}

