import "server-only"
import type { Database } from "@/db/types"
import { readOptionalEnv } from "@/lib/env"
import { reportError } from "@/lib/sentry/report"
import { estimateDriveTimes, locusKey, type DriveMatrix, type DriveTimes } from "../drive-times"
import { driveMinutes, type OfferLocus } from "../offer"
import {
  MAPBOX_ENABLED,
  MAPBOX_MAX_COORDINATES,
  MAPBOX_MAX_REQUESTS_PER_MATRIX,
  MAPBOX_REQUESTS_PER_MINUTE,
} from "./provider-limits"
import { raiseDownRow, reserve } from "./provider-usage"

/**
 * The ONE door to Mapbox (docs/plans/2026-11-25-scheduler-design.md section 3, docs/MAPBOX.md). Nothing else in `src` may name the Mapbox host
 * (`mapbox-sweep.test.ts` fails if anything does). It asks the Matrix API for road minutes between places and answers the straight-line estimate, marked
 * `estimated`, whenever it cannot: no token, switched off, the month's allowance at 80 percent, the minute's requests used, an error, a timeout, a 401, 403 or
 * 429, or a body it cannot read. It never throws and never blocks an offer or a booking. Nothing it receives is stored; the only thing written is the usage counter.
 */

const HOST = "https://api.mapbox.com"
const PATH = "/directions-matrix/v1/mapbox/driving/"
/** Sources and destinations per request: twelve each keeps their union under Mapbox's 25 coordinates. */
const CHUNK = 12

export interface MapboxOptions {
  db: Database
  organizationId: string
  /** the clock, for the counter's month and the minute bucket; tests hand a fixed one */
  now?: () => Date
  /** the network; the global `fetch` when left out. Tests hand a stub: no test calls Mapbox */
  fetch?: typeof fetch
}

/** The token, by name; absent (or the switch off) means Mapbox is off. Only a SECRET server token ("sk.") works for the server; never the public map token. */
export const mapboxToken = (): string | undefined => (MAPBOX_ENABLED ? readOptionalEnv("MAPBOX_TOKEN") : undefined)

// ---- the per-minute bucket (Mapbox allows 60 requests a minute for `driving`; we spend 50) ----

interface Bucket {
  tokens: number
  at: number
}
const buckets = new Map<string, Bucket>()

/** Takes `n` requests from this organization's bucket (50, refilled evenly over a minute); false when there are not that many. In-process: a serverless instance has its own. */
export function takeRequests(key: string, n: number, nowMs: number): boolean {
  const b = buckets.get(key) ?? { tokens: MAPBOX_REQUESTS_PER_MINUTE, at: nowMs }
  const refilled = Math.min(MAPBOX_REQUESTS_PER_MINUTE, b.tokens + ((nowMs - b.at) / 60_000) * MAPBOX_REQUESTS_PER_MINUTE)
  if (refilled < n) {
    buckets.set(key, { tokens: refilled, at: nowMs })
    return false
  }
  buckets.set(key, { tokens: refilled - n, at: nowMs })
  return true
}

/** Forgets every bucket and every "already reported" mark (tests). */
export function resetMapboxState(): void {
  buckets.clear()
  reported.clear()
  authRaised.clear()
}

// ---- reporting: once per reason an hour, no personal data ----

const reported = new Map<string, number>()
const authRaised = new Set<string>()

function report(reason: string, status: number | null, nowMs: number): void {
  const last = reported.get(reason)
  if (last !== undefined && nowMs - last < 3_600_000) return
  reported.set(reason, nowMs)
  // Only the reason and the status: never a URL (it carries the token), a coordinate or a name.
  reportError(new Error(`mapbox matrix: ${reason}`), "mapbox", status === null ? {} : { status: String(status) })
}

// ---- the request builder ----

export interface Located {
  key: string
  lng: number
  lat: number
}

/** A place's coordinate; undefined for a place that has no point (its pairs are answered by the estimate). */
const locate = (l: OfferLocus): Located | undefined => (l.point ? { key: locusKey(l), lng: l.point.lng, lat: l.point.lat } : undefined)

export interface Chunk {
  /** the distinct coordinates of this request, at most 25 */
  coords: Located[]
  /** indices into `coords` */
  sources: number[]
  destinations: number[]
}

/**
 * Splits a matrix over located places into requests that each carry at most 25 coordinates (`MAPBOX_MAX_COORDINATES`): sources and destinations are cut into
 * groups of twelve, so a request is twelve plus twelve at most. A request of fewer than two elements is padded with its source as a second destination (Mapbox
 * refuses a single element). Pure; the request count and element count are read off the result.
 */
