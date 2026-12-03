// The Home map's markers (Dec 3 2026, Jobber's Home map): one small numbered pin per visit in the person's colour with the start time beside it, a quiet check once the visit is done, the next one larger and ringed, and the person's own location
// as a dot. No route lines. Opt-in on `DayMap` through its `markers` prop; the office's map keeps its own pins. DOM only, no map code, so the element's classes and text are testable.
import { cn } from "@/lib/utils"

export type MarkerState = "done" | "next" | "ahead"

export interface MarkerMode {
  /** the visit's place on the day: done (quiet, checked), the next one (emphasised), or ahead */
  stateOf: (visitId: string) => MarkerState
  /** the person's own place, [lng, lat]: a dot with a halo, not a pin */
  here?: readonly [lng: number, lat: number]
}

// the emphasised (focused) marker is a data attribute with its own variants, so the class merge never trades its ring against the base ring
const BASE = "group relative flex size-7 cursor-pointer items-center justify-center rounded-full type-admin-dense font-semibold ring-2 shadow-md transition-transform data-[focus]:z-10 data-[focus]:scale-125 data-[focus]:ring-4 data-[focus]:ring-navy/35"
const DONE = "bg-background text-positive ring-positive/60"
const LABEL = "pointer-events-none absolute left-full ml-1.5 origin-left whitespace-nowrap group-data-[focus]:scale-[0.8] group-data-[side=left]:right-full group-data-[side=left]:left-auto group-data-[side=left]:mr-1.5 group-data-[side=left]:ml-0 group-data-[side=left]:origin-right group-data-[side=none]:invisible rounded-md border border-border bg-background px-1.5 py-0.5 type-admin-dense font-semibold text-navy shadow-xs"
const CHECK = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>'

/** Draws (or redraws) one marker: the number or the check in the circle, the time in its label, the person's colour. `colour` is a token class from `personClass`. */
export function fillMarker(el: HTMLElement, o: { number: number | string; time: string; state: MarkerState; colour: string; focused: boolean }): void {
  el.className = cn(BASE, o.state === "done" ? DONE : cn(o.colour, "text-white ring-white"))
  el.toggleAttribute("data-focus", o.focused)
  el.replaceChildren()
  const dot = document.createElement("span")
  if (o.state === "done") dot.innerHTML = CHECK
  else dot.textContent = String(o.number)
  const label = document.createElement("span")
  label.className = cn(LABEL, o.state === "done" && "text-muted-foreground")
  label.textContent = o.time
  el.append(dot, label)
}

/** The focus ring and the larger size, set on a marker that exists. */
export const focusMarker = (el: HTMLElement, on: boolean) => el.toggleAttribute("data-focus", on)

/** The person's own location: a navy dot with a soft halo. */
export function hereElement(): HTMLElement {
  const el = document.createElement("div")
  el.dataset.here = "true"
  el.setAttribute("role", "img")
  el.setAttribute("aria-label", "Your location")
  el.className = "size-4 rounded-full border-2 border-white bg-navy shadow-md ring-8 ring-navy/20"
  return el
}


export interface LabelSpot {
  id: string
  /** the pin's centre in the map's pixels */
  x: number
  y: number
  /** the label's measured width and height */
  w: number
  h: number
  /** the focused marker first, then the next one: these always keep their label */
  rank: number
}

export type LabelSide = "right" | "left" | "none"

const PIN_R = 14
/** the focused marker is drawn a quarter larger, with a ring */
const FOCUS_R = 24
const GAP = 6
const hit = (a: { l: number; r: number; t: number; b: number }, b: { l: number; r: number; t: number; b: number }) => a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t

/** Where each pin's time goes (Dec 3 2026: labels collided with pins and each other). In rank order a label takes the right of its pin, else the left, when it stays inside the map and touches no pin and no label placed before it; a pin that cannot find room shows its number alone, except the focused and the next one, which keep a side (the one that fits the map). */
export function placeLabels(spots: readonly LabelSpot[], size: { w: number; h: number }, pad = 4): Map<string, LabelSide> {
  const radius = (s: LabelSpot) => (s.rank === 0 ? FOCUS_R : PIN_R)
  const pins = spots.map((s) => ({ l: s.x - radius(s), r: s.x + radius(s), t: s.y - radius(s), b: s.y + radius(s) }))
  const placed: { l: number; r: number; t: number; b: number }[] = []
  const out = new Map<string, LabelSide>()
  const ordered = spots.map((s, i) => ({ s, i })).sort((a, b) => a.s.rank - b.s.rank || a.s.x - b.s.x)
  for (const { s, i } of ordered) {
    const box = (side: "right" | "left") => {
      const l = side === "right" ? s.x + radius(s) + GAP : s.x - radius(s) - GAP - s.w
      return { l, r: l + s.w, t: s.y - s.h / 2, b: s.y + s.h / 2 }
    }
    const inside = (b: { l: number; r: number }) => b.l >= pad && b.r <= size.w - pad
    const free = (b: { l: number; r: number; t: number; b: number }) => pins.every((p, j) => j === i || !hit(b, p)) && placed.every((p) => !hit(b, p))
    const sides = (["right", "left"] as const).filter((side) => inside(box(side)))
    const clear = sides.find((side) => free(box(side)))
    const side: LabelSide = clear ?? (s.rank <= 1 ? (sides[0] ?? "right") : "none")
    out.set(s.id, side)
    if (side !== "none") placed.push(box(side))
  }
  return out
}

/** Measures each marker's label and sets its side (`data-side`): the DOM half of `placeLabels`. `project` is the map's own lng/lat to pixel. */
export function placeMarkerLabels(
  pins: ReadonlyMap<string, { el: HTMLElement; marker: { getLngLat: () => { lng: number; lat: number } } }>,
  project: (at: { lng: number; lat: number }) => { x: number; y: number },
  size: { width: number; height: number },
  stateOf: (id: string) => MarkerState,
  selectedId: string | undefined,
): void {
  const spots = [...pins.entries()].flatMap(([id, pin]) => {
    const lab = pin.el.lastElementChild as HTMLElement | null
    if (!lab) return []
    const p = project(pin.marker.getLngLat())
    const rank = id === selectedId ? 0 : stateOf(id) === "next" ? 1 : stateOf(id) === "done" ? 3 : 2
    return [{ id, x: p.x, y: p.y, w: lab.offsetWidth, h: lab.offsetHeight, rank }]
  })
  for (const [id, side] of placeLabels(spots, { w: size.width, h: size.height })) pins.get(id)?.el.setAttribute("data-side", side)
}
