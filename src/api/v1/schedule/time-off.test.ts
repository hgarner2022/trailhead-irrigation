// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"
import { and, eq, ne } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { loadBusyBlocks } from "@/lib/scheduling/server/time-off"
import { callApi } from "../../core/call"
import { apiDb, ctxFor, ORG, owner, readKey, tech } from "../../test-helpers"
import { scheduleSlots } from "./handlers"
import { scheduleTimeOffAdd, scheduleTimeOffList, scheduleTimeOffRemove } from "./time-off"

/**
 * Time off (docs/plans/2026-11-25-scheduler-design.md, 6.1 and 7.9, test list of step 3), through the handlers and the offer rule: Ryan alone, 12:00 to 18:00,
 * an empty calendar. A span offers no start inside it, a whole day offers none, removing reopens, a tech adds only their own, adding over a booked visit
 * lists it and moves nothing, and the Jobber calendar's busy blocks still merge.
 */
const NOW = "2027-04-23T15:00:00Z"
const RYAN = "person_truck-1"
const SECOND = "person_truck-2"
const MON = "2027-04-26"
const TUE = "2027-04-27"
const WED = "2027-04-28"
const THU = "2027-04-29"
const TARGET = "p3-turn-on"

let db: TestDb
const admin = () => ctxFor(db, owner, NOW)
const asTech = () => ctxFor(db, tech, NOW)
const read = () => ctxFor(db, readKey, NOW)
const startsOn = async (day: string): Promise<string[]> => (await callApi(read(), scheduleSlots, { service: "turn-on-8", town: "Erie", from: day, days: 1, zones: 8 })).data.flatMap((d) => d.starts).sort()
const addOff = (input: Record<string, unknown>, ctx = admin()) => callApi(ctx, scheduleTimeOffAdd, { personId: RYAN, fromDay: MON, ...input } as never)

beforeAll(async () => {
  vi.stubEnv("APP_URL", "https://site.test")
  db = await apiDb()
  await db.update(s.person).set({ hoursStart: "12:00", hoursEnd: "18:00" }).where(eq(s.person.id, RYAN))
  await db.update(s.person).set({ truck: null }).where(eq(s.person.id, SECOND))
  // the signed-in tech is Ryan's row (a tech's own person is found by email); the second person is a colleague, off the schedule so only Ryan is offered
  await db.update(s.person).set({ email: tech.email, role: "tech" }).where(eq(s.person.id, RYAN))
  await db.delete(s.jobberVisit).where(eq(s.jobberVisit.isBlock, true))
  await db.update(s.visit).set({ status: "cancelled" }).where(and(eq(s.visit.organizationId, ORG), ne(s.visit.id, TARGET)))
  await db.update(s.visit).set({ status: "unscheduled", scheduledOn: null, personId: null, startTime: null, durationMinutes: null }).where(eq(s.visit.id, TARGET))
})
afterAll(() => db.close())

