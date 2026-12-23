// @vitest-environment node
// Every season date is Settings data: the office saves other dates (Settings, Services: Bookable from and to, and Season Pass timing) and every surface follows. The saved dates below lie wholly outside
// the seed's (April 15 to May 31, July, October 1 to November 15), so a date, a month word or a season roll read from code shows up here. `season-callers.test.ts` holds every call site to the same rule.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { and, eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import type { PublicPrincipal } from "@/lib/auth/types"
import { getLiveAdminData } from "@/lib/admin/live"
import { portalTimeline } from "@/lib/portal/timeline"
import { nextVisitLine } from "@/lib/pass/server/messages"
import { queueCardExpiryMessages } from "@/lib/pass/server/card-expiry"
import { loadPassPage } from "@/lib/pass/server/pass-page"
import { carryPassesOn } from "@/lib/pass/server/carry-on"
import { loadSeasonTiming } from "@/lib/settings/server/season-timing"
import { completeSession, stubStripe } from "@/lib/stripe/test-stripe"
import { callApi } from "../../core/call"
import { makeCtx } from "../../core/context"
import { resetPublicRate } from "../../core/public-rate"
import { adminKey, apiDb, ctxFor, customerPerson, ORG } from "../../test-helpers"
import { defaultWindows } from "@/lib/settings/defaults"
import { organizationGet } from "../organization/handlers"
import { passesUpdatePreference, passesCreate } from "../passes/handlers"
import { passesSell } from "../passes/sell"
import { jobsList } from "../portal/jobs"
import { customersMe } from "../portal/me"
import { reportsSeasonPass } from "../reports/season-pass"
import { scheduleOfferDays, scheduleSlots } from "../schedule/handlers"
import { servicesUpdate } from "../services/handlers"
import { settingsGet, settingsUpdate } from "../settings/handlers"
import { visitsAreaDays } from "../visits/handlers"
import { bookingsCreatePass, bookingsPassDays } from "./handlers"
import { prerenderToNodeStream } from "react-dom/static"
import SeasonPassPage from "@/app/(site)/season-pass/page"
import SprinklerBlowoutPage from "@/app/(site)/sprinkler-blowout/page"
import SpringTurnOnPage from "@/app/(site)/spring-turn-on/page"
import PricingPage from "@/app/(site)/pricing/page"
import { heroSeason } from "@/components/sections/Hero"
import { homeFaqs } from "@/components/sections/HomeFAQ"
import { llmsText, pricingMdText } from "@/lib/catalogue/published"
import { cityFaqs, getCityData } from "@/lib/city-data"
import { getSeasonalPromo } from "@/lib/nav"
import { serviceJsonLd } from "@/lib/seo"
import { DEFAULT_COMPANY_DETAILS } from "@/lib/settings/company"
import { readSiteFacts, siteFactsOr } from "@/lib/site/facts"
import { blowoutPhase } from "@/lib/site/season-phase"

const { getStripe, reachable, siteFacts } = vi.hoisted(() => ({ getStripe: vi.fn(), reachable: vi.fn(), siteFacts: vi.fn() }))
vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn(), unstable_cache: (f: unknown) => f }))
vi.mock("@/lib/site/facts", async (original) => ({ ...(await original<typeof import("@/lib/site/facts")>()), loadSiteFacts: siteFacts }))
vi.mock("@/lib/stripe/client", async (original) => ({ ...(await original<typeof import("@/lib/stripe/client")>()), getStripe }))
vi.mock("@/lib/pass/server/create", async (original) => ({ ...(await original<typeof import("@/lib/pass/server/create")>()), emailDomainReachable: reachable }))

const DATES = { "turn-on": ["02-20", "03-31"], inspection: ["05-20", "06-15"], blowout: ["08-10", "09-20"] } as const
type Kind = keyof typeof DATES
const NOW = "2027-03-01T15:00:00Z" // the saved turn-on window is open; the seed's opens April 15
const AFTER_ROLL = "2027-09-26T15:00:00Z" // the saved season rolls on September 25; the seed's on November 1

