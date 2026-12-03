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
const BASE = "relative flex size-7 cursor-pointer items-center justify-center rounded-full type-admin-dense font-semibold ring-2 shadow-md transition-transform data-[focus]:z-10 data-[focus]:scale-125 data-[focus]:ring-4 data-[focus]:ring-navy/35"
const DONE = "bg-background text-positive ring-positive/60"
const LABEL = "pointer-events-none absolute left-full ml-1.5 whitespace-nowrap rounded-md border border-border bg-background px-1.5 py-0.5 type-admin-dense font-semibold text-navy shadow-xs"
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
  el.setAttribute("aria-hidden", "true")
  el.className = "size-4 rounded-full border-2 border-white bg-navy shadow-md ring-8 ring-navy/20"
  return el
}