describe("time off and the offer rule", () => {
  it("a span of hours offers no start inside it, and removing it reopens them", async () => {
    const before = await startsOn(MON)
    expect(before.length).toBeGreaterThan(4)
    const added = await addOff({ startTime: "14:00", endTime: "16:00", note: "Dentist" })
    expect(added.data).toHaveLength(1)
    expect(added.data[0]).toMatchObject({ personId: RYAN, fromDay: MON, toDay: MON, startTime: "14:00", endTime: "16:00", note: "Dentist" })
    const during = await startsOn(MON)
    // a 60 minute visit may not start where it would run into 14:00 to 16:00
    expect(during.filter((t) => t > "13:00" && t < "16:00")).toEqual([])
    expect(during).toContain("12:00")
    expect(during).toContain("16:00")
    await callApi(admin(), scheduleTimeOffRemove, { id: added.data[0]!.id })
    expect(await startsOn(MON)).toEqual(before)
  })

  it("the same day off added twice is one row, and a span that overlaps a saved day adds only the new days", async () => {
    const first = await addOff({ fromDay: THU })
    const again = await addOff({ fromDay: THU })
    expect(again.data.map((r) => r.id)).toEqual(first.data.map((r) => r.id))
    const span = await addOff({ fromDay: WED, toDay: THU })
    expect(span.data.map((r) => r.fromDay)).toEqual([WED, THU])
    expect(span.data[1]!.id).toBe(first.data[0]!.id)
    const listed = (await callApi(admin(), scheduleTimeOffList, { from: WED, to: THU, personId: RYAN })).data
    expect(listed.map((r) => r.fromDay)).toEqual([WED, THU])
    for (const r of listed) await callApi(admin(), scheduleTimeOffRemove, { id: r.id })
  })

  it("a whole day offers nothing that day, and removing it reopens the day", async () => {
    expect((await startsOn(TUE)).length).toBeGreaterThan(0)
    const added = await addOff({ fromDay: TUE })
    expect(added.data[0]).toMatchObject({ startTime: null, endTime: null })
    expect(await startsOn(TUE)).toEqual([])
    await callApi(admin(), scheduleTimeOffRemove, { id: added.data[0]!.id })
    expect((await startsOn(TUE)).length).toBeGreaterThan(0)
  })

  it("a span of days is one row a day, and Remove takes one day away", async () => {
    const added = await addOff({ fromDay: WED, toDay: THU })
    expect(added.data.map((r) => [r.fromDay, r.toDay])).toEqual([[WED, WED], [THU, THU]])
    expect(await startsOn(WED)).toEqual([])
    expect(await startsOn(THU)).toEqual([])
    await callApi(admin(), scheduleTimeOffRemove, { id: added.data[0]!.id })
    expect((await startsOn(WED)).length).toBeGreaterThan(0)
    expect(await startsOn(THU)).toEqual([])
    const listed = await callApi(admin(), scheduleTimeOffList, { from: WED, to: THU })
    expect(listed.data.map((r) => r.id)).toEqual([added.data[1]!.id])
    // the removed row stays, with its time
    const [kept] = await db.select().from(s.timeOff).where(eq(s.timeOff.id, added.data[0]!.id))
    expect(kept!.removedAt).toBeInstanceOf(Date)
    await callApi(admin(), scheduleTimeOffRemove, { id: added.data[1]!.id })
  })

  it("the Jobber calendar's busy blocks still merge with time off, as busy time", async () => {
    await db.insert(s.jobberVisit).values({ id: `feed:${RYAN}:merge@jobber`, organizationId: ORG, title: "Jobber block", startAt: new Date("2027-05-04T18:00:00Z"), endAt: new Date("2027-05-04T20:00:00Z"), isBlock: true })
    const off = await addOff({ fromDay: "2027-05-05", startTime: "13:00", endTime: "15:00" })
    const blocks = await loadBusyBlocks(db, ORG, new Date("2027-05-03T00:00:00Z"), new Date("2027-05-07T00:00:00Z"))
    expect(blocks.map((b) => b.title).sort()).toEqual(["Jobber block", "Time off"])
    // 13:00 to 15:00 Mountain (MDT, UTC-6) is 19:00 to 21:00 UTC
    expect(blocks.find((b) => b.title === "Time off")).toMatchObject({ personId: RYAN, startAt: "2027-05-05T19:00:00.000Z", endAt: "2027-05-05T21:00:00.000Z" })
    // the Jobber block is 12:00 to 14:00 Mountain on May 4 and takes its starts out the same way
    expect((await startsOn("2027-05-04")).filter((t) => t > "11:00" && t < "14:00")).toEqual([])
    expect((await startsOn("2027-05-05")).filter((t) => t > "12:00" && t < "15:00")).toEqual([])
    await callApi(admin(), scheduleTimeOffRemove, { id: off.data[0]!.id })
    await db.delete(s.jobberVisit).where(eq(s.jobberVisit.id, `feed:${RYAN}:merge@jobber`))
  })
})

