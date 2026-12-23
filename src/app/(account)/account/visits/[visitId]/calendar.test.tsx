// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import type { ReactElement, ReactNode } from "react"
import { eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { makeCtx } from "@/api/core/context"
import { apiDb, ORG } from "@/api/test-helpers"

// "Add to calendar" on the visit page carries the time the page shows: the root of the live bug was a page that always gave the calendar no time.
const state = vi.hoisted(() => ({ db: null as unknown, ctx: null as unknown }))
vi.mock("@/db", () => ({ db: () => state.db }))
vi.mock("@/auth", () => ({ auth: async () => ({ principal: { type: "customer" } }), signIn: vi.fn(), signOut: vi.fn() }))
vi.mock("next/navigation", () => ({ notFound: () => { throw new Error("NOT FOUND") }, redirect: (to: string) => { throw new Error(`REDIRECT ${to}`) }, useRouter: vi.fn(), usePathname: vi.fn() }))
vi.mock("../../actions", () => ({ addMyPhoto: vi.fn(), addMyPhotoByLink: vi.fn(), cancelMyVisit: vi.fn(), cancelMyVisitByLink: vi.fn(), changeMyTime: vi.fn(), changeMyTimeByLink: vi.fn(), holdMyTime: vi.fn(), removeMyPhoto: vi.fn() }))
vi.mock("../../account-data", async (original) => ({ ...(await original<typeof import("../../account-data")>()), customerCtx: async () => state.ctx }))

import VisitPage from "./page"

const ID = "p4-turn-on"
let db: TestDb
beforeAll(async () => {
  vi.stubEnv("APP_URL", "https://site.test")
  state.db = db = await apiDb()
  const [visit] = await db.select().from(s.visit).where(eq(s.visit.id, ID))
  state.ctx = makeCtx(db, { kind: "person", id: "c", email: "andrea@example.com", organizationId: ORG, type: "customer", customerId: visit!.customerId }, { now: new Date("2026-12-20T18:00:00Z") })
})
afterAll(() => {
  vi.unstubAllEnvs()
  return db.close()
})
beforeEach(() => db.update(s.visit).set({ status: "scheduled", scheduledOn: "2026-12-31", startTime: "10:00", durationMinutes: 120, startChosenBy: null }).where(eq(s.visit.id, ID)))

const calendar = async () => {
  const page = (await VisitPage({ params: Promise.resolve({ visitId: ID }), searchParams: Promise.resolve({}) })) as ReactElement<{ children: ReactNode[] }>
  const screen = page.props.children[0] as ReactElement<{ calendar?: { googleHref: string; icsHref: string } }>
  return screen.props.calendar!
}

describe("Add to calendar on the visit page", () => {
  it("starts at the chosen time in Mountain time and lasts the visit's minutes", async () => {
    await db.update(s.visit).set({ startChosenBy: "customer" }).where(eq(s.visit.id, ID))
    const { googleHref, icsHref } = await calendar()
    const q = new URL(googleHref).searchParams
    expect(q.get("dates")).toBe("20261231T100000/20261231T120000")
    expect(q.get("ctz")).toBe("America/Denver")
    expect(icsHref).toContain(`/api/visits/${ID}/calendar.ics?token=`)
  })
  it("is the whole day while no time is shown", async () => {
    expect(new URL((await calendar()).googleHref).searchParams.get("dates")).toBe("20261231/20270101")
  })
})