let db: TestDb
let ips = 0
const visitor: PublicPrincipal = { kind: "public", id: "checkout", organizationId: ORG, scopes: ["checkout"] }
const asVisitor = (now = NOW) => makeCtx(db, visitor, { now: new Date(now), clientIp: `203.0.113.${++ips}` })
const office = (now = NOW) => ctxFor(db, adminKey, now)
const inside = (kind: Kind, days: string[]) => {
  expect(days.length, `${kind} has open days`).toBeGreaterThan(0)
  for (const d of days) expect(d.slice(5) >= DATES[kind][0] && d.slice(5) <= DATES[kind][1], `${kind} ${d}`).toBe(true)
}

beforeAll(async () => {
  vi.stubEnv("APP_URL", "https://site.test")
  vi.stubEnv("APP_BOOKING_FORM", "on")
  vi.stubEnv("SEASON_PASS_CHECKOUT", "on")
  db = await apiDb()
  // a person's own season is theirs, not a service's date: everyone works all year here
  await db.update(s.person).set({ seasonStart: null, seasonEnd: null } as never)
  for (const row of await db.select().from(s.service).where(eq(s.service.organizationId, ORG))) {
    const dates = DATES[row.kind as Kind]
    if (dates) await callApi(office(), servicesUpdate, { id: row.id, bookableFrom: dates[0], bookableTo: dates[1] })
  }
  await callApi(office(), settingsUpdate, { section: "seasonPass", value: { exactWithinDays: 10, recommendedFrom: "03-05", recommendedTo: "03-12", blowoutRecommendedFrom: "08-20", blowoutRecommendedTo: "08-28", nextSeasonFrom: "09-25" } })
})
afterAll(() => db.close())
beforeEach(() => { resetPublicRate(); reachable.mockResolvedValue(true) })

let n = 0
async function buyInForm(now: string, days: { kind: Kind; day: string; start: string }[], preferences: Record<string, string>) {
  n++
  const clientKey = `season-dates-key-${n}`
  getStripe.mockReturnValue(stubStripe({ sessions: { [`cs_sd_${n}`]: completeSession(`cs_sd_${n}`, { purpose: "booking-setup", bookingKey: clientKey }, { last4: "4242", customer: `cus_sd_${n}`, pm: `pm_sd_${n}` }) } }).stripe)
  return callApi(asVisitor(now), bookingsCreatePass, {
    clientKey, zones: 8, days, preferences, property: { address: `${n} Season Way`, zip: "80516", city: "Erie" }, contact: { firstName: "Sam", lastName: "Season", email: `sam${n}@example.com`, phone: "(303) 555-0111" },
    card: { choice: "saved", setupSessionId: `cs_sd_${n}` }, consent: { termsAccepted: true },
  } as never)
}
const windowsOf = async (jobId: string) => Object.fromEntries((await db.select().from(s.visit).where(eq(s.visit.jobId, jobId))).map((v) => [v.kind, v.window]))

