import "server-only"
import { cache } from "react"
import { unstable_cache } from "next/cache"
import { asc, eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { Database } from "@/db/types"
import { catalogueOf } from "@/lib/catalogue/rows"
import { pricesOf, type Prices } from "@/lib/catalogue/prices"
import { DEFAULT_COMPANY_DETAILS, companyOf, type Company } from "@/lib/settings/company"
import { DEFAULT_REVIEW_COUNT, reviewCountOf } from "@/lib/settings/reviews"
import { seasonTiming, type SeasonTiming } from "@/lib/settings/season-windows"
import { SERVICE_LIST, type ServiceDef } from "@/lib/services"
import { SITE_FACTS_TAG } from "./revalidate"

// THE marketing site's one read of the backend (the owner's rule, Dec 18 2026: a price or the phone changed in Settings must reach the website). The (site)
// pages, their layout, the sections, /pricing.md and /llms.txt take the company's details (Settings, Company settings), the service rows and the season
// dates (Settings, Services) from here and from nowhere else; marketing imports no other server code (the design gate).
//
// The pages stay static: the read runs when a page is built or revalidated, never per request. It is cached in Next's data cache under SITE_FACTS_TAG
// for a day; a Settings save calls `revalidateSiteFacts` (./revalidate.ts) so the pages that read it are rebuilt on their next visit. When there is no
// database (CI, Storybook, a build without DATABASE_URL), the read fails, or it takes longer than READ_TIMEOUT_MS, the page gets the typed defaults
// (the seed), so a build never fails or hangs on it and the site says what it said before the values became settings.

export interface SiteFacts {
  /** the business's name, phone, email and address, as `companyOf` prints them */
  company: Company
  /** the active service rows (`catalogueOf`) */
  catalogue: ServiceDef[]
  /** every published price, from the same rows (`pricesOf`) */
  prices: Prices
  /** the Google review count the LocalBusiness schema states (`reviewCountOf`, `settings.reviewCount`) */
  reviewCount: number
  /** the season dates (`seasonTiming` of the service rows and the settings): what the seasonal switches read; the words are `prices.season` */
  season: SeasonTiming
}

/** What `readSiteFacts` reads: the facts the prices are made from. */
type StoredFacts = { company: Company; catalogue: ServiceDef[]; reviewCount: number; season: SeasonTiming }

/** What a page reads when the backend cannot answer: the seed's company and the default catalogue. */
export const DEFAULT_SITE_FACTS: SiteFacts = { company: DEFAULT_COMPANY_DETAILS, catalogue: [...SERVICE_LIST], prices: pricesOf(SERVICE_LIST, seasonTiming()), reviewCount: DEFAULT_REVIEW_COUNT, season: seasonTiming() }

/** How long a build or a revalidation waits for the database before it renders the defaults. */
export const READ_TIMEOUT_MS = 4000

/** A day: the cached read is refreshed at least this often even when no save revalidates it. */
const DAY_SECONDS = 86400

/** The stored values, read once: Trailhead's organization (the oldest, today the only one, as `loadCatalogue` resolves it). Throws on any failure. */
export async function readSiteFacts(database: Database): Promise<StoredFacts> {
  const [org] = await database.select({ id: s.organization.id, settings: s.organization.settings }).from(s.organization).orderBy(asc(s.organization.createdAt)).limit(1)
  if (!org) return { company: DEFAULT_COMPANY_DETAILS, catalogue: [...SERVICE_LIST], reviewCount: DEFAULT_REVIEW_COUNT, season: seasonTiming() }
  const rows = await database.select().from(s.service).where(eq(s.service.organizationId, org.id)).orderBy(asc(s.service.key))
  const catalogue = catalogueOf(rows)
  const season = seasonTiming({ services: catalogue, windows: org.settings?.windows, seasonPass: org.settings?.seasonPass })
  return { company: companyOf(org.settings?.company), catalogue, reviewCount: reviewCountOf(org.settings), season }
}

/** `read`, or the defaults when it throws or takes longer than `timeoutMs`. Never throws. */
export async function siteFactsOr(read: () => Promise<StoredFacts>, timeoutMs = READ_TIMEOUT_MS): Promise<SiteFacts> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error(`no answer in ${timeoutMs} ms`)), timeoutMs)
    })
    const { company, catalogue, reviewCount, season } = await Promise.race([read(), timeout])
    return { company, catalogue, prices: pricesOf(catalogue, season), reviewCount: reviewCount ?? DEFAULT_REVIEW_COUNT, season }
  } catch (error) {
    console.warn("loadSiteFacts: the company and the services could not be read, the site shows the defaults", error instanceof Error ? error.message : error)
    return DEFAULT_SITE_FACTS
  } finally {
    clearTimeout(timer)
  }
}

// Cached across requests and builds under SITE_FACTS_TAG. A failed read throws inside, so it is never cached: the next build or revalidation tries again.
const cachedRead = unstable_cache(async () => readSiteFacts((await import("@/db")).db()), ["site-facts-v3"], { tags: [SITE_FACTS_TAG], revalidate: DAY_SECONDS })

/** The company, the catalogue and the prices for a marketing page; one read per render (React `cache`), the defaults when the backend cannot answer. */
export const loadSiteFacts = cache((): Promise<SiteFacts> => siteFactsOr(cachedRead))
