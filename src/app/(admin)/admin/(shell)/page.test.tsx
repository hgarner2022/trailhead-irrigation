// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"
import type { ReactElement } from "react"
import type { TestDb } from "@/db/test-db"
import { callApi } from "@/api/core/call"
import { apiKeysCreate } from "@/api/v1/apikeys/handlers"
import { apiDb, ctxFor, owner, tech } from "@/api/test-helpers"
import snapshot from "@/lib/admin/fixtures/snapshot.json"
import type { AdminData } from "@/lib/admin/types"

// Every admin page, rendered against the seeded in-memory database as the signed-in person: the guard and the
// session's context are the only things stood in for. The seed carries the fixture passes, so each page shows data.
const state = vi.hoisted(() => ({ db: null as unknown, principal: null as unknown }))
vi.mock("@/lib/auth/guard", () => ({ requireAdmin: async () => state.principal }))
vi.mock("@/lib/admin/api-ctx", async () => {
  const { ctxFor } = await import("@/api/test-helpers")
  return { ctxFromSession: async () => ctxFor(state.db as never, state.principal as never) }
})

import HomePage from "./page"
import SchedulePage from "./schedule/page"
import PassesPage from "./passes/page"
import JobsPage from "./jobs/page"
import ReportsPage from "./reports/page"
import VisitsPage from "./visits/page"
import RevenuePage from "./revenue/page"
import CustomersPage from "./customers/page"
import SettingsPage from "./settings/page"
import { loadKeys } from "./settings-keys"

const fixture = snapshot as AdminData
let db: TestDb
beforeAll(async () => {
  db = await apiDb()
  state.db = db
  state.principal = owner
})
afterAll(() => db.close())

const html = (page: ReactElement) => renderToStaticMarkup(page)
const search = <T,>(params: T) => ({ searchParams: Promise.resolve(params) })

