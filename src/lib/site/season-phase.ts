// Which part of the year it is for the website, read from the saved season dates (Settings › Services, `loadSiteFacts().season`) by the month: the chip in the nav and the hero, the hero's headline and
// photo, the city pages' line and the blowout page all switch on these. With the seed dates they answer month for month what the site said when the months were typed (season-phase.test.ts). Pure.
import { DEFAULT_TIMING, seasonTiming, type SeasonTiming } from "@/lib/settings/season-windows"

const month = (md: string) => Number(md.slice(0, 2)) - 1
/** months from `a` forward to `b`, round the year */
const ahead = (a: number, b: number) => (((b - a) % 12) + 12) % 12
/** `m` is one of the months from `from` to `to`, round the year */
const within = (m: number, from: number, to: number) => ahead(from, m) <= ahead(from, to)

/** The blowout's busy month: the one its recommended days start in, when that is inside the window, else the one it opens in. 0 is January. */
export function mainBlowoutMonth(timing: SeasonTiming): number {
  const { opens, closes } = timing.windows.blowout
  const from = timing.recommended.blowout?.from
  return month(from && within(month(from), month(opens), month(closes)) ? from : opens)
}

const monthsOf = (timing: SeasonTiming) => ({
  turnOn: { opens: month(timing.windows["turn-on"].opens), closes: month(timing.windows["turn-on"].closes) },
  blowout: { opens: month(timing.windows.blowout.opens), main: mainBlowoutMonth(timing), closes: month(timing.windows.blowout.closes) },
})

/** Blowouts are still being done after the busy month. */
const lateBlowouts = (m: number, b: { main: number; closes: number }) => b.main !== b.closes && within(m, b.main + 1, b.closes)

export type PromoPhase = "blowout" | "late-blowout" | "season-pass" | "turn-on" | "installs"
/** What the seasonal chip offers: turn-ons while their window is open, blowouts from the month before theirs, the Season Pass in the winter between them, new installs in the summer. */
export function promoPhase(date: Date, timing: SeasonTiming = DEFAULT_TIMING): PromoPhase {
  const m = date.getMonth()
  const { turnOn, blowout } = monthsOf(timing)
  if (lateBlowouts(m, blowout)) return "late-blowout"
  if (within(m, blowout.opens - 1, blowout.main)) return "blowout"
  if (within(m, turnOn.opens, turnOn.closes)) return "turn-on"
  // the months between the last blowout and the first turn-on, when there are any
  if (ahead(blowout.closes, turnOn.opens) > 1 && within(m, blowout.closes + 1, turnOn.opens - 1)) return "season-pass"
  return "installs"
}

export type HeroPhase = "spring" | "fall" | "late-fall" | "year-round"
/** What the hero leads with: turn-ons from the month before their window, blowouts from the month before theirs, repair and installation the rest of the year. */
export function heroPhase(date: Date, timing: SeasonTiming = DEFAULT_TIMING): HeroPhase {
  const m = date.getMonth()
  const { turnOn, blowout } = monthsOf(timing)
  if (within(m, turnOn.opens - 1, turnOn.closes)) return "spring"
  if (within(m, blowout.opens - 1, blowout.main)) return "fall"
  return lateBlowouts(m, blowout) ? "late-fall" : "year-round"
}

export type BlowoutPhase = "early" | "peak" | "late" | "off"
/** Which part of the blowout season it is: early for the two months before the window, peak from its first month to its busy one, late until it closes. */
export function blowoutPhase(date: Date, timing: SeasonTiming = DEFAULT_TIMING): BlowoutPhase {
  const m = date.getMonth()
  const { blowout } = monthsOf(timing)
  if (within(m, blowout.opens, blowout.main)) return "peak"
  if (lateBlowouts(m, blowout)) return "late"
  return within(m, blowout.opens - 2, blowout.opens - 1) ? "early" : "off"
}

const SEED = JSON.stringify(seasonTiming())
/**
 * The saved dates as a client component's prop, and nothing at all while they are the seed's (what the component reads on its own): a prop is written into the page, so a site whose dates never changed
 * is served the page it always was. Spread it: `<SeasonalPill {...seasonProp(season)} />`.
 */
export const seasonProp = (season: SeasonTiming): { season?: SeasonTiming } => (JSON.stringify(season) === SEED ? {} : { season })
