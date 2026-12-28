// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"
import { eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { apiDb } from "@/api/test-helpers"
import { customerMessages } from "./daily"

// One visit's facts cannot be read (the id in `broken`); every other visit reads as it always does.
const { broken, reportError } = vi.hoisted(() => ({ broken: new Set<string>(), reportError: vi.fn() }))
vi.mock("@/lib/messaging/data", async (original) => {
  const real = await original<typeof import("@/lib/messaging/data")>()
  return { ...real, loadVisitFacts: (...args: Parameters<typeof real.loadVisitFacts>) => (broken.has(args[1]) ? Promise.reject(new Error("read failed")) : real.loadVisitFacts(...args)) }
})
vi.mock("@/lib/sentry/report", () => ({ reportError }))

let db: TestDb
// Wednesday May 5 2027, 9 am Mountain.
const NOW = new Date("2027-05-05T15:00:00Z")
beforeAll(async () => {
  vi.stubEnv("APP_URL", "https://site.test")
  db = await apiDb()
  await db.update(s.visit).set({ status: "scheduled", scheduledOn: "2027-05-06", personId: "person_truck-1", startTime: "08:00" }).where(eq(s.visit.id, "p4-turn-on"))
  await db.update(s.visit).set({ status: "scheduled", scheduledOn: "2027-05-06", personId: "person_truck-2", startTime: "09:00" }).where(eq(s.visit.id, "p7-turn-on"))
  // a week out, for the reminder
  await db.update(s.visit).set({ status: "scheduled", scheduledOn: "2027-05-12", personId: "person_truck-1" }).where(eq(s.visit.id, "p3-turn-on"))
  await db.update(s.visit).set({ status: "scheduled", scheduledOn: "2027-05-12", personId: "person_truck-1" }).where(eq(s.visit.id, "p6-turn-on"))
  for (const id of ["p3-turn-on", "p4-turn-on", "p6-turn-on", "p7-turn-on"]) {
    const [v] = await db.select().from(s.visit).where(eq(s.visit.id, id))
    await db.update(s.customer).set({ email: `${id}@example.com` }).where(eq(s.customer.id, v!.customerId))
  }
})
afterAll(() => db.close())

const queuedFor = async (kind: string) => (await db.select().from(s.messageLog)).filter((m) => m.kind === kind).map((m) => m.visitId)

describe("one visit that fails never costs the others their message", () => {
  it("day-before and the reminder: the bad visit is reported and left out, the rest are queued and counted", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined)
    broken.add("p4-turn-on").add("p3-turn-on")
    const out = await customerMessages(db, NOW)
    const dayBefore = await queuedFor("day-before")
    const reminders = await queuedFor("date-confirm")
    expect(dayBefore).toContain("p7-turn-on")
    expect(dayBefore).not.toContain("p4-turn-on")
    expect(reminders).toContain("p6-turn-on")
    expect(reminders).not.toContain("p3-turn-on")
    expect(out).toEqual({ dayBefore: dayBefore.length, dateConfirm: reminders.length })
    expect(reportError).toHaveBeenCalledWith(expect.any(Error), "daily-messages", { step: "day-before", visit: "p4-turn-on" })
    expect(reportError).toHaveBeenCalledWith(expect.any(Error), "daily-messages", { step: "date-confirm", visit: "p3-turn-on" })
    // no customer data in the log line
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain("example.com")
  })

  it("the next run, with the read working again, queues the ones that were left out, and nothing twice", async () => {
    broken.clear()
    expect(await customerMessages(db, NOW)).toEqual({ dayBefore: 1, dateConfirm: 1 })
    expect(await queuedFor("day-before")).toContain("p4-turn-on")
    expect(await customerMessages(db, NOW)).toEqual({ dayBefore: 0, dateConfirm: 0 })
  })
})