describe("the dates saved in Settings, on every surface", () => {
  it("are what the one reader answers, and the screen's own save keeps the fields it does not show", async () => {
    const timing = await loadSeasonTiming(ORG, { database: () => db })
    expect(timing).toMatchObject({ windows: { "turn-on": { opens: "02-20", closes: "03-31" }, blowout: { opens: "08-10", closes: "09-20" } }, recommended: { blowout: { from: "08-20", to: "08-28" } }, exactWithinDays: 10, nextSeasonFrom: "09-25" })
    await callApi(office(), settingsUpdate, { section: "seasonPass", value: { exactWithinDays: 10, recommendedFrom: "03-05", recommendedTo: "03-13" } })
    expect((await callApi(office(), settingsGet, {})).seasonPass).toMatchObject({ recommendedTo: "03-13", blowoutRecommendedFrom: "08-20", nextSeasonFrom: "09-25" })
    await callApi(office(), settingsUpdate, { section: "seasonPass", value: { exactWithinDays: 10, recommendedFrom: "03-05", recommendedTo: "03-12" } })
  })

  it("the days offered: a one-off's, the checkout's and the Season Pass form's", async () => {
    const [turnOn] = await db.select().from(s.service).where(and(eq(s.service.organizationId, ORG), eq(s.service.kind, "turn-on")))
    inside("turn-on", (await callApi(asVisitor(), scheduleSlots, { service: turnOn!.key, town: "Erie", from: "2027-03-01", days: 60 })).data.map((d) => d.day))
    for (const kind of ["turn-on", "inspection", "blowout"] as const) inside(kind, (await callApi(asVisitor(), scheduleOfferDays, { town: "Erie", kind, season: 2027, zones: 8 })).days.map((d) => d.day))
    inside("turn-on", (await callApi(asVisitor(), bookingsPassDays, { kind: "turn-on", town: "Erie", zones: 8 })).data.map((d) => d.day))
  })

  it("a pass bought in the form: which visit takes a day, the months, the season, and what the account, the office and the messages then say", async () => {
    // far enough out that the customer may still change it online
    const open = (await callApi(asVisitor(), bookingsPassDays, { kind: "turn-on", town: "Erie", zones: 8 })).data.find((d) => d.day >= "2027-03-08")
    const out = await buyInForm(NOW, [{ kind: "turn-on", day: open!.day, start: open!.slots[0]!.start }], { blowout: "recommended" })
    expect(out).toMatchObject({ season: 2027, visits: [{ kind: "turn-on", day: open!.day }, { kind: "blowout", day: null, preference: "recommended" }] })
    expect(await windowsOf(out.jobId)).toEqual({ "turn-on": "March", blowout: "August" })

    const [job] = await db.select().from(s.job).where(eq(s.job.id, out.jobId))
    const me = ctxFor(db, customerPerson(job!.customerId, `sam${n}@example.com`), NOW)
    const visits = await db.select().from(s.visit).where(eq(s.visit.jobId, out.jobId))
    const spring = visits.find((v) => v.kind === "turn-on")!
    const timing = await loadSeasonTiming(ORG, { database: () => db })

    // the customer's Reschedule
    inside("turn-on", (await callApi(me, visitsAreaDays, { id: spring.id, count: 5 })).days)
    // the account: the Season Pass tab and the visits
    const page = await loadPassPage(me, { pickDays: false })
    expect(page!.pass.visits.map((v) => v.window)).toEqual(["March", "August"])
    const [customer, jobs] = [await callApi(me, customersMe, {}), (await callApi(me, jobsList, {})).data]
    const words = JSON.stringify(portalTimeline(customer, jobs, "2027-03-01", timing).upcoming.map((r) => [r.dayWords, (r as { note?: string }).note]))
    expect(words).toContain("August")
    expect(words).not.toMatch(/October|May\b/)
    // the receipt's "next visit" line
    expect(nextVisitLine(visits.filter((v) => v.kind === "blowout") as never, timing)).toMatch(/August/)
    // the office
    const admin = await getLiveAdminData(office())
    expect(admin.passes.find((p) => p.id === out.jobId)!.visits.map((v) => v.window)).toEqual(["March", "August"])
    // the daily card check: a card that ends in July dies before the saved August blowout, one that ends in August does not
    await db.update(s.customer).set({ cardExpires: "2027-08" }).where(eq(s.customer.id, job!.customerId))
    const warned = async (at: string) => { await queueCardExpiryMessages(db, async () => "https://card.test", "https://site.test", new Date(at)); return (await db.select().from(s.messageLog).where(and(eq(s.messageLog.customerId, job!.customerId), eq(s.messageLog.kind, "card-expiring")))).length }
    expect(await warned("2027-08-01T15:00:00Z")).toBe(0)
    await db.update(s.customer).set({ cardExpires: "2027-07" }).where(eq(s.customer.id, job!.customerId))
    expect(await warned("2027-07-10T15:00:00Z")).toBe(1)
  })

  it("the legacy checkout and the office's sale sell by the same dates", async () => {
    const legacy = await callApi(asVisitor(), passesCreate, { customer: { firstName: "Lee", lastName: "Legacy", email: "legacy@example.com", phone: "(303) 555-0102" }, property: { address: "1 Legacy St", town: "Erie", state: "CO", zip: "80516" }, zones: 8 })
    expect(await windowsOf(legacy.id)).toEqual({ "turn-on": "March", blowout: "August" })
    // the seed would still sell a turn-on on April 10; the saved window closed on March 31
    const late = await callApi(asVisitor("2027-04-10T15:00:00Z"), passesCreate, { customer: { firstName: "Lou", lastName: "Late", email: "late@example.com", phone: "(303) 555-0103" }, property: { address: "2 Legacy St", town: "Erie", state: "CO", zip: "80516" }, zones: 8 })
    expect(Object.keys(await windowsOf(late.id))).toEqual(["blowout"])
    const sold = await callApi(office("2027-04-10T15:00:00Z"), passesSell, { newCustomer: { firstName: "Ora", lastName: "Office", email: "ora@example.com", phone: "(303) 555-0104", property: { address: "3 Legacy St", town: "Erie", state: "CO", zip: "80516" } }, zones: 8, paysBy: "at-visit", termsAccepted: true })
    expect(await windowsOf(sold.id)).toEqual({ blowout: "August" })
  })

  it("the season rolls on the saved day", async () => {
    expect((await callApi(office(NOW), reportsSeasonPass, {})).season).toBe(2027)
    expect((await callApi(office(AFTER_ROLL), reportsSeasonPass, {})).season).toBe(2028)
    const next = await callApi(asVisitor(AFTER_ROLL), passesCreate, { customer: { firstName: "Nia", lastName: "Next", email: "next@example.com", phone: "(303) 555-0105" }, property: { address: "4 Legacy St", town: "Erie", state: "CO", zip: "80516" }, zones: 8 })
    expect(next.season).toBe(2028)
    expect((await buyInForm(AFTER_ROLL, [], { "turn-on": "recommended", blowout: "recommended" })).season).toBe(2028)
  })

  it("the daily run carries a finished pass on into the saved months", async () => {
    const [old] = await db.select().from(s.job).where(and(eq(s.job.organizationId, ORG), eq(s.job.season, 2027), eq(s.job.source, "office")))
    await db.update(s.visit).set({ status: "completed", completedOn: "2027-08-25" }).where(eq(s.visit.jobId, old!.id))
    await carryPassesOn(db, { organizationId: ORG, today: "2027-09-26", now: new Date(AFTER_ROLL) })
    const [next] = await db.select().from(s.job).where(eq(s.job.renewsJobId, old!.id))
    expect(next!.season).toBe(2028)
    expect(await windowsOf(next!.id)).toEqual({ "turn-on": "March", blowout: "August" })
  })

  it("a yard whose own service row has no dates reads the kind's saved dates, never an older copy or the seed", async () => {
    const [org] = await db.select().from(s.organization).where(eq(s.organization.id, ORG))
    const [large] = (await db.select().from(s.service).where(and(eq(s.service.organizationId, ORG), eq(s.service.kind, "turn-on")))).filter((r) => (r.minZones ?? 0) > 12)
    // the older copy still says the seed's dates, as a database whose dates were written straight to the rows would
    await db.update(s.organization).set({ settings: { ...org!.settings, windows: defaultWindows(2025) } }).where(eq(s.organization.id, ORG))
    await db.update(s.service).set({ bookableFrom: null, bookableTo: null }).where(eq(s.service.id, large!.id))
    try {
      inside("turn-on", (await callApi(asVisitor(), scheduleOfferDays, { town: "Erie", kind: "turn-on", season: 2027, zones: 16 })).days.map((d) => d.day))
      // and what an agent reads of the organization is this season's run of the saved dates, not the year they were first typed in
      const { windows } = (await callApi(office(), organizationGet, {})).settings
      expect(windows).toEqual([
        { kind: "turn-on", opensOn: "2027-02-20", closesOn: "2027-03-31" },
        { kind: "inspection", opensOn: "2027-05-20", closesOn: "2027-06-15" },
        { kind: "blowout", opensOn: "2027-08-10", closesOn: "2027-09-20" },
      ])
    } finally {
      await db.update(s.organization).set({ settings: org!.settings }).where(eq(s.organization.id, ORG))
      await db.update(s.service).set({ bookableFrom: "02-20", bookableTo: "03-31" }).where(eq(s.service.id, large!.id))
    }
  })

  it("a customer changes a Preference until the pass's own season opens, whatever this year's window is doing", async () => {
    const [job] = await db.select().from(s.job).where(and(eq(s.job.organizationId, ORG), eq(s.job.season, 2028))) as [typeof s.job.$inferSelect]
    await db.update(s.job).set({ soldOn: "2027-09-26" }).where(eq(s.job.id, job.id))
    const change = (now: string, preference: "earlier" | "later") => callApi(ctxFor(db, customerPerson(job.customerId, "season@example.com"), now), passesUpdatePreference, { id: job.id, kind: "blowout", preference })
    // this year's blowouts are being done; the pass is for next year's
    expect(await change("2027-08-15T15:00:00Z", "later")).toMatchObject({ preference: "later" })
    await expect(change("2028-08-10T15:00:00Z", "earlier")).rejects.toMatchObject({ code: "unprocessable" })
  })

  it("the website: the Season Pass page, the published text, the schema, the town answers and the seasonal switches", async () => {
    const { prices, season } = await siteFactsOr(() => readSiteFacts(db as never))
    expect(season).toEqual(await loadSeasonTiming(ORG, { database: () => db }))
    expect(prices.passVisits.map((v) => v.when)).toEqual(["February to March", "May", "August"])
    const published = [pricingMdText(prices), llmsText(prices)].join("\n")
    for (const said of ["(May, $145 up to 8 zones)", "Schedule between early August and September", "Best booked early August through September; blowouts continue through the end of September", "(February-March,", "blowout (August,", "Available late February through March"]) expect(published).toContain(said)
    const schema = JSON.stringify(serviceJsonLd(prices))
    expect(schema).toContain("Recommended between early August and September")
    expect(schema).toContain("Available late February through March.")
    const faqs = homeFaqs(prices).map((f) => f.answer).join(" ")
    expect(faqs).toContain("with a May inspection")
    const towns = ["erie", "louisville", "firestone", "broomfield"].map((c) => cityFaqs(getCityData(c)!, prices).map((f) => f.answer).join(" ")).join(" ")
    for (const said of ["Late February to early March, once nights", "between early August and September", "Book in August or September"]) expect(towns).toContain(said)
    expect(heroSeason(new Date(2027, 1, 15), season).h1).toContain("Booking now for February and March.")
    expect(getSeasonalPromo(new Date(2027, 7, 15), "/book", season).label).toBe("Now booking: fall blowouts")
    expect(blowoutPhase(new Date(2027, 8, 15), season)).toBe("late")
    // the pages themselves, as the server renders them
    siteFacts.mockResolvedValue({ company: DEFAULT_COMPANY_DETAILS, prices, season, catalogue: [], reviewCount: 1 })
    const html = async (page: () => Promise<React.ReactElement>) => {
      let out = ""
      for await (const chunk of (await prerenderToNodeStream(await page())).prelude) out += String(chunk)
      return out.replaceAll("<!-- -->", "")
    }
    const pass = await html(SeasonPassPage)
    for (const said of ["Two visits, and a May inspection if you want it", "With May inspection", "their August blowout date", "February to March", " in May<"]) expect(pass).toContain(said)
    expect(pass).not.toMatch(/\b(July|October)\b/)
    const blowout = await html(SprinklerBlowoutPage)
    expect(blowout).toContain("is early August through September, and we keep going through September.")
    expect(blowout).not.toContain("late September")
    expect(await html(SpringTurnOnPage)).toContain("it happens late February to early March,")
    expect(await html(PricingPage)).toContain("between early August and September")
  })

  it("a save of the dates rebuilds the website's pages", async () => {
    const { revalidateTag } = await import("next/cache")
    vi.mocked(revalidateTag).mockClear()
    await callApi(office(), settingsUpdate, { section: "seasonPass", value: { exactWithinDays: 11, recommendedFrom: "03-05", recommendedTo: "03-12" } })
    expect(revalidateTag).toHaveBeenCalledTimes(1)
  })
})
