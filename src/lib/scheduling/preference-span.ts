import { preferredRange } from "./schedule"
import { SEASON_KINDS, type SeasonKind, type SeasonTiming } from "@/lib/settings/season-windows"

/**
 * The dates a pass visit's timing preference names in its season's year: the recommended span where the kind has one, else a third of the kind's window
 * (the same rule the scheduler's own `preferredRange` uses). Read only from `seasonTiming`, never typed. Null for a kind that has no season window, or a window
 * that wraps New Year. Pure.
 */
export function preferenceSpan(kind: string, preference: "earlier" | "recommended" | "later", season: number, timing: SeasonTiming): { from: string; to: string } | null {
  if (!(SEASON_KINDS as readonly string[]).includes(kind)) return null
  const w = timing.windows[kind as SeasonKind]
  if (w.closes < w.opens) return null
  return preferredRange({ opensOn: `${season}-${w.opens}`, closesOn: `${season}-${w.closes}`, kind }, preference, timing)
}
