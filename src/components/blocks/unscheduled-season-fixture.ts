import { preferenceLabel } from "@/lib/admin/format"
import { hoursWords } from "@/lib/admin/day-fill"
import type { TimingPreference, Town, VisitKind } from "@/lib/admin/types"
import { nextRun, preferenceDates } from "@/lib/booking/pass-visits"
import { serviceFor } from "@/lib/services"
import { seasonTiming } from "@/lib/settings/season-windows"
import { TOWN_CENTRES } from "./day-map-helpers"
import type { JobPreference, UnscheduledJob } from "./scheduler-panels-types"

// SAMPLE DATA for the stories of the Unscheduled worklist (the design of Dec 15 2026): early April, and a season of Season Pass visits has no day. Thirty-six spring turn-ons across the six
// towns with their Preference, six fall blowouts (whose season is months off) and three one-off jobs with none. Nobody here is a real customer. Every Preference's words and dates are read from
// the season's settings (`seasonTiming`, `preferenceDates`, `preferenceLabel`) and every length from the catalogue: no season date is typed in this file.

/** Monday, April 5, 2027. */
export const SEASON_TODAY = "2027-04-05"

const TIMING = seasonTiming()

/** The Preference of a pass visit of this kind, as the list reads it. */
export function seasonPreference(kind: "turn-on" | "blowout", which: TimingPreference, today = SEASON_TODAY): JobPreference {
  const run = nextRun(kind, today, TIMING)
  const dates = preferenceDates({ ...run, kind }, TIMING)[which]
  return { label: preferenceLabel(kind, which, TIMING), from: dates.from, to: dates.to, opens: run.opens }
}

export interface SeasonJob extends UnscheduledJob {
  street: string
  minutes: number
  kind: VisitKind
}

const E: TimingPreference = "earlier"
const M: TimingPreference = "recommended"
const L: TimingPreference = "later"

/** A point near the town's centre, the same every time for one row. */
function near(town: Town, n: number): { lat: number; lng: number } {
  const [lng, lat] = TOWN_CENTRES[town]
  return { lat: Number((lat + (((n * 37) % 41) - 20) / 1000).toFixed(5)), lng: Number((lng + (((n * 53) % 41) - 20) / 1000).toFixed(5)) }
}

type PassRow = [customer: string, street: string, town: Town, which: TimingPreference, zones: number]

