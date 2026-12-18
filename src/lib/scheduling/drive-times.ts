/**
 * Where drive minutes come from (docs/plans/2026-11-25-scheduler-design.md section 3.2). The offer rule stays pure and asks a lookup `drive(a, b)`; a
 * loader fills that lookup from a `DriveTimes` once per request. There is one implementation today, the straight-line estimate, and every result is
 * marked `estimated`. A road-time provider (Mapbox, with this estimate as its fallback) is a second `DriveTimes` handed to the same loader; no caller
 * changes. Nothing here touches the network.
 */
import { driveMinutes, type OfferLocus } from "./offer"

export type DriveSource = "estimate" | "mapbox"

export interface DriveMatrix {
  /** minutes[i][j] = drive minutes from `from[i]` to `to[j]` */
  minutes: number[][]
  source: DriveSource
  /** true when the minutes are the straight-line estimate, not road times; the office list says "Estimated drive times" */
  estimated: boolean
  /** true when every pair the provider was asked about came from road times (the customer pairs, when `near` was given); false when none or only some did. Read as `!estimated` when left out. */
  roadTimes?: boolean
}

/** The pairs the offer rule reads: the customer's place, and the distinct start points of the people in play (each person's own, else the Erie fallback). */
export interface Near {
  place: OfferLocus
  starts: readonly OfferLocus[]
}

export interface DriveTimes {
  /**
   * `near` says which pairs the offer rule reads: customer to a stop and a stop to the customer, and each person's start point to the customer. A provider that
   * charges by the pair asks only those (2N+S elements for N stops and S distinct start points, instead of N squared); every other pair is the estimate.
   */
  matrix(req: { from: OfferLocus[]; to: OfferLocus[]; near?: Near }, opts: { timeoutMs: number }): Promise<DriveMatrix>
}

/** The straight line at 1.95 minutes a kilometre between two points, or between town centres when either has no point (`driveMinutes`). Always estimated. */
export const estimateDriveTimes: DriveTimes = {
  async matrix(req) {
    return { minutes: req.from.map((a) => req.to.map((b) => driveMinutes(a, b))), source: "estimate", estimated: true }
  },
}

/** A place's identity for a lookup: its point to five places when it has one, else its town. */
export const locusKey = (l: OfferLocus): string => (l.point ? `${l.point.lat.toFixed(5)},${l.point.lng.toFixed(5)}` : `town:${l.town}`)

/** The synchronous lookup the offer rule reads. */
export type DriveLookup = (a: OfferLocus, b: OfferLocus) => number

export interface BuiltDrive {
  drive: DriveLookup
  estimated: boolean
  /** road times answered the pairs asked (see `DriveMatrix.roadTimes`) */
  roadTimes: boolean
  source: DriveSource
}

/** Stops kept per candidate day when a road-time provider is asked (design 3.3: the customer plus the four nearest, a 5 by 5 square). */
export const PRUNE_PER_DAY = 4
/** Most distinct places a road-time provider is asked about at once (its request limit is 25 coordinates). */
export const PRUNE_MAX_PLACES = 25

/**
 * The places worth asking a road-time provider about (docs/plans/2026-11-25-scheduler-design.md 3.3): the people's distinct start points, the customer's place, and for each day the
 * `PRUNE_PER_DAY` booked stops nearest the customer by the straight-line estimate, never more than `PRUNE_MAX_PLACES` in all (nearest first). A pair that
 * is not asked about reads the estimate in the lookup. Pure.
 */
export function pruneLoci(starts: readonly OfferLocus[], place: OfferLocus, stops: readonly { locus: OfferLocus; day: string }[]): OfferLocus[] {
  const byDay = new Map<string, { locus: OfferLocus; d: number }[]>()
  for (const s of stops) {
    const list = byDay.get(s.day) ?? []
    list.push({ locus: s.locus, d: driveMinutes(place, s.locus) })
    byDay.set(s.day, list)
  }
  const picked = [...byDay.values()].flatMap((l) => l.sort((a, b) => a.d - b.d).slice(0, PRUNE_PER_DAY)).sort((a, b) => a.d - b.d)
  const out = new Map<string, OfferLocus>()
  // the start points and the customer always go in (the start points first, capped so the customer and at least one stop still fit)
  for (const l of starts.slice(0, PRUNE_MAX_PLACES - 2)) out.set(locusKey(l), l)
  out.set(locusKey(place), place)
  for (const p of picked) {
    if (out.size >= PRUNE_MAX_PLACES) break
    out.set(locusKey(p.locus), p.locus)
  }
  return [...out.values()]
}

/** Default wait for a provider before the estimate answers instead (`MAPBOX_TIMEOUT_MS` in the design). */
export const DRIVE_TIMEOUT_MS = 1500

/**
 * Asks `times` once for every pair among the distinct `loci` and returns the lookup. A pair it was not asked about, or a provider that throws, is
 * answered by the estimate and the result says `estimated`. A drive time never blocks a booking.
 */
export async function buildDrive(times: DriveTimes, loci: readonly OfferLocus[], timeoutMs = DRIVE_TIMEOUT_MS, near?: Near): Promise<BuiltDrive> {
  const distinct = new Map<string, OfferLocus>()
  for (const l of loci) distinct.set(locusKey(l), l)
  const list = [...distinct.values()]
  let got: DriveMatrix
  try {
    got = await times.matrix({ from: list, to: list, near }, { timeoutMs })
  } catch {
    got = await estimateDriveTimes.matrix({ from: list, to: list }, { timeoutMs })
  }
  const index = new Map(list.map((l, i) => [locusKey(l), i]))
  const drive: DriveLookup = (a, b) => {
    const i = index.get(locusKey(a))
    const j = index.get(locusKey(b))
    const m = i === undefined || j === undefined ? undefined : got.minutes[i]?.[j]
    return m ?? driveMinutes(a, b)
  }
  return { drive, estimated: got.estimated, roadTimes: got.roadTimes ?? !got.estimated, source: got.source }
}
