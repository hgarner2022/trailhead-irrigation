import type { Person } from "@/lib/admin/types"
import { FIELD_COLOURS } from "@/lib/field/tokens"
import { personClass, readTokenColour, routesOf, shadeOf, type Stop } from "./day-map-helpers"

// The pure-ish parts of DayMap kept out of its file: the tile style (OpenFreeMap, or a blank one when the tiles cannot load), whether WebGL is there, and the GeoJSON for the shaded patches and the route lines.

export const STYLE = "https://tiles.openfreemap.org/styles/positron"
/** Used when the tiles cannot be fetched: a plain background, so the pins and lines still draw. */
const BLANK_STYLE = { version: 8 as const, sources: {}, layers: [{ id: "background", type: "background" as const, paint: { "background-color": FIELD_COLOURS.stone } }] }
const STYLE_WAIT_MS = 4000
export async function styleOrBlank(): Promise<string | typeof BLANK_STYLE> {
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

