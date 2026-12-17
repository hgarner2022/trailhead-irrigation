import { beforeAll, describe, expect, it, vi } from "vitest"
import { render } from "@testing-library/react"
import snapshot from "@/lib/admin/fixtures/snapshot.json"
import type { AdminData } from "@/lib/admin/types"
import { ADMIN_ROUTES } from "@/lib/admin/links"
import { UndoToastProvider } from "@/components/blocks/UndoToast"
import { HomeScreen } from "./HomeScreen"
import { ScheduleScreen } from "./ScheduleScreen"
import { JobScreen } from "./JobScreen"
import { JobsScreen } from "./JobsScreen"
import { VisitsScreen } from "./list-fixture"
import { CustomersScreen } from "./CustomersScreen"
import { AgedReceivablesReport } from "./design/reports/AgedReceivablesReport"
import { ReportsHome } from "./design/reports/ReportsHome"
import { RevenueReport } from "./design/reports/RevenueReport"
import { LIVE_REPORTS } from "./design/reports/report-list"
import { TODAY as REPORTS_TODAY, WORLD, WORLD_REVENUE } from "./design/reports/report-world"
import { fakeActions } from "./invoices/invoices-fixture"
import { SettingsScreen } from "./SettingsScreen"
import { VISITS_TODAY, noCardVisitId, passVisitId, visitsData } from "./visits-fixture"
import { JOBS_TODAY, jobsData } from "./jobs-fixture"

// The navigation audit (Hannah, Nov 17 2026: "When I say Open pass, it leads to the open pass"): every link on every admin
// screen, with its panel open where it has one, goes to a page that is in the left column or off the site (tel, mailto,
// Stripe's hosted pages), never to a page that is not in the rail, and a link that names a record carries it.

const TODAY = "2026-11-12T19:56:30Z"
const snap = snapshot as AdminData

beforeAll(() => {
  Element.prototype.hasPointerCapture ??= () => false
  Element.prototype.setPointerCapture ??= () => undefined
  Element.prototype.releasePointerCapture ??= () => undefined
  Element.prototype.scrollIntoView ??= () => undefined
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} })
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: query === "(min-width: 1024px)", media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
})

/** Every href in the document, panels and portals included. */
const hrefs = () => [...document.querySelectorAll<HTMLAnchorElement>("a[href]")].map((a) => a.getAttribute("href")!)

const external = (href: string) => /^(https?:|tel:|mailto:|#)/.test(href)
const pathOf = (href: string) => href.split("?")[0]!.split("#")[0]!.replace(/\/$/, "") || "/"

function assertRoutes(found: string[]) {
  const bad = found.filter((h) => !external(h) && !(ADMIN_ROUTES as readonly string[]).includes(pathOf(h)) && !pathOf(h).startsWith("/admin/invoices/") && !pathOf(h).startsWith("/admin/jobs/") && !pathOf(h).startsWith("/admin/customers/") && !pathOf(h).startsWith("/admin/reports/"))
  expect(bad, `links outside the left column: ${bad.join(", ")}`).toEqual([])
}

const wrap = (node: React.ReactNode) => render(<UndoToastProvider>{node}</UndoToastProvider>)

describe("every link on an admin screen goes to a page in the left column", () => {
  it("Home", () => {
    wrap(<HomeScreen data={snap} today={TODAY} />)
    const found = hrefs()
    expect(found.length).toBeGreaterThan(0)
    assertRoutes(found)
  })

  it("Schedule, the week and the day, with a visit panel open", () => {
    const stop = snap.visits.find((v) => v.startAt && v.status === "scheduled")!.id
    wrap(<ScheduleScreen data={snap} today={TODAY} defaultVisitId={stop} defaultSelectedId={stop} />)
    assertRoutes(hrefs())
  })

  it("Visits, with a pass visit's panel open, and filtered to a job", () => {
    wrap(<VisitsScreen data={visitsData} today={VISITS_TODAY} defaultVisitId={passVisitId} />)
    const found = hrefs()
    // the panel names its job and links to it on Jobs: the way up from a visit
    expect(found).toContain("/admin/jobs/job_" + visitsData.passes.find((p) => visitsData.visits.find((v) => v.id === passVisitId)?.passId === p.id)!.id)
    assertRoutes(found)
  })

  it("Visits filtered to one job", () => {
    wrap(<VisitsScreen data={visitsData} today={VISITS_TODAY} defaultVisitId={noCardVisitId} jobId="job_p-office" />)
    assertRoutes(hrefs())
  })

  it("Customers: every row goes to the customer's own page, in the left column", () => {
    wrap(<CustomersScreen data={visitsData} today={VISITS_TODAY} />)
    const found = hrefs()
    expect(found.filter((h) => h.startsWith("/admin/customers/")).length).toBeGreaterThanOrEqual(1)
    assertRoutes(found)
  })

  it("Jobs, the list", () => {
    wrap(<JobsScreen data={jobsData} today={JOBS_TODAY} />)
    assertRoutes(hrefs())
  })

  it("The job page, for a one-off job and for a pass job", () => {
    const first = wrap(<JobScreen data={jobsData} today={JOBS_TODAY} jobId="job-g" />)
    const found = hrefs()
    expect(found).toContain("/admin/customers/c-ben")
    assertRoutes(found)
    first.unmount()
    wrap(<JobScreen data={jobsData} today={JOBS_TODAY} jobId="job_p-office" />)
    expect(hrefs()).toContain("/admin/customers/c-dana")
    assertRoutes(hrefs())
  })

  it("Reports", () => {
    const home = wrap(<ReportsHome revenue={WORLD_REVENUE} unpaid={WORLD.unpaid} today={REPORTS_TODAY} reports={LIVE_REPORTS} />)
    expect(hrefs()).toEqual(expect.arrayContaining(["/admin/reports/revenue", "/admin/reports/aged-receivables"]))
    // the home lists only the reports that are real
    expect(hrefs().filter((h) => h.startsWith("/admin/reports/"))).toEqual(expect.not.arrayContaining(["/admin/reports/quotes", "/admin/reports/season-pass", "/admin/reports/products-and-services"]))
    assertRoutes(hrefs())
    home.unmount()
    const revenue = wrap(<RevenueReport revenue={WORLD_REVENUE} today={REPORTS_TODAY} />)
    assertRoutes(hrefs())
    revenue.unmount()
    wrap(<AgedReceivablesReport unpaid={WORLD.unpaid} today={REPORTS_TODAY} live={{ actions: fakeActions() }} />)
    expect(hrefs()).toContain("/admin/invoices/i11")
    assertRoutes(hrefs())
  })

  it("Settings", () => {
    wrap(<SettingsScreen data={snap} today={TODAY} />)
    assertRoutes(hrefs())
  })

  it("nothing links to the Passes page", () => {
    wrap(<HomeScreen data={snap} today={TODAY} />)
    expect(hrefs().filter((h) => h.startsWith("/admin/passes"))).toEqual([])
  })
})
