import type { Route } from "./routes"
import type { ExtraKey, Who } from "./walk-guide"

// Where you are in the admin walk, kept in sessionStorage so the Desktop and Phone views are one walk: switching the device carries the place across (Dec 1 2026).
// Never required: a browser with no storage just starts at the beginning.

export type Device = "desktop" | "phone"
export interface WalkPlace {
  who: Who
  step: string | null
  stack: Route[]
  extra: ExtraKey | null
}

const KEY = "trailhead-admin-walk"

export function savePlace(place: WalkPlace, storage: Pick<Storage, "setItem"> | undefined = safe()): void {
  try {
    storage?.setItem(KEY, JSON.stringify(place))
  } catch {
    /* no storage: the walk still works */
  }
}

export function loadPlace(storage: Pick<Storage, "getItem"> | undefined = safe()): WalkPlace | null {
  try {
    const raw = storage?.getItem(KEY)
    const p = raw ? (JSON.parse(raw) as WalkPlace) : null
    return p && Array.isArray(p.stack) && p.stack.length > 0 && (p.who === "ryan" || p.who === "ryanField" || p.who === "tech") ? p : null
  } catch {
    return null
  }
}

function safe(): Storage | undefined {
  try {
    return typeof window === "undefined" ? undefined : window.sessionStorage
  } catch {
    return undefined
  }
}

/** The address the phone view loads: this same walk, told it is the embedded phone. */
export const phoneSrc = (href: string): string => {
  const url = new URL(href)
  url.searchParams.set("walkDevice", "embedded")
  return url.toString()
}

export const isEmbedded = (search: string): boolean => new URLSearchParams(search).get("walkDevice") === "embedded"