export function buildChunks(from: readonly Located[], to: readonly Located[]): Chunk[] {
  const out: Chunk[] = []
  if (from.length === 0 || to.length === 0) return out
  // everything fits one request: send one
  if (new Set([...from, ...to].map((p) => p.key)).size <= MAPBOX_MAX_COORDINATES) {
    const coords: Located[] = []
    const at = new Map<string, number>()
    const add = (p: Located) => {
      const known = at.get(p.key)
      if (known !== undefined) return known
      coords.push(p)
      at.set(p.key, coords.length - 1)
      return coords.length - 1
    }
    const sources = [...new Set(from.map(add))]
    let destinations = [...new Set(to.map(add))]
    if (sources.length * destinations.length < 2) destinations = [...destinations, sources[0]!]
    return coords.length < 2 ? out : [{ coords, sources, destinations }]
  }
  for (let i = 0; i < from.length; i += CHUNK) {
    for (let j = 0; j < to.length; j += CHUNK) {
      const srcs = from.slice(i, i + CHUNK)
      const dsts = to.slice(j, j + CHUNK)
      const coords: Located[] = []
      const at = new Map<string, number>()
      const add = (p: Located) => {
        const known = at.get(p.key)
        if (known !== undefined) return known
        coords.push(p)
        at.set(p.key, coords.length - 1)
        return coords.length - 1
      }
      const sources = srcs.map(add)
      let destinations = dsts.map(add)
      if (sources.length * destinations.length < 2) destinations = [...destinations, sources[0]!]
      if (coords.length < 2) continue
      out.push({ coords, sources: [...new Set(sources)], destinations: [...new Set(destinations)] })
    }
  }
  return out
}

/** Elements a chunk is billed for: sources times destinations. */
export const elementsOf = (c: Chunk): number => c.sources.length * c.destinations.length

const round5 = (n: number) => n.toFixed(5)

/** The request path and query WITHOUT the token. */
function requestPath(c: Chunk): string {
  const coords = c.coords.map((p) => `${round5(p.lng)},${round5(p.lat)}`).join(";")
  return `${PATH}${coords}?annotations=duration&sources=${c.sources.join(";")}&destinations=${c.destinations.join(";")}`
}

class MapboxFailure extends Error {
  constructor(
    readonly reason: string,
    readonly status: number | null,
  ) {
    super(reason)
  }
}

/** One request. Throws a `MapboxFailure` carrying only a reason and a status; never the URL. Returns seconds per source and destination. */
async function callOnce(c: Chunk, token: string, doFetch: typeof fetch, signal: AbortSignal): Promise<(number | null)[][]> {
  let res: Response
  try {
    res = await doFetch(`${HOST}${requestPath(c)}&access_token=${encodeURIComponent(token)}`, { signal, headers: { accept: "application/json" }, cache: "no-store" })
  } catch {
    throw new MapboxFailure(signal.aborted ? "timeout" : "network error", null)
  }
  if (res.status === 401 || res.status === 403 || res.status === 429) throw new MapboxFailure(`http ${res.status}`, res.status)
  if (!res.ok) throw new MapboxFailure(`http ${res.status}`, res.status)
  let body: unknown
  try {
    body = await res.json()
  } catch {
    throw new MapboxFailure("malformed body", res.status)
  }
  const durations = (body as { code?: unknown; durations?: unknown } | null)?.durations
  const ok =
    (body as { code?: unknown } | null)?.code === "Ok" &&
    Array.isArray(durations) &&
    durations.length === c.sources.length &&
    durations.every((r) => Array.isArray(r) && r.length === c.destinations.length && r.every((v) => v === null || (typeof v === "number" && Number.isFinite(v) && v >= 0)))
  if (!ok) throw new MapboxFailure("malformed body", res.status)
  return durations as (number | null)[][]
}

// ---- the DriveTimes ----

/**
 * Mapbox with the estimate as its fallback, for one organization. A pair whose place has no point, or that Mapbox could not route, is the estimate and the
 * result says `estimated: true`; `estimated` is false only when every asked pair came from Mapbox. A place paired with itself is zero minutes and counts as neither.
 */
