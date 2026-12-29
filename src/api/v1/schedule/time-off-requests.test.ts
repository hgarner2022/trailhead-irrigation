// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"
import { and, eq, isNull, ne } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { callApi } from "../../core/call"
import { apiDb, ctxFor, ORG, owner, readKey, tech } from "../../test-helpers"
import { peopleMe, peopleUpdateMe } from "../people/handlers"
import { scheduleSlots } from "./handlers"
import { scheduleTimeOffAdd, scheduleTimeOffDecide, scheduleTimeOffList, scheduleTimeOffRemove, scheduleTimeOffRequests, scheduleTimeOffWithdraw } from "./time-off"

/** A tech's time off is a request (docs/plans/2026-12-28-personal-settings-time-off-research.md), and Profile's own record. */
const NOW = "2027-04-23T15:00:00Z"
const RYAN = "person_truck-1"
const SECOND = "person_truck-2"
const MON = "2027-04-26"
const TUE = "2027-04-27"

let db: TestDb
const admin = () => ctxFor(db, owner, NOW)
const asTech = () => ctxFor(db, tech, NOW)
const startsOn = async (day: string): Promise<string[]> => (await callApi(ctxFor(db, readKey, NOW), scheduleSlots, { service: "turn-on-8", town: "Erie", from: day, days: 1, zones: 8 })).data.flatMap((d) => d.starts)
const ask = (input: Record<string, unknown> = {}) => callApi(asTech(), scheduleTimeOffAdd, { personId: RYAN, fromDay: MON, ...input } as never)
const requests = async (ctx = admin()) => (await callApi(ctx, scheduleTimeOffRequests, { from: MON })).data
const openAlerts = () => db.select().from(s.adminAlert).where(and(eq(s.adminAlert.kind, "time-off-request"), isNull(s.adminAlert.resolvedAt)))
const queued = async () => (await db.select().from(s.queueItem).where(eq(s.queueItem.kind, "message"))).map((q) => q.payload as { to?: string; data?: { title?: string; detail?: string } })

beforeAll(async () => {
  vi.stubEnv("APP_URL", "https://site.test")
  db = await apiDb()
  await db.update(s.person).set({ truck: null }).where(eq(s.person.id, SECOND))
  await db.update(s.person).set({ email: tech.email, role: "tech" }).where(eq(s.person.id, RYAN))
  await db.delete(s.jobberVisit).where(eq(s.jobberVisit.isBlock, true))
  await db.update(s.visit).set({ status: "cancelled" }).where(and(eq(s.visit.organizationId, ORG), ne(s.visit.id, "p3-turn-on")))
})
afterAll(() => db.close())

describe("a tech's time off is a request", () => {
  it("waits: nothing is blocked, the office gets a Home row and an email, and Approve makes it time off", async () => {
    const added = await ask({ toDay: TUE, note: "Family" })
    expect(added.data.map((r) => r.status)).toEqual(["pending", "pending"])
    expect((await startsOn(MON)).length).toBeGreaterThan(0)
    expect((await callApi(admin(), scheduleTimeOffList, { from: MON })).data).toEqual([])
    const [request] = await requests()
    expect(request).toMatchObject({ personId: RYAN, fromDay: MON, toDay: TUE, status: "pending", note: "Family" })
    const rows = await openAlerts()
    expect(rows).toHaveLength(1)
    expect(rows[0]!.key).toBe(request!.id)
    expect((await queued()).some((m) => m.to === owner.email && m.data?.title === rows[0]!.message)).toBe(true)

    // asking again for the same days adds nothing
    await ask({ toDay: TUE, note: "Family" })
    expect(await requests()).toHaveLength(1)

    const answer = await callApi(admin(), scheduleTimeOffDecide, { id: request!.id, answer: "approve" })
    expect(answer).toMatchObject({ status: "approved", told: true })
    expect(await startsOn(MON)).toEqual([])
    expect(await openAlerts()).toEqual([])
    expect((await queued()).some((m) => m.to === tech.email && m.data?.title === "Time off approved: Mon, Apr 26 to Tue, Apr 27")).toBe(true)
    await expect(callApi(admin(), scheduleTimeOffDecide, { id: request!.id, answer: "decline" })).rejects.toMatchObject({ code: "conflict" })
    // given back whole
    await callApi(asTech(), scheduleTimeOffWithdraw, { id: request!.id })
    expect((await startsOn(MON)).length).toBeGreaterThan(0)
  })

  it("Decline keeps it with the line and blocks nothing", async () => {
    await ask()
    const [request] = await requests()
    await callApi(admin(), scheduleTimeOffDecide, { id: request!.id, answer: "decline", note: "Blowouts that day" })
    expect((await requests(asTech())).map((r) => [r.status, r.declineNote])).toEqual([["declined", "Blowouts that day"]])
    expect((await startsOn(MON)).length).toBeGreaterThan(0)
    await callApi(asTech(), scheduleTimeOffWithdraw, { id: request!.id })
  })

  it("withdrawing clears the Home row, one day or all of them, and a tech cannot answer", async () => {
    await ask()
    const [request] = await requests()
    await expect(callApi(asTech(), scheduleTimeOffDecide, { id: request!.id, answer: "approve" })).rejects.toThrow()
    const added = await ask()
    await callApi(asTech(), scheduleTimeOffRemove, { id: added.data[0]!.id })
    expect(await openAlerts()).toEqual([])
    expect(await requests()).toEqual([])
  })

  it("an admin's add, for themselves or a tech, is approved at once", async () => {
    const added = await callApi(admin(), scheduleTimeOffAdd, { personId: RYAN, fromDay: MON })
    expect(added.data[0]!.status).toBe("approved")
    expect(await openAlerts()).toEqual([])
    await callApi(admin(), scheduleTimeOffRemove, { id: added.data[0]!.id })
  })
})

describe("Profile", () => {
  it("reads and changes the signed-in person's own record; a tech cannot change their email", async () => {
    expect((await callApi(asTech(), peopleMe, {})).id).toBe(RYAN)
    const after = await callApi(asTech(), peopleUpdateMe, { phone: "(970) 555-0100", startAddress: "1 Main St, Erie" })
    expect(after).toMatchObject({ phone: "(970) 555-0100", startAddress: "1 Main St, Erie" })
    await expect(callApi(asTech(), peopleUpdateMe, { email: "new@example.com" })).rejects.toMatchObject({ code: "forbidden" })
  })
})
