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
}

export interface DriveTimes {
  matrix(req: { from: OfferLocus[]; to: OfferLocus[] }, opts: { timeoutMs: number }): Promise<DriveMatrix>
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
  source: DriveSource
}

/** Default wait for a provider before the estimate answers instead (`MAPBOX_TIMEOUT_MS` in the design). */
export const DRIVE_TIMEOUT_MS = 1500

/**
 * Asks `times` once for every pair among the distinct `loci` and returns the lookup. A pair it was not asked about, or a provider that throws, is
 * answered by the estimate and the result says `estimated`. A drive time never blocks a booking.
 */
export async function buildDrive(times: DriveTimes, loci: readonly OfferLocus[], timeoutMs = DRIVE_TIMEOUT_MS): Promise<BuiltDrive> {
  const distinct = new Map<string, OfferLocus>()
  for (const l of loci) distinct.set(locusKey(l), l)
  const list = [...distinct.values()]
  let got: DriveMatrix
  try {
    got = await times.matrix({ from: list, to: list }, { timeoutMs })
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
  return { drive, estimated: got.estimated, source: got.source }
}