const TURN_ONS: PassRow[] = [
  ["Andrea Dalton", "480 Briggs St", "Erie", M, 8],
  ["Marcus Bell", "1215 Wells St", "Erie", E, 6],
  ["Priya Nair", "76 Cheesman St", "Erie", E, 10],
  ["Tom Okafor", "2290 Dry Creek Rd", "Erie", M, 8],
  ["Renee Castillo", "318 Holbrook St", "Erie", M, 7],
  ["Walt Jensen", "1640 Meller St", "Erie", L, 12],
  ["Sofia Marin", "905 Pierce St", "Erie", E, 6],
  ["Glenn Abbott", "57 Kattell St", "Erie", L, 8],
  ["Heidi Yoder", "1403 Lombardi St", "Erie", M, 5],
  ["Dev Patel", "822 Collyer St", "Longmont", M, 8],
  ["Carla Voss", "1917 Sunset St", "Longmont", E, 9],
  ["Owen Fitzgerald", "440 Bowen St", "Longmont", M, 6],
  ["Mina Takahashi", "2305 Gay St", "Longmont", L, 8],
  ["Russ Halvorsen", "118 Francis St", "Longmont", M, 14],
  ["Bianca Romero", "731 Emery St", "Longmont", E, 7],
  ["Leah Whitcomb", "1560 Kimbark St", "Longmont", L, 6],
  ["Ben Alder", "629 Jefferson Ave", "Louisville", M, 8],
  ["Kira Lindqvist", "244 Spruce St", "Louisville", E, 6],
  ["Dale Mercer", "1108 Garfield Ave", "Louisville", M, 10],
  ["Nora Petrakis", "915 La Farge Ave", "Louisville", L, 7],
  ["Isaac Brandt", "377 Hutchinson St", "Louisville", M, 8],
  ["Maya Ortiz", "502 E Cleveland St", "Lafayette", E, 6],
  ["Percy Lund", "1290 Centaur Dr", "Lafayette", M, 8],
  ["Joan Sandoval", "803 W Geneseo St", "Lafayette", M, 9],
  ["Curtis Hale", "215 E Emma St", "Lafayette", L, 8],
  ["Tessa Greer", "1444 Waneka Pkwy", "Lafayette", E, 7],
  ["Arjun Mehta", "660 Dounce St", "Lafayette", M, 12],
  ["Cassie Hart", "6120 Grant Ave", "Firestone", E, 8],
  ["Lyle Dunning", "481 Berwick Ave", "Firestone", M, 6],
  ["Rosa Delgado", "10355 Dresden St", "Firestone", L, 8],
  ["Pete Kowalski", "247 Monmouth Ave", "Firestone", M, 10],
  ["Megan Grant", "3180 W 11th Ave Dr", "Broomfield", E, 8],
  ["Victor Chen", "1275 Daphne St", "Broomfield", M, 7],
  ["Stella Novak", "465 Hemlock St", "Broomfield", L, 9],
  ["Jared Olsen", "13420 Lowell Blvd", "Broomfield", L, 6],
  ["Elena Brooks", "890 Coral St", "Broomfield", E, 8],
]

const BLOWOUTS: PassRow[] = [
  ["Andrea Dalton", "480 Briggs St", "Erie", M, 8],
  ["Dev Patel", "822 Collyer St", "Longmont", E, 8],
  ["Ben Alder", "629 Jefferson Ave", "Louisville", M, 8],
  ["Percy Lund", "1290 Centaur Dr", "Lafayette", M, 8],
  ["Cassie Hart", "6120 Grant Ave", "Firestone", E, 8],
  ["Stella Novak", "465 Hemlock St", "Broomfield", L, 9],
]

/** One-off jobs: no Preference. */
const ONE_OFFS: [customer: string, street: string, town: Town, service: string, kind: VisitKind, minutes: number][] = [
  ["Nick Larson", "1730 Bonanza Dr", "Erie", "Repair", "repair", serviceFor("repair", 6)?.slotMinutes ?? 120],
  ["Gwen Aldridge", "954 Terry St", "Longmont", "Repair", "repair", serviceFor("repair", 6)?.slotMinutes ?? 120],
  ["Sam Whitaker", "308 W Baseline Rd", "Lafayette", "Water efficiency and drip", "other", 90],
]

function passJob(prefix: string, n: number, kind: "turn-on" | "blowout", service: string, [customer, street, town, which, zones]: PassRow): SeasonJob {
  const minutes = serviceFor(kind, zones)?.slotMinutes ?? 60
  return { id: `${prefix}-${n + 1}`, customer, street, town, service, kind, minutes, length: hoursWords(minutes), addedOn: SEASON_TODAY, ...near(town, n + (kind === "blowout" ? 60 : 0)), preference: seasonPreference(kind, which) }
}

/** The 45 visits with no day. */
export const SEASON_JOBS: SeasonJob[] = [
  ...TURN_ONS.map((r, n) => passJob("t", n, "turn-on", "Spring turn-on", r)),
  ...BLOWOUTS.map((r, n) => passJob("b", n, "blowout", "Fall blowout", r)),
  ...ONE_OFFS.map(([customer, street, town, service, kind, minutes], n): SeasonJob => ({ id: `o-${n + 1}`, customer, street, town, service, kind, minutes, length: hoursWords(minutes), addedOn: SEASON_TODAY, ...near(town, 90 + n) })),
]
