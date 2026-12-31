// The Home map's markers (Dec 3 2026, Jobber's Home map): one small numbered pin per visit in the person's colour with the start time beside it, a quiet check once the visit is done, the next one larger and ringed, and the person's own location
// as a dot. No route lines. Opt-in on `DayMap` through its `markers` prop; the office's map keeps its own pins. DOM only, no map code, so the element's classes and text are testable.
import { cn } from "@/lib/utils"
import type { Visit } from "@/lib/admin/types"

export type MarkerState = "done" | "next" | "ahead"

export interface MarkerMode {
  /** the visit's place on the day: done (quiet, checked), the next one (emphasised), or ahead */
  stateOf: (visitId: string) => MarkerState
  /** the person's own place, [lng, lat]: a dot with a halo, not a pin */
  here?: readonly [lng: number, lat: number]
}

// A pin is a 44 px square the finger can find (the circle inside it is 28 px); the emphasised (focused) one is a data attribute with its own variants, so the class merge never trades its ring against the base ring
const BASE = "group relative flex size-[44.5px] cursor-pointer items-center justify-center rounded-full data-[focus]:z-10"
const DOT = "flex size-7 items-center justify-center rounded-full type-admin-dense font-semibold ring-2 shadow-md transition-transform group-data-[focus]:scale-125 group-data-[focus]:ring-4 group-data-[focus]:ring-navy/35 group-data-[hover]:scale-125 group-data-[hover]:ring-4 group-data-[hover]:ring-primary"
const DONE = "bg-background text-positive ring-positive/60"
const LABEL = "pointer-events-none absolute left-full -ml-0.5 origin-left whitespace-nowrap group-data-[focus]:scale-[0.8] group-data-[side=left]:right-full group-data-[side=left]:left-auto group-data-[side=left]:-mr-0.5 group-data-[side=left]:ml-0 group-data-[side=left]:origin-right group-data-[side=none]:invisible rounded-lg border border-border bg-background px-1.5 py-0.5 type-admin-dense font-semibold text-navy shadow-xs"
const CHECK = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>'

/** Draws (or redraws) one marker: the number or the check in the circle, the time in its label, the person's colour. `colour` is a token class from `personClass`. */
export function fillMarker(el: HTMLElement, o: { number: number | string; time: string; state: MarkerState; colour: string; focused: boolean }): void {
  el.className = BASE
  el.toggleAttribute("data-focus", o.focused)
  el.replaceChildren()
  const dot = document.createElement("span")
  dot.className = cn(DOT, o.state === "done" ? DONE : cn(o.colour, "text-white ring-white"))
  if (o.state === "done") dot.innerHTML = CHECK
  else dot.textContent = String(o.number)
  const label = document.createElement("span")
  label.className = cn(LABEL, o.state === "done" && "text-muted-foreground")
  label.textContent = o.time
  el.append(dot, label)
}

const PLACE_DOT = "flex size-7 items-center justify-center rounded-full border-2 border-dashed border-navy bg-background type-admin-dense font-semibold text-navy shadow-md transition-transform group-data-[hover]:scale-125 group-data-[hover]:ring-4 group-data-[hover]:ring-primary"

/** A waiting place's marker: the dashed circle with how many wait there (nothing for one), and the customer's name beside it, placed by the same rule as a visit's time. */
export function fillPlace(el: HTMLElement, o: { count: number; label: string }): void {
  el.className = BASE
  el.replaceChildren()
  const dot = document.createElement("span")
  dot.className = PLACE_DOT
  dot.textContent = o.count > 1 ? String(o.count) : ""
  const label = document.createElement("span")
  label.className = cn(LABEL, "group-data-[hover]:visible")
  label.textContent = o.label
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
  offsets: ReadonlyMap<string, readonly [number, number]> = new Map(),
): void {
  const spots = [...pins.entries()].flatMap(([id, pin]) => {
    const lab = pin.el.lastElementChild as HTMLElement | null
    if (!lab) return []
    const p = project(pin.marker.getLngLat())
    const rank = id === selectedId ? 0 : stateOf(id) === "next" ? 1 : stateOf(id) === "done" ? 3 : 2
    const off = offsets.get(id) ?? [0, 0]
    return [{ id, x: p.x + off[0], y: p.y + off[1], w: lab.offsetWidth, h: lab.offsetHeight, rank }]
  })
  for (const [id, side] of placeLabels(spots, { w: size.width, h: size.height })) pins.get(id)?.el.setAttribute("data-side", side)
}

/** "8:30 am", "10 am": a visit's start as the team app's Home words it; nothing for a visit with no start. */
export function startLabel(v: Pick<Visit, "startTime" | "startAt">): string {
  // a visit carries its start as "HH:MM", or as an instant written in the shop's own offset ("…T08:30:00-07:00")
  const at = v.startTime ?? v.startAt?.slice(11, 16)
  if (!at) return ""
  const [h, m] = [Number(at.slice(0, 2)), at.slice(3, 5)]
  return `${h % 12 || 12}${m === "00" ? "" : `:${m}`} ${h < 12 ? "am" : "pm"}`
}

/** Done, next and ahead read from the visits themselves (the office's Home and Schedule): a completed visit is done and each person's earliest visit still to do is their next one. */
export function officeMarkers(stops: readonly Visit[]): MarkerMode {
  const open = stops.filter((s) => s.status !== "completed")
  const next = new Set(
    [...new Set(open.map((s) => s.personId ?? ""))].flatMap((who) => {
      const mine = open.filter((s) => (s.personId ?? "") === who).sort((a, b) => (a.startTime ?? "99").localeCompare(b.startTime ?? "99"))
      return mine[0] ? [mine[0].id] : []
    }),
  )
  return { stateOf: (id) => (stops.find((s) => s.id === id)?.status === "completed" ? "done" : next.has(id) ? "next" : "ahead") }
}

const MIN_APART = 34
/** Pins that would sit on top of each other (closer than a pin and a little air) moved apart, in pixels: each overlapping pair pushes away from the other, and exact duplicates are fanned out. Pure; small sets, a few passes. */
export function spreadPoints(points: readonly { id: string; x: number; y: number }[]): Map<string, [number, number]> {
  const at = points.map((p, i) => ({ id: p.id, x: p.x, y: p.y, dx: 0, dy: 0, i }))
  for (let pass = 0; pass < 12; pass++) {
    let moved = false
    for (const a of at) {
      for (const b of at) {
        if (b.i <= a.i) continue
        let vx = b.x + b.dx - (a.x + a.dx)
        let vy = b.y + b.dy - (a.y + a.dy)
        let d = Math.hypot(vx, vy)
        if (d >= MIN_APART) continue
        if (d < 0.5) (vx = Math.cos(b.i), vy = Math.sin(b.i), d = 1)
        const push = (MIN_APART - d) / 2
        a.dx -= (vx / d) * push, a.dy -= (vy / d) * push
        b.dx += (vx / d) * push, b.dy += (vy / d) * push
        moved = true
      }
    }
    if (!moved) break
  }
  return new Map(at.filter((p) => p.dx !== 0 || p.dy !== 0).map((p) => [p.id, [Math.round(p.dx), Math.round(p.dy)] as [number, number]]))
}
