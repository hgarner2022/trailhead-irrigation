// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"
import { and, eq, isNotNull, isNull, sql } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { callApi } from "../../core/call"
import { apiDb, ctxFor, customerPerson, eventsOf, linesOfPass, writeKey } from "../../test-helpers"
import { SLOT_REFUSAL } from "@/lib/scheduling/server/book-time"
import { passesAddInspection, passesInspectionDays } from "./handlers"

// "Add July inspection" from the account (docs/plans/2026-12-01-pass-timing-rule.md): the July inspection's window in the pass's season, open now or opening within the days Settings says, takes a
// day and an exact time from the server's open times (booked as the customer's); further out it takes a Preference. Nothing is half made when a time was taken a moment ago.

let db: TestDb
beforeAll(async () => {
  vi.stubEnv("APP_URL", "https://site.test")
  db = await apiDb()
})
afterAll(() => db.close())

const NEAR = "2027-06-20T17:00:00Z" // July opens in 11 days: a day and a time
const FAR = "2027-06-01T17:00:00Z" // a month out: a Preference

/** The seed's live 2027 passes that have no inspection yet, with their customer. */
async function openPasses(): Promise<{ id: string; customerId: string }[]> {
  const jobs = await db.select({ id: s.job.id, customerId: s.job.customerId }).from(s.job).where(and(eq(s.job.season, 2027), isNotNull(s.job.passNumber), isNotNull(s.job.soldOn), isNull(s.job.cancelledAt)))
  const out: { id: string; customerId: string }[] = []
  for (const j of jobs) {
    const [has] = await db.select({ id: s.visit.id }).from(s.visit).where(and(eq(s.visit.jobId, j.id), eq(s.visit.kind, "inspection")))
    if (!has) out.push(j)
  }
  return out
}
let pool: { id: string; customerId: string }[] = []
const take = async () => {
  if (pool.length === 0) pool = await openPasses()
  const next = pool.shift()
  if (!next) throw new Error("no open pass left in the seed")
  return next
}
const inspectionOf = async (jobId: string) => (await db.select().from(s.visit).where(and(eq(s.visit.jobId, jobId), eq(s.visit.kind, "inspection"))))[0]

describe("passes.inspectionDays", () => {
  it("within the exact window answers July's open days and times for the yard, one recommended, never who or why", async () => {
    const pass = await take()
    const out = await callApi(ctxFor(db, customerPerson(pass.customerId), NEAR), passesInspectionDays, { id: pass.id })
    expect(out.mode).toBe("exact")
    expect(out.data.length).toBeGreaterThan(0)
    expect(out.data.every((d) => d.day.startsWith("2027-07-") && d.slots.length > 0)).toBe(true)
    expect(out.data.flatMap((d) => d.slots).filter((x) => x.recommended)).toHaveLength(1)
    expect(Object.keys(out.data[0]!.slots[0]!).sort()).toEqual(["end", "recommended", "start"])
    pool.unshift(pass)
  })
  it("further out answers a Preference and no days", async () => {
    const pass = await take()
    await expect(callApi(ctxFor(db, customerPerson(pass.customerId), FAR), passesInspectionDays, { id: pass.id })).resolves.toEqual({ mode: "preference", data: [] })
    pool.unshift(pass)
  })
})

