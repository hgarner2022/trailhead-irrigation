// @vitest-environment node
import { NO_TAX } from "@/lib/jobs/tax"
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"
import { eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { callApi } from "@/api/core/call"
import { apiDb, ctxFor, jobIdOfPassId, linesOfJob, ORG, owner, passViewOf, readKey, setPass, tech } from "@/api/test-helpers"
import { linesOfVisit, visitPrice } from "@/lib/jobs/lines"
import { eventsNote } from "@/api/v1/events/handlers"
import { visitsConfirm, visitsMove } from "@/api/v1/visits/handlers"
import { visitsCancel } from "@/api/v1/visits/office"
import { recordEvent } from "@/lib/events/record"
import snapshot from "./fixtures/snapshot.json"
import { getLiveAdminData } from "./live"
import type { AdminData } from "./types"
import { routePeople } from "./people"

/** A tech's live data, read while the visit is theirs: a tech sees only the visits assigned to them (`src/api/v1/visible.ts`). The visit's person is put back after. */
async function techDataOn(db: TestDb, visitId: string): Promise<AdminData> {
  await db.insert(s.person).values({ id: "person_tech_live", organizationId: ORG, name: "Tess Tech", initials: "TT", email: tech.email, role: "tech", truck: "Truck 9" }).onConflictDoNothing()
  const [before] = await db.select({ personId: s.visit.personId }).from(s.visit).where(eq(s.visit.id, visitId))
  await db.update(s.visit).set({ personId: "person_tech_live" }).where(eq(s.visit.id, visitId))
  try {
    return await getLiveAdminData(ctxFor(db, tech))
  } finally {
    await db.update(s.visit).set({ personId: before!.personId }).where(eq(s.visit.id, visitId))
  }
}

const fixture = snapshot as AdminData
let db: TestDb
let data: AdminData

beforeAll(async () => {
  vi.stubEnv("APP_URL", "https://site.test")
  db = await apiDb()
  await db.update(s.person).set({ calendarFeedUrl: "https://calendar.example.com/t1.ics" }).where(eq(s.person.id, "person_truck-1"))
  await db.insert(s.jobberVisit).values({ id: "feed:person_truck-1:a", organizationId: ORG, title: "Day off", startAt: new Date("2027-05-06T13:00:00Z"), endAt: new Date("2027-05-06T23:00:00Z"), isBlock: true })
  // The failed card is the customer's.
  const p3 = await passViewOf(db, "p3")
  await db.update(s.customer).set({ cardFailedAt: new Date("2027-04-19T10:00:00Z") }).where(eq(s.customer.id, p3.customerId))
  await callApi(ctxFor(db, owner), visitsMove, { id: "p4-turn-on", personId: "person_truck-1", scheduledOn: "2027-05-05", startTime: "09:30", confirm: true })
  await db.insert(s.queueItem).values({ organizationId: ORG, kind: "geocode", key: "bad", status: "failed", lastError: "Nominatim answered 429", attempts: 5 })
  await setPass(db, "p5", { status: "cancelled" })
  const p5 = await jobIdOfPassId(db, "p5")
  await db.insert(s.adminAlert).values({ organizationId: ORG, kind: "pass-cancelled", key: p5, jobId: p5, message: "Season Pass TH-2027-0005 canceled: Sam, Erie" })
  data = await getLiveAdminData(ctxFor(db, owner))
})
afterAll(() => db.close())

describe("getLiveAdminData", () => {
  it("carries every part of AdminData, scoped to the organization", () => {
    expect(Object.keys(data).sort()).toEqual([...Object.keys(fixture), "billing", "blocks", "jobs", "photos", "photosConfigured", "services", "timeOff", "timeOffRequests"].sort())
    // no photos yet, and the store's token is not set in the tests, so the Photos section would say "Photos are not set up yet."
    expect(data.photos).toEqual([])
    expect(data.photosConfigured).toBe(false)
    expect(data.services?.map((x) => x.key)).toContain("repair")
    expect(data.organizationId).toBe(ORG)
    expect(Number.isNaN(Date.parse(data.syncedAt))).toBe(false)
  })
  it("has the fixture's passes, clients and quotes and invoices from the mirror", () => {
    expect(data.passes.map((p) => p.number).sort()).toEqual(fixture.passes.map((p) => p.number).sort())
    expect(data.clients).toHaveLength(fixture.clients.length)
    expect(new Set(data.clients.map((c) => c.id)).size).toBe(data.clients.length)
    expect(data.quotes).toHaveLength(fixture.quotes.length)
    expect(data.invoices).toHaveLength(fixture.invoices.length)
    expect(data.clients.filter((c) => c.hasPass).length).toBeGreaterThan(5)
  })
  it("shapes a pass with its visits in order, its consent and its card", () => {
    const p1 = data.passes.find((p) => p.id === "job_p1")!
    expect(p1.visits.map((v) => v.kind)).toEqual(["turn-on", "inspection", "blowout"])
    expect(p1.visits[0]).toMatchObject({ window: "May", amount: 145 })
    // The fixture keeps only the day, so a scheduled visit with no time reads as 08:00 Mountain.
    expect(p1.visits[0]!.scheduledAt).toBe("2027-05-03T14:00:00Z")
    expect(p1.consent).toMatchObject({ termsVersion: "2026-11", marketingOptIn: true, source: "checkout" })
    expect(p1.cardLast4).toBe("4242")
    // The customer holds the card; the client carries it for the Customers panel's Card line.
    expect(data.clients.find((c) => c.id === p1.clientId)?.card).toMatchObject({ last4: "4242", expires: "2028-08" })
    expect(p1.accessNote).toBeTruthy()
  })
  it("lists app visits and the mirror's visits, with the person and the stop", () => {
    const moved = data.visits.find((v) => v.id === "p4-turn-on")!
    expect(moved).toMatchObject({ isPass: true, personId: "person_truck-1", status: "scheduled", startAt: "2027-05-05T15:30:00Z" })
    expect(data.visits.filter((v) => !v.isPass).length).toBeGreaterThan(100)
    expect(data.visits.every((v) => v.id && v.clientId !== undefined && v.town)).toBe(true)
  })
  it("reads people, areas, settings and the change log through the handlers", () => {
    // owners first: the seeded admin (no truck, so not on the schedule), Ryan Garner, then Tech Two
    expect(data.settings.people.map((p) => [p.name, p.role, p.truck ?? null])).toEqual([["Owner", "admin", null], ["Ryan Garner", "admin", "Truck 1"], ["Tech Two", "tech", "Truck 2"]])
    expect(routePeople(data.settings.people).map((p) => p.id)).toEqual(["person_truck-1", "person_truck-2"])
    expect(data.settings.areas).toHaveLength(fixture.settings.areas.length)
    expect(data.settings.windows).toHaveLength(fixture.settings.windows.length)
    expect(data.settings.messages.length).toBe(fixture.settings.messages.length)
    expect(data.settingsChanges).toEqual([])
  })
  it("shows the pass-cancel task's alert once as a pass-cancelled row, not also the computed one", () => {
    const rows = data.attention.filter((a) => a.kind === "pass-cancelled" && a.passId === "job_p5")
    expect(rows).toHaveLength(1)
    expect(rows[0]!.message).toBe("Season Pass TH-2027-0005 canceled: Sam, Erie")
  })

  it("raises attention rows for a failed card and a failed queue item", () => {
    expect(data.attention).toEqual(expect.arrayContaining([
      // one row per customer, named: the card is the customer's, not the pass's
      expect.objectContaining({ kind: "charge-failed", customerId: expect.any(String), message: expect.stringMatching(/^The card for .+ didn't go through; .+ has the update link$/) }),
      expect.objectContaining({ kind: "jobs-failed", message: expect.stringContaining("429") }),
    ]))
  })
  it("totals the months and returns the calendar blocks", () => {
    expect(data.monthTotals.length).toBeGreaterThan(3)
    expect(data.monthTotals.every((m) => m.month >= 1 && m.month <= 12 && m.revenue >= 0)).toBe(true)
    expect(data.blocks).toEqual([{ personId: "person_truck-1", title: "Day off", startAt: "2027-05-06T13:00:00.000Z", endAt: "2027-05-06T23:00:00.000Z" }])
  })
})

describe("a read-only caller", () => {
  it("gets the screens' data without the contact details the handlers hide", async () => {
    const limited = await getLiveAdminData(ctxFor(db, readKey))
    expect(limited.passes.find((p) => p.id === "job_p1")!.accessNote).toBeUndefined()
    expect(limited.passes).toHaveLength(data.passes.length)
  })
})

describe("a tech's own customers", () => {
  it("carries them for a tech only, by the rule messages.send holds a tech to", async () => {
    expect((await getLiveAdminData(ctxFor(db, owner))).ownCustomerIds).toBeUndefined()
    const [person] = await db.select().from(s.person).where(eq(s.person.role, "tech"))
    const visits = await db.select().from(s.visit)
    const first = visits[0]!
    const other = visits.find((v) => v.customerId !== first.customerId)!
    await db.update(s.person).set({ email: tech.email }).where(eq(s.person.id, person!.id))
    await db.update(s.visit).set({ personId: person!.id }).where(eq(s.visit.id, first.id))
    try {
      const own = (await getLiveAdminData(ctxFor(db, tech))).ownCustomerIds
      expect(own).toContain(first.customerId)
      expect(own).not.toContain(other.customerId)
    } finally {
      await db.update(s.person).set({ email: person!.email }).where(eq(s.person.id, person!.id))
      await db.update(s.visit).set({ personId: first.personId }).where(eq(s.visit.id, first.id))
    }
  })
})

describe("the story of a customer, a job and a visit", () => {
  it("carries each record's events and messages as ready lines, a note included, and a tech never reads the money", async () => {
    const ctx = ctxFor(db, owner)
    const [v] = await db.select({ id: s.visit.id, jobId: s.visit.jobId, customerId: s.visit.customerId }).from(s.visit).where(eq(s.visit.id, "p4-turn-on"))
    await callApi(ctx, eventsNote, { about: "visit", aboutId: v!.id, text: "Gate was open.\nDog inside." })
    await callApi(ctx, eventsNote, { about: "customer", aboutId: v!.customerId, text: "Prefers a call" })
    await recordEvent(db, { organizationId: ORG, about: "payment", aboutId: "pay-story", customerId: v!.customerId, jobId: v!.jobId, visitId: v!.id, kind: "payment.succeeded", detail: { amount: 145, method: "cash" }, who: "system" })
    // another organization's event never shows
    await db.insert(s.organization).values({ id: "org-other", name: "Other", termsVersion: "1", settings: { windows: [], bufferPercentEarly: 0, bufferPercentLate: 0, fallTownOrder: [], springTownOrder: [], messages: [] } })
    await recordEvent(db, { organizationId: "org-other", about: "visit", aboutId: v!.id, customerId: v!.customerId, jobId: v!.jobId, visitId: v!.id, kind: "note", detail: { text: "Not ours" }, who: "system" })

    const live = await getLiveAdminData(ctx)
    const visit = live.visits.find((x) => x.id === v!.id)!
    expect(visit.timeline!.map((l) => l.what)).toEqual(expect.arrayContaining(["Gate was open.\nDog inside.", "$145 paid by cash"]))
    expect(live.jobs!.find((j) => j.id === v!.jobId)!.timeline!.map((l) => l.what)).toContain("Gate was open.\nDog inside.")
    const client = live.clients.find((c) => c.id === v!.customerId)!
    expect(client.timeline!.map((l) => l.what)).toEqual(expect.arrayContaining(["Prefers a call", "Gate was open.\nDog inside."]))
    expect(JSON.stringify([visit.timeline, client.timeline])).not.toContain("Not ours")
    // a client read from the Jobber mirror has no customer row to attach a note to, so it has no story and its panel no block
    expect(live.clients.find((c) => !c.app)?.timeline).toBeUndefined()

    const asTech = await techDataOn(db, v!.id)
    const techVisit = asTech.visits.find((x) => x.id === v!.id)!
    expect(techVisit.timeline!.map((l) => l.what)).toContain("Gate was open.\nDog inside.")
    // a tech takes and refunds the money on their own visits (Hannah, Dec 1 2026), so their own visit's story carries it
    expect(techVisit.timeline!.map((l) => l.what)).toContain("$145 paid by cash")
  })
})

describe("a row about a provider's monthly limit", () => {
  it("keeps its own kind and key, never a failed task's Retry", async () => {
    await db.insert(s.adminAlert).values({ organizationId: ORG, kind: "provider-limit", key: "jev-2027-05", message: "Jev is resting." })
    const row = (await getLiveAdminData(ctxFor(db, owner))).attention.find((a) => a.message === "Jev is resting.")
    expect(row).toMatchObject({ kind: "provider-limit", key: "jev-2027-05" })
    await db.delete(s.adminAlert).where(eq(s.adminAlert.kind, "provider-limit"))
  })
})

describe("a charge with no card to charge", () => {
  it("shows a No card row with the visit and the pass while the visit is unpaid, and drops it once the money is recorded", async () => {
    await db.insert(s.adminAlert).values({ organizationId: ORG, kind: "no-card", key: "p6-turn-on", jobId: "job_p6", message: "No card to charge for Dana's spring turn-on" })
    const row = (await getLiveAdminData(ctxFor(db, owner))).attention.find((a) => a.kind === "no-card")
    expect(row).toMatchObject({ kind: "no-card", visitId: "p6-turn-on", passId: "job_p6", message: "No card to charge for Dana's spring turn-on" })
    const [visit] = await db.select().from(s.visit).where(eq(s.visit.id, "p6-turn-on"))
    await db.insert(s.charge).values({ organizationId: ORG, jobId: visit!.jobId, customerId: visit!.customerId, visitId: "p6-turn-on", attempt: 1, amount: visitPrice(linesOfVisit(await linesOfJob(db, visit!.jobId), visit!.id), NO_TAX), method: "cash", status: "succeeded", paidOn: "2027-05-07" })
    expect((await getLiveAdminData(ctxFor(db, owner))).attention.some((a) => a.kind === "no-card")).toBe(false)
  })
})

describe("a visit marked complete before its scheduled day", () => {
  it("makes the customer's Last visit the day it was done, never the day it was scheduled for", async () => {
    const customerId = (await passViewOf(db, "p3")).customerId
    await db.update(s.visit).set({ status: "completed", scheduledOn: "2027-05-04", completedOn: "2027-04-19" }).where(eq(s.visit.id, "p3-turn-on"))
    const after = await getLiveAdminData(ctxFor(db, owner))
    const client = after.clients.find((c) => c.id === customerId)!
    expect(client.lastVisitAt?.slice(0, 10)).toBe("2027-04-19")
  })
})

describe("Move's two facts on a visit (step 4)", () => {
  it("reads Waiting on customer from the move that asked, ends it on a confirmation, and marks a told window as a booked time", async () => {
    const ctx = ctxFor(db, owner)
    const [v] = await db.select().from(s.visit).where(eq(s.visit.id, "p9-blowout"))
    await db.update(s.property).set({ mustBeHome: true }).where(eq(s.property.id, v!.propertyId))
    // the snapshot keeps no contact details, so this customer could not be reached and Waiting on customer (only when the ask went out) would never show: give them a mobile
    await db.update(s.customer).set({ phone: "+13035550142" }).where(eq(s.customer.id, v!.customerId))
    // each action at its own minute: the story is ordered by time
    const at = (minute: number) => ctxFor(db, owner, `2027-04-20T16:${String(minute).padStart(2, "0")}:00Z`)
    await callApi(at(1), visitsMove, { id: "p9-blowout", personId: "person_truck-1", scheduledOn: "2027-10-05", confirm: true })
    await callApi(at(2), visitsMove, { id: "p9-blowout", personId: "person_truck-1", scheduledOn: "2027-10-06", confirm: true, notify: true })
    const read = async () => (await getLiveAdminData(ctx)).visits.find((x) => x.id === "p9-blowout")!
    expect(await read()).toMatchObject({ waiting: true })
    expect(await read()).not.toHaveProperty("timeBooked")
    // the day-before text went for its present day: the time is booked
    await db.insert(s.messageLog).values({ organizationId: ORG, customerId: v!.customerId, visitId: v!.id, kind: "day-before", key: "p9-blowout-2027-10-06", channel: "sms", to: "303-555-0100", subject: null, body: "x", data: {}, status: "sent" })
    expect(await read()).toMatchObject({ waiting: true, timeBooked: true })
    // Home's Needs action has one Waiting on customer row for it, keyed by the visit and its day, opening the visit (the design's words)
    const home = async () => (await getLiveAdminData(ctx)).attention.filter((a) => a.kind === "waiting")
    expect(await home()).toMatchObject([{ kind: "waiting", key: "p9-blowout@2027-10-06", visitId: "p9-blowout", since: "2027-04-20T16:02:00.000Z" }])
    expect((await home())[0]!.message).toMatch(/^Waiting on customer: .+ was asked to confirm Wed, Oct 6$/)
    await callApi(at(3), visitsConfirm, { id: "p9-blowout" })
    expect(await read()).not.toHaveProperty("waiting")
    expect(await home()).toEqual([])
    // a tech's read has the same facts (the events they may read include visit.*)
    expect((await techDataOn(db, "p9-blowout")).visits.find((x) => x.id === "p9-blowout")).toMatchObject({ timeBooked: true })
  })
})

describe("a canceled visit", () => {
  it("keeps the day it had, read from the cancel event, so the panel can say 'Canceled, was ...'", async () => {
    const ctx = ctxFor(db, owner)
    const [before] = await db.select().from(s.visit).where(eq(s.visit.id, "p9-blowout"))
    const day = before!.scheduledOn
    expect(day).toBeTruthy()
    await callApi(ctx, visitsCancel, { id: "p9-blowout" })
    const after = (await getLiveAdminData(ctx)).visits.find((x) => x.id === "p9-blowout")!
    expect(after).toMatchObject({ status: "cancelled", cancelledWas: day })
    expect(after).not.toHaveProperty("scheduledOn")
  })
})