export function mapboxDriveTimes(opts: MapboxOptions): DriveTimes {
  const clock = opts.now ?? (() => new Date())
  return {
    async matrix(req, { timeoutMs }): Promise<DriveMatrix> {
      const fallback = (): Promise<DriveMatrix> => estimateDriveTimes.matrix(req, { timeoutMs })
      try {
        const token = mapboxToken()
        if (!token) return await fallback()
        const at = clock()

        const fromL = req.from.map(locate)
        const toL = req.to.map(locate)
        // the distinct located places asked about, each once
        const uniq = (xs: (Located | undefined)[]) => [...new Map(xs.filter((x): x is Located => !!x).map((x) => [x.key, x])).values()]
        // With `near` (the pairs the offer rule reads) two thin requests: the customer to each stop, and each stop and each person's start point to the customer,
        // 2N+S elements for N stops and S distinct start points. Stop to stop is never asked: the estimate answers it. Without `near`, the whole square.
        const customer = req.near ? locate(req.near.place) : undefined
        const starts = req.near ? uniq(req.near.starts.map(locate)).filter((p) => p.key !== customer?.key) : []
        const startKeys = new Set(starts.map((p) => p.key))
        const stops = req.near ? uniq([...fromL, ...toL]).filter((p) => p.key !== customer?.key && !startKeys.has(p.key)) : []
        const chunks = req.near
          ? customer && starts.length
            ? [...buildChunks([customer], stops), ...buildChunks([...stops, ...starts], [customer])]
            : []
          : buildChunks(uniq(fromL), uniq(toL))
        const elements = chunks.reduce((n, c) => n + elementsOf(c), 0)
        if (chunks.length === 0 || chunks.length > MAPBOX_MAX_REQUESTS_PER_MATRIX) return await fallback()
        if (chunks.some((c) => c.coords.length > MAPBOX_MAX_COORDINATES)) return await fallback()
        if (!takeRequests(opts.organizationId, chunks.length, at.getTime())) return await fallback()
        // reserved BEFORE the call, in one atomic statement; counted whatever the call does
        if (!(await reserve(opts.db, opts.organizationId, "mapbox-matrix", elements, at))) return await fallback()
        const asking = `mapbox matrix: ${chunks.length} requests, ${elements} elements`
        const started = Date.now()

        const controller = new AbortController()
        const timer = setTimeout(() => controller.abort(), timeoutMs)
        let answers: (number | null)[][][]
        try {
          answers = await Promise.all(chunks.map((c) => callOnce(c, token, opts.fetch ?? fetch, controller.signal)))
        } catch (e) {
          const f = e instanceof MapboxFailure ? e : new MapboxFailure("unexpected error", null)
          report(f.reason, f.status, at.getTime())
          console.warn(`${asking}, failed: ${f.reason}, ${Date.now() - started} ms`)
          if ((f.status === 401 || f.status === 403) && !authRaised.has(`${opts.organizationId}`)) {
            authRaised.add(`${opts.organizationId}`)
            await raiseDownRow(opts.db, opts.organizationId, "mapbox-matrix", at).catch(() => undefined)
          }
          return await fallback()
        } finally {
          clearTimeout(timer)
        }

        // every answer in the server log, counts only: never a URL (it carries the token), a coordinate or a name
        const unrouted = answers.flat(2).filter((v) => v === null).length
        console.info(`${asking}, answered OK, ${unrouted} unrouted, ${Date.now() - started} ms`)

        // seconds by place pair
        const seconds = new Map<string, number | null>()
        chunks.forEach((c, k) => {
          c.sources.forEach((si, r) => c.destinations.forEach((di, q) => seconds.set(`${c.coords[si]!.key}>${c.coords[di]!.key}`, answers[k]![r]![q] ?? null)))
        })
        // pairs that were asked, and whether every one of them came back from Mapbox
        const asked = new Set<string>()
        for (const c of chunks) for (const si of c.sources) for (const di of c.destinations) if (si !== di) asked.add(`${c.coords[si]!.key}>${c.coords[di]!.key}`)
        let estimated = false
        const minutes = req.from.map((a, i) =>
          req.to.map((b, j) => {
            if (locusKey(a) === locusKey(b)) return 0
            const sec = fromL[i] && toL[j] ? seconds.get(`${fromL[i]!.key}>${toL[j]!.key}`) : undefined
            if (sec === undefined || sec === null) {
              estimated = true
              return estimateOne(a, b)
            }
            return sec / 60
          }),
        )
        const roadTimes = [...asked].every((k) => seconds.get(k) != null)
        return { minutes, source: estimated ? "estimate" : "mapbox", estimated, roadTimes }
      } catch {
        report("unexpected error", null, Date.now())
        return await fallback()
      }
    },
  }
}

const estimateOne = driveMinutes

/** The `DriveTimes` the loaders hand `offerFor`: Mapbox with the fallback when a token is set, else undefined (the loader then reads the estimate). */
export function driveTimesFor(db: Database, organizationId: string): DriveTimes | undefined {
  return mapboxToken() ? mapboxDriveTimes({ db, organizationId }) : undefined
}
