// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { apiDb } from "@/api/test-helpers"
import { visitCalendarUrl } from "@/lib/messaging/tokens"

const holder = vi.hoisted(() => ({ db: null as unknown }))
vi.mock("@/db", () => ({ db: () => holder.db }))

import { GET } from "./route"

// The .ics says the time the customer sees: the exact start for the service's minutes once it was chosen, the whole day while it is only the office's estimate.
const ID = "p4-turn-on"
let db: TestDb
beforeAll(async () => {
  vi.stubEnv("APP_URL", "https://site.test")
  holder.db = db = await apiDb()
})
afterAll(() => {
  vi.unstubAllEnvs()
  return db.close()
})
beforeEach(() => db.update(s.visit).set({ status: "scheduled", scheduledOn: "2026-12-31", startTime: "10:00", durationMinutes: 120, startChosenBy: null }).where(eq(s.visit.id, ID)))

const file = async () => {
  const out = await GET(new Request(visitCalendarUrl("https://site.test", ID)), { params: Promise.resolve({ id: ID }) })
  expect(out.status).toBe(200)
  return out.text()
}

describe("a visit's calendar file", () => {
  it("starts at a chosen time in Mountain time and lasts the visit's minutes", async () => {
    await db.update(s.visit).set({ startChosenBy: "customer" }).where(eq(s.visit.id, ID))
    const ics = await file()
    expect(ics).toContain("DTSTART:20261231T170000Z")
    expect(ics).toContain("DTEND:20261231T190000Z")
  })
  it("is the whole day while the time is not one the customer was shown", async () => {
    const ics = await file()
    expect(ics).toContain("DTSTART;VALUE=DATE:20261231")
    expect(ics).not.toContain("T170000Z")
  })
})
