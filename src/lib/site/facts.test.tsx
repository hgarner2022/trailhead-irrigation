// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"
import { and, eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { apiDb, ORG } from "@/api/test-helpers"
import { DEFAULT_COMPANY_DETAILS } from "@/lib/settings/company"
import { SERVICE_LIST } from "@/lib/services"
import { pricingMdText } from "@/lib/catalogue/published"
import { localBusinessJsonLd } from "@/lib/seo"

// Next's data cache is not here: the cached read runs every time, as a first build does. `@/db` answers the test database, or throws like a build with no DATABASE_URL.
const held = vi.hoisted(() => ({ db: null as unknown, broken: false, tags: [] as string[] }))
vi.mock("next/cache", () => ({
  unstable_cache: (fn: () => unknown) => fn,
  revalidateTag: (tag: string) => {
    held.tags.push(tag)
  },
}))
vi.mock("@/db", () => ({
  db: () => {
    if (held.broken) throw new Error("DATABASE_URL is not set")
    return held.db
  },
}))
vi.mock("react", async (orig) => ({ ...(await orig<typeof import("react")>()), cache: <T,>(fn: T) => fn }))

const { DEFAULT_SITE_FACTS, loadSiteFacts, readSiteFacts, siteFactsOr } = await import("./facts")
const { revalidateSiteFacts, SITE_FACTS_TAG } = await import("./revalidate")
const { CTAStrip } = await import("@/components/sections/CTAStrip")
const { homeFaqs } = await import("@/components/sections/HomeFAQ")
const { cityFaqs, getCityData } = await import("@/lib/city-data")

let db: TestDb
beforeAll(async () => {
  db = await apiDb()
  held.db = db
})
afterAll(() => db.close())
beforeEach(() => {
  held.broken = false
})

async function saveCompany(company: Record<string, string> | undefined) {
  const [org] = await db.select().from(s.organization).where(eq(s.organization.id, ORG))
  await db.update(s.organization).set({ settings: { ...org!.settings, company } as never }).where(eq(s.organization.id, ORG))
}
const setBlowout = (price: number) => db.update(s.service).set({ price }).where(and(eq(s.service.organizationId, ORG), eq(s.service.key, "blowout")))

describe("loadSiteFacts falls back to the defaults", () => {
  it("with no database (CI, Storybook, a build without DATABASE_URL)", async () => {
    held.broken = true
    const facts = await loadSiteFacts()
    expect(facts).toEqual(DEFAULT_SITE_FACTS)
    expect(facts.company.phoneDisplay).toBe(DEFAULT_COMPANY_DETAILS.phoneDisplay)
    expect(facts.prices.blowout.price).toBe(95)
  })
  it("when the read fails", async () => {
    expect(await siteFactsOr(() => Promise.reject(new Error("connection reset")))).toEqual(DEFAULT_SITE_FACTS)
  })
  it("when the read does not answer in time, without waiting for it", async () => {
    const started = Date.now()
    expect(await siteFactsOr(() => new Promise(() => {}), 50)).toEqual(DEFAULT_SITE_FACTS)
    expect(Date.now() - started).toBeLessThan(1000)
  })
  it("reads the seed and the default catalogue when nothing is saved", async () => {
    await saveCompany(undefined)
    // the test database is the office's snapshot, which has dates saved (blowouts until October 31); nothing saved is the seed's
    const rows = await db.select({ id: s.service.id, bookableFrom: s.service.bookableFrom, bookableTo: s.service.bookableTo }).from(s.service)
    await db.update(s.service).set({ bookableFrom: null, bookableTo: null })
    const [org] = await db.select().from(s.organization).where(eq(s.organization.id, ORG))
    await db.update(s.organization).set({ settings: { ...org!.settings, windows: [] } }).where(eq(s.organization.id, ORG))
    const facts = await loadSiteFacts()
    await db.update(s.organization).set({ settings: org!.settings }).where(eq(s.organization.id, ORG))
    for (const { id, ...dates } of rows) await db.update(s.service).set(dates).where(eq(s.service.id, id))
    expect((await loadSiteFacts()).prices.season.blowoutLast).toBe("October")
    expect(facts.season).toEqual(DEFAULT_SITE_FACTS.season)
    expect(facts.company).toEqual(DEFAULT_COMPANY_DETAILS)
    expect(facts.catalogue.map((r) => r.key).sort()).toEqual(SERVICE_LIST.map((r) => r.key).sort())
    expect(facts.prices).toEqual(DEFAULT_SITE_FACTS.prices)
  })
})

describe("a price or phone saved in Settings reaches the page", () => {
  it("the closing strip, the homepage FAQ, a city page's FAQ and /pricing.md say the saved phone and price", async () => {
    await saveCompany({ ...DEFAULT_COMPANY_DETAILS, phone: "+13035550188", street: "12 Main Street", zip: "80026", city: "Lafayette" })
    await setBlowout(105)
    try {
      const { company, prices } = await loadSiteFacts()
      const strip = renderToStaticMarkup(await CTAStrip())
      expect(strip).toContain("or call (303) 555-0188")
      expect(strip).toContain('href="tel:3035550188"')
      expect(strip).toContain("12 Main Street, Lafayette, CO 80026")
      expect(strip).not.toContain(DEFAULT_COMPANY_DETAILS.phoneDisplay)
      expect(homeFaqs(prices, company)[1]!.answer).toContain("(303) 555-0188")
      expect(homeFaqs(prices, company)[2]!.answer).toContain("A blowout is $105 for up to 6 zones.")
      expect(cityFaqs(getCityData("broomfield")!, prices).map((f) => f.answer).join(" ")).toContain("A sprinkler blowout is $105 for up to 6 zones")
      expect(pricingMdText(prices, company)).toContain("**Contact:** (303) 555-0188")
    } finally {
      await saveCompany(undefined)
      await setBlowout(95)
    }
  })
  it("the LocalBusiness schema states the saved Google review count, 39 until one is saved", async () => {
    expect((await loadSiteFacts()).reviewCount).toBe(39)
    const [org] = await db.select().from(s.organization).where(eq(s.organization.id, ORG))
    await db.update(s.organization).set({ settings: { ...org!.settings, reviewCount: 42 } as never }).where(eq(s.organization.id, ORG))
    try {
      const facts = await readSiteFacts(db as never)
      expect(facts.reviewCount).toBe(42)
      expect(localBusinessJsonLd(DEFAULT_SITE_FACTS.prices, facts.company, facts.reviewCount).aggregateRating.reviewCount).toBe("42")
      expect(localBusinessJsonLd().aggregateRating.reviewCount).toBe("39")
    } finally {
      await db.update(s.organization).set({ settings: org!.settings }).where(eq(s.organization.id, ORG))
    }
  })
  it("reads Trailhead's organization as the other readers do", async () => {
    const facts = await readSiteFacts(db as never)
    expect(facts.catalogue.find((r) => r.key === "blowout")?.price).toBe(95)
  })
  it("a save marks the site's facts stale", () => {
    held.tags.length = 0
    revalidateSiteFacts()
    expect(held.tags).toEqual([SITE_FACTS_TAG])
  })
})