describe("the admin pages", () => {
  it("Home greets and lists today's work", async () => {
    const out = html(await HomePage(search({})))
    expect(out).toContain('data-slot="home-screen"')
    expect(out).toContain("Needs action")
  })

  it("Schedule shows the week and takes ?week=, ?day= and ?visit=", async () => {
    const out = html(await SchedulePage(search({})))
    expect(out).toContain('data-slot="schedule-prototype"')
    const first = fixture.visits.find((v) => v.startAt)!
    const onDay = html(await SchedulePage(search({ day: first.startAt!.slice(0, 10) })))
    expect(onDay).toContain('data-slot="schedule-prototype"')
    const one = html(await SchedulePage(search({ week: "2027-05-03", visit: "p4-turn-on", day: "not a day" })))
    expect(one).toContain('data-slot="schedule-prototype"')
  })

  it("Jobs lists the seeded jobs, a pass by its number, takes ?money= and ?kind=, and sends ?job= to the job's page", async () => {
    const out = html(await JobsPage(search({})))
    expect(out).toContain('data-slot="jobs-screen"')
    expect(out).toContain("Season Pass TH-")
    expect(out).toContain("New job")
    expect(html(await JobsPage(search({ money: "bill-sent,overdue", kind: "pass", status: "open" })))).toContain('data-slot="jobs-screen"')
    await expect(JobsPage(search({ job: "j1" }))).rejects.toThrow(/NEXT_REDIRECT/)
  })

  it("Passes is the Jobs screen now: it redirects, with or without a pass", async () => {
    await expect(PassesPage(search({}))).rejects.toThrow(/NEXT_REDIRECT/)
    await expect(PassesPage(search({ pass: "p1" }))).rejects.toThrow(/NEXT_REDIRECT/)
  })

  it("Reports is the home that leads with revenue by month and lists the reports that are real, and /admin/revenue redirects to it", async () => {
    const out = html(await ReportsPage())
    expect(out).toContain('data-slot="reports-home"')
    expect(out).toContain("Revenue by month")
    expect(out).toContain('href="/admin/reports/revenue"')
    expect(out).toContain('href="/admin/reports/aged-receivables"')
    // every report is real, so the home lists each of them
    for (const href of ["/admin/reports/products-and-services", "/admin/reports/quotes", "/admin/reports/season-pass", "/admin/reports/efficiency"]) expect(out).toContain(href)
    expect(() => RevenuePage()).toThrow(/NEXT_REDIRECT/)
  })

  it("Visits is the Schedule's List: /admin/visits redirects there and keeps ?visit=, the filters and, as ?forJob=, the old ?job=", async () => {
    const target = async (params: Record<string, string>) => {
      const err = await VisitsPage(search(params)).catch((e: unknown) => e as { digest?: string })
      return String((err as { digest?: string }).digest).split(";")[2]
    }
    expect(await target({})).toBe("/admin/schedule?view=list")
    expect(await target({ visit: "p3-turn-on" })).toBe("/admin/schedule?view=list&visit=p3-turn-on")
    expect(await target({ money: "owed", work: "done" })).toBe("/admin/schedule?view=list&money=owed&work=done")
    expect(await target({ job: "job_x" })).toBe("/admin/schedule?view=list&forJob=job_x")
    // only what the old page took, a repeated key is its first value, and an explicit forJob beats the old job
    expect(await target({ job: "job_x", forJob: "job_y", junk: "1" })).toBe("/admin/schedule?view=list&forJob=job_y")
    expect(await target({ visit: ["a", "b"] as never })).toBe("/admin/schedule?view=list&visit=a")
  })

  it("the Schedule's List view lists the seeded passes' visits, opens the one in ?visit= and keeps New job", async () => {
    const out = html(await SchedulePage(search({ view: "list" })))
    expect(out).toContain('data-slot="visits-list"')
    expect(out).toContain("New job")
    expect(html(await SchedulePage(search({ view: "list", visit: "p3-turn-on" })))).toContain('data-slot="visits-list"')
    expect(html(await SchedulePage(search({ view: "list", forJob: "nope" })))).toContain("No visits on that job.")
  })

  it("Customers and Settings render with data", async () => {
    const customers = html(await CustomersPage(search({})))
    expect(customers).toContain('data-slot="customers-screen"')
    const settings = html(await SettingsPage())
    expect(settings).toContain('data-slot="settings-screen"')
    // The People tab, through people.list: the seeded admin, Ryan Garner and Tech Two, each with their role in a word.
    expect(settings).toContain("Ryan Garner")
    expect(settings).toContain("Tech Two")
    expect(settings).not.toContain("truck_id")
  })

  it("lists the live API keys on Settings in the tab's words", async () => {
    await callApi(ctxFor(db, owner), apiKeysCreate, { name: "Day view on the phones", scopes: ["read", "write"] })
    // The keys tab is not drawn until it is opened, so read what the page hands the screen.
    const keys = await loadKeys(owner)
    expect(keys).toEqual([expect.objectContaining({ name: "Day view on the phones", scopes: ["read", "write-passes", "write-schedule", "send-messages"] })])
    expect(await loadKeys(tech)).toEqual([])
  })

  it("renders for a tech too, who reads their own visits' data with the office's buttons, and is sent Home from Settings and Reports", async () => {
    // a tech sees only the visits assigned to them (src/api/v1/visible.ts): one visit is theirs, so the Jobs grid has a row
    const db = state.db as TestDb
    const { visit, person, organization } = await import("@/db/schema")
    const { eq } = await import("drizzle-orm")
    const [org] = await db.select({ id: organization.id }).from(organization)
    await db.insert(person).values({ id: "person_tech_page", organizationId: org!.id, name: "Tess Tech", initials: "TT", email: tech.email, role: "tech", truck: "Truck 9" }).onConflictDoNothing()
    const [own] = await db.select({ id: visit.id }).from(visit).limit(1)
    await db.update(visit).set({ personId: "person_tech_page" }).where(eq(visit.id, own!.id))
    state.principal = tech
    try {
      const jobs = html(await JobsPage(search({})))
      expect(jobs).toContain('data-slot="jobs-screen"')
      // a tech books, edits and collects like the office (Hannah, Dec 1 2026); what each press may do is the API's check
      expect(jobs).toContain("New job")
      expect(html(await HomePage(search({})))).toContain('data-slot="home-screen"')
      expect(html(await SchedulePage(search({})))).toContain('data-slot="schedule-prototype"')
      expect(html(await CustomersPage(search({})))).toContain('data-slot="customers-screen"')
      // Settings and Reports are admin-only
      await expect(SettingsPage()).rejects.toThrow("NEXT_REDIRECT")
      await expect(ReportsPage()).rejects.toThrow("NEXT_REDIRECT")
    } finally {
      state.principal = owner
    }
  })
})
