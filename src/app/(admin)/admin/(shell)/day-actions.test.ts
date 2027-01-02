// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { eq, inArray } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { apiDb, ctxFor, owner, tech } from "@/api/test-helpers"
import { callApi } from "@/api/core/call"
import { visitsCreate } from "@/api/v1/visits/office"
import { closedDatesOf } from "@/lib/settings/scheduling"

// The Schedule's day menu runs the real handlers against a seeded database; only the session and the guard are mocked.
const state = vi.hoisted(() => ({ db: null as unknown, principal: null as unknown, revalidated: 0 }))
vi.mock("next/cache", () => ({ revalidatePath: () => void (state.revalidated += 1) }))
vi.mock("@/lib/auth/guard", () => ({ requireAdmin: async () => state.principal }))
vi.mock("@/lib/admin/api-ctx", async () => {
  const { ctxFor } = await import("@/api/test-helpers")
  return { ctxFromSession: async () => ctxFor(state.db as never, state.principal as never, "2027-04-23T15:00:00Z") }
})

import { closeDay, moveDay, openDay, putBackDay } from "./day-actions"

const RYAN = "person_truck-1"
const DAY = "2027-05-11"
const TO = "2027-05-13"

let db: TestDb
beforeAll(async () => {
  vi.stubEnv("APP_URL", "https://site.test")
  db = await apiDb()
  state.db = db
})
afterAll(() => {
  vi.unstubAllEnvs()
  db.close()
})
beforeEach(() => {
  state.principal = owner
  state.revalidated = 0
})

const closed = async () => closedDatesOf((await db.select().from(s.organization))[0]!.settings).dates
const make = async (startTime: string) => (await callApi(ctxFor(db, owner), visitsCreate, { customerId: "c100", kind: "repair", scheduledOn: DAY, startTime, personId: RYAN, price: 145, confirm: true } as never)).id
const rowsOf = async (ids: string[]) => (await db.select().from(s.visit).where(inArray(s.visit.id, ids))).sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id))
const messages = async (ids: string[]) => db.select().from(s.messageLog).where(inArray(s.messageLog.visitId, ids))

describe("Close this day and Open this day", () => {
  it("adds the day to the company's closed days once, keeps the others, and takes it away again", async () => {
    expect(await closeDay("2027-06-01")).toEqual({ ok: true, data: undefined })
    expect(await closeDay(DAY)).toEqual({ ok: true, data: undefined })
    expect(await closeDay(DAY)).toEqual({ ok: true, data: undefined })
    expect(await closed()).toEqual([DAY, "2027-06-01"])
    expect(await openDay(DAY)).toEqual({ ok: true, data: undefined })
    expect(await closed()).toEqual(["2027-06-01"])
    await openDay("2027-06-01")
  })

  it("refuses a value that is not a day, and a tech, in the API's words", async () => {
    expect(await closeDay("tomorrow")).toMatchObject({ ok: false })
    state.principal = tech
    expect(await closeDay(DAY)).toMatchObject({ ok: false })
    expect(await closed()).toEqual([])
  })
})

describe("Move this day's visits", () => {
  it("moves each visit to the day with its own time and person, texts nobody unless asked, and is read again once", async () => {
    const ids = [await make("09:00"), await make("11:00")]
    const out = await moveDay(ids.map((id, i) => ({ id, personId: RYAN, startTime: i === 0 ? "09:00" : "11:00" })), TO)
    expect(out).toEqual({ ok: true, data: { moved: ids, failed: [] } })
    expect(state.revalidated).toBe(1)
    expect((await rowsOf(ids)).map((v) => [v.scheduledOn, v.startTime?.slice(0, 5), v.personId])).toEqual([[TO, "09:00", RYAN], [TO, "11:00", RYAN]])
    expect(await messages(ids)).toHaveLength(0)
  })

  it("'Move and text the customers' queues one message a visit, each about its own visit", async () => {
    await db.update(s.customer).set({ email: "dana@example.com" }).where(eq(s.customer.id, "c100"))
    const ids = [await make("13:00"), await make("15:00")]
    const out = await moveDay(ids.map((id, i) => ({ id, personId: RYAN, startTime: i === 0 ? "13:00" : "15:00" })), "2027-05-14", { notify: true, note: "Rained out today" })
    expect(out).toMatchObject({ ok: true, data: { moved: ids } })
    const sent = await messages(ids)
    expect(sent.filter((m) => m.kind === "date-moved").map((m) => m.visitId).sort()).toEqual([...ids].sort())
  })

  it("into Unscheduled takes the day, time and person away and tells nobody; Undo puts each back", async () => {
    const ids = [await make("08:00")]
    const before = (await messages(ids)).length
    expect(await moveDay([{ id: ids[0]!, personId: RYAN, startTime: "08:00" }], null)).toEqual({ ok: true, data: { moved: ids, failed: [] } })
    expect((await rowsOf(ids))[0]).toMatchObject({ status: "unscheduled", scheduledOn: null, personId: null })
    expect(await messages(ids)).toHaveLength(before)
    expect(await putBackDay([{ id: ids[0]!, day: DAY, personId: RYAN, startTime: "08:00" }])).toEqual({ ok: true, data: { moved: ids, failed: [] } })
    expect((await rowsOf(ids))[0]).toMatchObject({ status: "scheduled", scheduledOn: DAY, personId: RYAN })
    expect(await messages(ids)).toHaveLength(before)
  })

  it("a visit the API refuses stays, with its words, and the rest still move", async () => {
    const ids = [await make("10:00"), await make("12:00")]
    await db.update(s.visit).set({ status: "completed", completedOn: DAY }).where(eq(s.visit.id, ids[0]!))
    const out = await moveDay(ids.map((id) => ({ id, personId: RYAN, startTime: "10:00" })), "2027-05-17")
    expect(out).toMatchObject({ ok: true, data: { moved: [ids[1]], failed: [{ id: ids[0], message: expect.any(String) }] } })
  })

  it("refuses an empty list", async () => {
    expect(await moveDay([], TO)).toMatchObject({ ok: false })
  })
})