describe("passes.addInspection with the customer's pick", () => {
  it("books a picked day and time on the visit, saved as chosen by the customer, with the line and the event as before", async () => {
    const pass = await take()
    const ctx = ctxFor(db, customerPerson(pass.customerId), NEAR)
    const { data } = await callApi(ctx, passesInspectionDays, { id: pass.id })
    const day = data[1] ?? data[0]!
    const start = day.slots[0]!.start
    const out = await callApi(ctx, passesAddInspection, { id: pass.id, day: day.day, start })
    const visit = await inspectionOf(pass.id)
    expect(visit).toMatchObject({ id: out.visitId, status: "scheduled", scheduledOn: day.day, startTime: start, startChosenBy: "customer", preference: null })
    expect(visit!.personId).toBeTruthy()
    expect(visit!.startChosenAt).toBeInstanceOf(Date)
    const line = (await linesOfPass(db, pass.id)).find((l) => l.visitKind === "inspection")
    expect(line).toMatchObject({ visitId: out.visitId, name: "Mid-season inspection", unitPrice: out.amount, taxable: false, cancelledAt: null })
    expect(await eventsOf(db, { kind: "pass.inspection-added", jobId: pass.id })).toMatchObject([{ visitId: out.visitId, who: "customer", detail: { amount: out.amount } }])
    // no customer message beyond what adding the inspection sent before
    expect(await db.select().from(s.messageLog).where(and(eq(s.messageLog.customerId, pass.customerId), sql`${s.messageLog.kind} in ('date-set', 'date-moved')`))).toEqual([])
  })

  it("refuses a time that was taken a moment ago with the slot sentence, and adds nothing", async () => {
    const pass = await take()
    const ctx = ctxFor(db, customerPerson(pass.customerId), NEAR)
    const { data } = await callApi(ctx, passesInspectionDays, { id: pass.id })
    const day = data[0]!
    const start = day.slots[0]!.start
    // someone else takes every person's place at that start before this customer presses Add it
    const people = await db.select({ id: s.person.id }).from(s.person)
    const other = (await db.select().from(s.visit).where(isNotNull(s.visit.propertyId)).limit(1))[0]!
    for (const p of people) {
      await db.insert(s.visit).values({ organizationId: other.organizationId, jobId: other.jobId, customerId: other.customerId, propertyId: other.propertyId, kind: "repair", status: "scheduled", personId: p.id, scheduledOn: day.day, startTime: start, durationMinutes: 240, startChosenBy: "office", startChosenAt: new Date("2027-06-19T12:00:00Z") })
    }
    await expect(callApi(ctx, passesAddInspection, { id: pass.id, day: day.day, start })).rejects.toMatchObject({ code: "unprocessable", message: SLOT_REFUSAL })
    expect(await inspectionOf(pass.id)).toBeUndefined()
    expect((await linesOfPass(db, pass.id)).some((l) => l.visitKind === "inspection")).toBe(false)
    expect(await eventsOf(db, { kind: "pass.inspection-added", jobId: pass.id })).toEqual([])
    // a time never offered is refused the same way
    await expect(callApi(ctx, passesAddInspection, { id: pass.id, day: "2027-07-04", start: "03:00" })).rejects.toMatchObject({ message: SLOT_REFUSAL })
    expect(await inspectionOf(pass.id)).toBeUndefined()
    pool.push(pass)
  })

  it("refuses a day and time when the inspection takes a Preference, and stores a Preference on the visit", async () => {
    const pass = await take()
    const ctx = ctxFor(db, customerPerson(pass.customerId), FAR)
    await expect(callApi(ctx, passesAddInspection, { id: pass.id, day: "2027-07-06", start: "09:00" })).rejects.toMatchObject({ message: SLOT_REFUSAL })
    await expect(callApi(ctx, passesAddInspection, { id: pass.id, day: "2027-07-06" })).rejects.toMatchObject({ code: "invalid" })
    const out = await callApi(ctx, passesAddInspection, { id: pass.id, preference: "later" })
    expect(await inspectionOf(pass.id)).toMatchObject({ id: out.visitId, status: "unscheduled", scheduledOn: null, startTime: null, startChosenBy: null, preference: "later" })
    expect(await eventsOf(db, { kind: "pass.inspection-added", jobId: pass.id })).toHaveLength(1)
  })

  it("with no pick adds the visit with no day and no Preference, as before", async () => {
    const pass = await take()
    const out = await callApi(ctxFor(db, writeKey, NEAR), passesAddInspection, { id: pass.id })
    expect(await inspectionOf(pass.id)).toMatchObject({ id: out.visitId, status: "unscheduled", scheduledOn: null, startTime: null, preference: null })
  })

  it("reads the exact-day rule from Settings: a longer Season Pass timing makes a month out a day and a time", async () => {
    const pass = await take()
    const [org] = await db.select().from(s.organization).limit(1)
    await db.update(s.organization).set({ settings: { ...org!.settings, seasonPass: { exactWithinDays: 40, recommendedFrom: "05-01", recommendedTo: "05-15" } } }).where(eq(s.organization.id, org!.id))
    try {
      const out = await callApi(ctxFor(db, customerPerson(pass.customerId), FAR), passesInspectionDays, { id: pass.id })
      expect(out.mode).toBe("exact")
      expect(out.data.length).toBeGreaterThan(0)
    } finally {
      await db.update(s.organization).set({ settings: org!.settings }).where(eq(s.organization.id, org!.id))
    }
  })

  it("adds the inspection back after it was canceled or skipped: the same visit is open again with a new line, never a second visit", async () => {
    const { visitsCancelSelf } = await import("../portal/cancel")
    const { passesSkipVisit } = await import("./handlers")
    const pass = await take()
    const customer = ctxFor(db, customerPerson(pass.customerId), FAR)
    const first = await callApi(customer, passesAddInspection, { id: pass.id, preference: "later" })
    // the customer cancels it from the account (a pass visit becomes the pass skip), then adds it back
    await callApi(customer, visitsCancelSelf, { id: first.visitId })
    expect(await inspectionOf(pass.id)).toMatchObject({ status: "skipped" })
    const again = await callApi(customer, passesAddInspection, { id: pass.id, preference: "earlier" })
    expect(again).toMatchObject({ visitId: first.visitId, amount: first.amount })
    expect(await inspectionOf(pass.id)).toMatchObject({ id: first.visitId, status: "unscheduled", scheduledOn: null, personId: null, startTime: null, preference: "earlier" })
    const live = (await linesOfPass(db, pass.id)).filter((l) => l.visitId === first.visitId && !l.cancelledAt)
    expect(live).toHaveLength(1)
    expect(live[0]!.unitPrice * live[0]!.quantity).toBe(first.amount)
    // and once more through the office's skip, with no pick
    await callApi(ctxFor(db, writeKey, FAR), passesSkipVisit, { id: pass.id, kind: "inspection" })
    await expect(callApi(ctxFor(db, writeKey, FAR), passesAddInspection, { id: pass.id })).resolves.toMatchObject({ visitId: first.visitId })
    expect((await db.select().from(s.visit).where(and(eq(s.visit.jobId, pass.id), eq(s.visit.kind, "inspection")))).length).toBe(1)
    expect((await linesOfPass(db, pass.id)).filter((l) => l.visitId === first.visitId && !l.cancelledAt)).toHaveLength(1)
  })
})
