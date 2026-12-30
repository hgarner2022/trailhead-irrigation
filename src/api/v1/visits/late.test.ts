// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"
import { eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { callApi } from "../../core/call"
import { apiDb, ctxFor, customerPerson, linesOfJob, owner } from "../../test-helpers"
import { passesSkipVisit } from "../passes/handlers"
import { visitsCancel, visitsCreate, visitsMarkNotDone, visitsUpdate } from "./office"

// A Late visit (`not-closed`: the daily check found its day had passed and nobody marked it complete) keeps every button a scheduled visit has on the
// office's screens (Mark complete, Move, Not complete, Edit, Cancel visit). Each of them must work once the daily check has run, as it did the evening before.
let db: TestDb
const NOW = "2027-05-08T15:00:00Z"
const RYAN = "person_truck-1"
beforeAll(async () => {
  vi.stubEnv("APP_URL", "https://site.test")
  db = await apiDb()
})
afterAll(() => db.close())

const office = () => ctxFor(db, owner, NOW)
const row = async (id: string) => (await db.select().from(s.visit).where(eq(s.visit.id, id)))[0]!
/** A one-off repair whose day passed, as the daily check leaves it. */
const lateRepair = async () => {
  const made = await callApi(office(), visitsCreate, { customerId: "c100", kind: "repair", price: 145 })
  await db.update(s.visit).set({ status: "not-closed", personId: RYAN, scheduledOn: "2027-05-05", startTime: "09:00", startChosenBy: "office", startChosenAt: new Date(NOW), stopOrder: 1 }).where(eq(s.visit.id, made.id))
  return made
}

describe("a Late visit keeps the office's buttons", () => {
  it("Not complete sends it back to Unscheduled with the reason", async () => {
    const made = await lateRepair()
    expect(await callApi(office(), visitsMarkNotDone, { id: made.id, reason: "no-water" })).toMatchObject({ status: "unscheduled", scheduledOn: null })
    expect(await row(made.id)).toMatchObject({ status: "unscheduled", personId: null, scheduledOn: null, startTime: null, startChosenBy: null, notDoneReason: "no-water" })
  })
  it("Cancel visit cancels it, its line and its one-visit job", async () => {
    const made = await lateRepair()
    expect(await callApi(office(), visitsCancel, { id: made.id })).toMatchObject({ status: "cancelled" })
    expect(await row(made.id)).toMatchObject({ status: "cancelled", personId: null, scheduledOn: null, startTime: null })
    expect((await linesOfJob(db, made.jobId)).every((l) => l.cancelledAt)).toBe(true)
    const [job] = await db.select().from(s.job).where(eq(s.job.id, made.jobId))
    expect(job!.cancelledAt).not.toBeNull()
  })
  it("Edit changes its price and keeps it Late on its day", async () => {
    const made = await lateRepair()
    expect(await callApi(office(), visitsUpdate, { id: made.id, price: 195 })).toMatchObject({ amount: 195 })
    expect(await row(made.id)).toMatchObject({ status: "not-closed", scheduledOn: "2027-05-05" })
  })
  it("the office skips a Late Season Pass visit; a customer still cannot", async () => {
    const [visit] = await db.select().from(s.visit).where(eq(s.visit.id, "p6-turn-on"))
    await db.update(s.visit).set({ status: "not-closed", scheduledOn: "2027-05-05", personId: RYAN }).where(eq(s.visit.id, visit!.id))
    await expect(callApi(ctxFor(db, customerPerson(visit!.customerId), NOW), passesSkipVisit, { id: "p6", kind: "turn-on" })).rejects.toMatchObject({ code: "unprocessable" })
    await expect(callApi(office(), passesSkipVisit, { id: "p6", kind: "turn-on" })).resolves.toMatchObject({ status: "skipped" })
    expect(await row(visit!.id)).toMatchObject({ status: "skipped", scheduledOn: null, personId: null })
  })
})