describe("adding time off over booked visits", () => {
  it("lists them and moves nothing", async () => {
    await db.update(s.visit).set({ status: "scheduled", personId: RYAN, scheduledOn: THU, startTime: "13:00", durationMinutes: 60 }).where(eq(s.visit.id, TARGET))
    const [before] = await db.select().from(s.visit).where(eq(s.visit.id, TARGET))
    const out = await addOff({ fromDay: THU, startTime: "12:00", endTime: "14:00" })
    expect(out.visitsInside).toHaveLength(1)
    expect(out.visitsInside[0]!.id).toBe(TARGET)
    expect(out.visitsInside[0]!.label).toMatch(/^\S+, \S+/)
    expect((await db.select().from(s.visit).where(eq(s.visit.id, TARGET)))[0]).toEqual(before)
    // hours that miss the visit list nothing
    const miss = await addOff({ fromDay: THU, startTime: "15:00", endTime: "16:00" })
    expect(miss.visitsInside).toEqual([])
    await callApi(admin(), scheduleTimeOffRemove, { id: out.data[0]!.id })
    await callApi(admin(), scheduleTimeOffRemove, { id: miss.data[0]!.id })
  })

  it("the office may still book over it: a move onto time off is a warning in the design's words, and goes through once confirmed", async () => {
    const off = await addOff({ fromDay: WED })
    const { visitsMove } = await import("../visits/handlers")
    await expect(callApi(admin(), visitsMove, { id: TARGET, scheduledOn: WED, personId: RYAN })).rejects.toMatchObject({ code: "conflict", message: expect.stringMatching(/is off that day/) })
    const moved = await callApi(admin(), visitsMove, { id: TARGET, scheduledOn: WED, personId: RYAN, confirm: true })
    expect(moved).toMatchObject({ scheduledOn: WED })
    expect(await startsOn(WED)).toEqual([])
    await callApi(admin(), scheduleTimeOffRemove, { id: off.data[0]!.id })
  })
})

describe("who may add and remove", () => {
  it("a tech adds, lists and removes their own and a colleague's answers not found", async () => {
    const mine = await addOff({ fromDay: MON }, asTech())
    expect(mine.data[0]!.personId).toBe(RYAN)
    // a tech's own add is a request: it is not time off until an admin answers (time-off-requests.test.ts)
    expect(mine.data[0]!.status).toBe("pending")
    expect((await callApi(asTech(), scheduleTimeOffList, { from: MON })).data).toEqual([])
    await callApi(asTech(), scheduleTimeOffRemove, { id: mine.data[0]!.id })
    await expect(addOff({ personId: SECOND }, asTech())).rejects.toMatchObject({ code: "not_found" })
    await expect(callApi(asTech(), scheduleTimeOffList, { from: MON, personId: SECOND })).rejects.toMatchObject({ code: "not_found" })
    const theirs = await addOff({ personId: SECOND, fromDay: MON })
    await expect(callApi(asTech(), scheduleTimeOffRemove, { id: theirs.data[0]!.id })).rejects.toMatchObject({ code: "not_found" })
    // an unlisted row looks the same as a missing one, and the list never names the colleague's
    expect((await callApi(asTech(), scheduleTimeOffList, { from: MON })).data.map((r) => r.id)).not.toContain(theirs.data[0]!.id)
    expect((await callApi(admin(), scheduleTimeOffList, { from: MON })).data.map((r) => r.id)).toContain(theirs.data[0]!.id)
    await callApi(admin(), scheduleTimeOffRemove, { id: theirs.data[0]!.id })
  })

  it("refuses an end before the start, one time alone, a last day before the first and a long stretch; a removed row cannot be removed again", async () => {
    await expect(addOff({ startTime: "15:00", endTime: "14:00" })).rejects.toMatchObject({ code: "unprocessable" })
    await expect(addOff({ startTime: "15:00" })).rejects.toMatchObject({ code: "unprocessable" })
    await expect(addOff({ toDay: "2027-04-20" })).rejects.toMatchObject({ code: "unprocessable" })
    await expect(addOff({ toDay: "2027-07-01" })).rejects.toMatchObject({ code: "unprocessable" })
    const one = await addOff({ fromDay: MON })
    await callApi(admin(), scheduleTimeOffRemove, { id: one.data[0]!.id })
    await expect(callApi(admin(), scheduleTimeOffRemove, { id: one.data[0]!.id })).rejects.toMatchObject({ code: "not_found" })
  })

  it("writes the change log in the settings' words", async () => {
    const one = await addOff({ fromDay: MON, startTime: "12:00", endTime: "14:00" })
    await callApi(admin(), scheduleTimeOffRemove, { id: one.data[0]!.id })
    const log = await db.select().from(s.settingsChange).where(eq(s.settingsChange.field, "Ryan Garner time off"))
    expect(log.map((l) => [l.fromValue, l.toValue])).toContainEqual(["None", "Mon, Apr 26, 12 to 2 pm"])
    expect(log.map((l) => [l.fromValue, l.toValue])).toContainEqual(["Mon, Apr 26, 12 to 2 pm", "Removed"])
  })
})
