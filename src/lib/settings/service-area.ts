import { TOWN_NAMES, type ServiceAreaSettings, type Town } from "@/lib/admin/types"
import { DEFAULT_SERVICE_AREA } from "./defaults"

// The service area (Settings, Service area; Dec 18 2026, the owner: anything that can change is backend data), read in ONE place. The saved `settings.serviceArea` (a key in the
// organization's settings JSON, no migration) holds the ZIP codes Trailhead serves, each with its town; a row that never saved it, or a saved value that fails the rule, reads the seed
// (`DEFAULT_SERVICE_AREA`), so every check and sentence says what it said before. The towns are the database's six (`TOWN_NAMES`, the `town` enum): a town is served when it has a ZIP.
// Pure, no I/O: the server loader is `loadServiceArea` (src/lib/settings/server/service-area.ts), the client screens read it through `useServiceArea`
// (src/components/blocks/service-area-context.ts).

/** The service area as every reader takes it. */
export interface ServiceArea {
  /** "80516" to "Erie": the ZIP decides whether a yard is served and which town it is in */
  zips: Readonly<Record<string, Town>>
  /** the towns with at least one ZIP, in the database's order */
  towns: readonly Town[]
  /** "We work in Erie, Longmont, Louisville, Lafayette, Firestone and Broomfield." */
  sentence: string
}

export const isZipCode = (zip: string) => /^\d{5}$/.test(zip)
const isTown = (town: unknown): town is Town => typeof town === "string" && (TOWN_NAMES as readonly string[]).includes(town)

/** Why the ZIP codes cannot be saved, in words already used in this repo; null when they can. At least one ZIP, each five digits, each with one of the six towns. */
export function serviceAreaProblem(zips: unknown): string | null {
  if (!zips || typeof zips !== "object" || Array.isArray(zips)) return "That value is not valid"
  const entries = Object.entries(zips as Record<string, unknown>)
  if (entries.length === 0) return "That value is not valid"
  for (const [zip, town] of entries) {
    if (!isZipCode(zip)) return "A ZIP code is five digits."
    if (!isTown(town)) return "That value is not valid"
  }
  return null
}

const listWords = (towns: readonly string[]) => (towns.length <= 1 ? towns.join("") : `${towns.slice(0, -1).join(", ")} and ${towns[towns.length - 1]}`)

/** The saved ZIP codes over the seed: a missing or broken value reads the seed's. */
export function serviceAreaOf(saved?: Partial<ServiceAreaSettings> | null): ServiceArea {
  const zips = saved?.zips && !serviceAreaProblem(saved.zips) ? saved.zips : DEFAULT_SERVICE_AREA.zips
  const sorted = Object.fromEntries(Object.entries(zips).sort(([a], [b]) => a.localeCompare(b))) as Record<string, Town>
  const towns = TOWN_NAMES.filter((t) => Object.values(sorted).includes(t))
  return { zips: sorted, towns, sentence: `We work in ${listWords(towns)}.` }
}

/** The service area at the seed's values: what a story, a test and a page with no database read. */
export const DEFAULT_SERVICE_AREA_DETAILS: ServiceArea = serviceAreaOf()

/** The stored shape of a service area. */
export const serviceAreaSettingsOf = (a: ServiceArea | ServiceAreaSettings): ServiceAreaSettings => ({ zips: { ...a.zips } })

/** The ZIP codes of one town, in order ("80501", "80503", "80504"). */
export const zipsOfTown = (area: Pick<ServiceArea, "zips">, town: Town): string[] =>
  Object.entries(area.zips)
    .filter(([, t]) => t === town)
    .map(([zip]) => zip)
    .sort()

/** The first ZIP of a town, or "" when the town has none: what a picked address with no ZIP yet stands in with. */
export const firstZipOf = (area: Pick<ServiceArea, "zips">, town: string): string => zipsOfTown(area, town as Town)[0] ?? ""

/** The label of a town's ZIP codes on the screen: Jobber's own label for a ZIP ("Zip code", as on Company settings). */
export const ZIP_LABEL = "Zip code"
/** The change log's name for a town's ZIP codes: "Erie zip code", in the People log's pattern ("Hannah Garner hours"). */
export const zipFieldWords = (town: Town) => `${town} ${ZIP_LABEL.toLowerCase()}`
/** A town's ZIP codes as the box and the change log print them: "80501, 80503, 80504"; "None" when the town has none. */
export const zipListWords = (zips: readonly string[]) => (zips.length ? zips.join(", ") : "None")

/** The ZIP codes a person typed in one town's box ("80501, 80503 80504"): five-digit runs, in order, once each; null when anything else was typed. */
export function parseZipList(raw: string): string[] | null {
  const parts = raw
    .split(/[\s,]+/)
    .map((p) => p.trim())
    .filter(Boolean)
  if (!parts.every(isZipCode)) return null
  return [...new Set(parts)].sort()
}

/**
 * The service area with one town's ZIP codes replaced, or null when the change cannot be made: a ZIP that is not five digits, a ZIP another town already holds (remove it there
 * first), or a change that leaves no ZIP at all.
 */
export function withTownZips(area: ServiceArea, town: Town, raw: string): ServiceAreaSettings | null {
  const list = parseZipList(raw)
  if (!list) return null
  if (list.some((zip) => area.zips[zip] !== undefined && area.zips[zip] !== town)) return null
  const rest = Object.entries(area.zips).filter(([, t]) => t !== town)
  const zips = Object.fromEntries([...rest, ...list.map((zip) => [zip, town] as const)]) as Record<string, Town>
  return serviceAreaProblem(zips) ? null : { zips }
}
