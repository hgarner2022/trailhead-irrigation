// @vitest-environment node
// The website's wording does not follow the dates saved in Settings (the owner has not approved it: PR 399 did, and was reverted because live blowout dates in November changed the blowout page). Whatever is saved,
// every marketing page, the two published files, the schema and the header print what they print at the defaults, in every part of the year.
import { readdirSync } from "node:fs"
import { join } from "node:path"
import type { ReactElement } from "react"
import { prerenderToNodeStream } from "react-dom/static"
import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest"
import { eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { callApi } from "@/api/core/call"
import { adminKey, apiDb, ctxFor, ORG } from "@/api/test-helpers"
import { servicesUpdate } from "@/api/v1/services/handlers"
import { settingsUpdate } from "@/api/v1/settings/handlers"
import { GET as llmsTxt } from "@/app/llms.txt/route"
import { GET as pricingMd } from "@/app/pricing.md/route"
import { Header } from "@/components/sections/Header"
import { loadSeasonTiming } from "@/lib/settings/server/season-timing"
import { serviceJsonLd } from "@/lib/seo"
import { loadSiteFacts } from "./facts"

const held = vi.hoisted(() => ({ db: undefined as unknown, broken: true, reads: 0 }))
vi.mock("@/db", () => ({ db: () => { if (held.broken) throw new Error("DATABASE_URL is not set"); held.reads++; return held.db } }))
vi.mock("react", async (orig) => ({ ...(await orig<typeof import("react")>()), cache: <T,>(fn: T) => fn }))
vi.mock("next/cache", () => ({ unstable_cache: (f: unknown) => f, revalidateTag: vi.fn(), revalidatePath: vi.fn() }))
vi.mock("next/navigation", async (original) => ({ ...(await original<typeof import("next/navigation")>()), usePathname: () => "/", useSearchParams: () => new URLSearchParams(), useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }) }))

type Page = { default: (props: { params: Promise<Record<string, string>>; searchParams: Promise<Record<string, string>> }) => ReactElement | Promise<ReactElement> }
const SITE = join(process.cwd(), "src/app/(site)")
const PAGES = (readdirSync(SITE, { recursive: true }) as string[]).filter((f) => f.endsWith("page.tsx") && !f.startsWith("blog")).sort()
const MONTHS = [0, 3, 8, 9, 10] // winter, turn-ons, before, in and after October

let db: TestDb
beforeAll(async () => {
  db = await apiDb()
  held.db = db
  held.broken = false
  const office = ctxFor(db, adminKey)
  for (const row of await db.select().from(s.service).where(eq(s.service.organizationId, ORG)))
    if (row.kind === "blowout") await callApi(office, servicesUpdate, { id: row.id, bookableFrom: "11-01", bookableTo: "11-30" })
    else if (row.kind === "turn-on") await callApi(office, servicesUpdate, { id: row.id, bookableFrom: "02-20", bookableTo: "03-31" })
    else if (row.kind === "inspection") await callApi(office, servicesUpdate, { id: row.id, bookableFrom: "05-20", bookableTo: "06-15" })
  await callApi(office, settingsUpdate, { section: "seasonPass", value: { exactWithinDays: 10, recommendedFrom: "03-05", recommendedTo: "03-12", blowoutRecommendedFrom: "11-10", blowoutRecommendedTo: "11-20" } })
})
afterEach(() => { vi.useRealTimers() })
afterAll(() => db.close())

const html = async (node: ReactElement) => {
  let out = ""
  for await (const chunk of (await prerenderToNodeStream(node)).prelude) out += String(chunk)
  return out
}
/** Everything the marketing site prints on the 15th of a month, by name. */
async function printed(month: number, saved: boolean): Promise<Record<string, string>> {
  held.broken = !saved
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(2027, month, 15, 12) })
  held.reads = 0
  const { prices, company } = await loadSiteFacts()
  // the saved run really reads the database, so equal text is not two default runs
  expect(held.reads > 0).toBe(saved)
  const out: Record<string, string> = {
    "/pricing.md": await (await pricingMd()).text(),
    "/llms.txt": await (await llmsTxt()).text(),
    schema: JSON.stringify(serviceJsonLd(prices)),
    header: await html(<Header company={company} />),
  }
  for (const file of PAGES) {
    const page = (await import(/* @vite-ignore */ join(SITE, file))) as Page
    const props = { params: Promise.resolve({ city: "erie", slug: "erie" }), searchParams: Promise.resolve({}) }
    out[file] = await html(await page.default(props))
  }
  return out
}

it("the saved blowout dates are November's, and the engine reads them", async () => {
  held.broken = false
  expect((await loadSeasonTiming(ORG, { database: () => db })).windows).toMatchObject({ blowout: { opens: "11-01", closes: "11-30" }, "turn-on": { opens: "02-20", closes: "03-31" } })
})

it.each(MONTHS)("month %i: every page, both published files, the schema and the header are the defaults' word for word", async (month) => {
  const defaults = await printed(month, false)
  const saved = await printed(month, true)
  expect(Object.keys(saved).length).toBeGreaterThan(15)
  for (const [name, text] of Object.entries(saved)) expect(text === defaults[name], `${name} changed`).toBe(true)
  const blowout = saved["sprinkler-blowout/page.tsx"]!
  expect(blowout).toContain("late September through October")
  expect(blowout).not.toMatch(/early November|late November|November is/)
}, 60_000)
