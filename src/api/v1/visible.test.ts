// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"
import { and, eq, ne } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { callApi } from "../core/call"
import { apiDb, ctxFor, mentions, owner, readKey, tech, writeKey } from "../test-helpers"
import { customersGet, customersList, consentsList } from "./customers/handlers"
import { eventsList, eventsNote } from "./events/handlers"
import { invoicesGet, invoicesList } from "./invoices/handlers"
import { messagesList, messagesSend } from "./messages/handlers"
import { passesGet, passesList } from "./passes/handlers"
import { paymentsList, paymentsRecord } from "./payments/handlers"
import { photosList, photosListForJob } from "./photos/handlers"
import { jobsGet, jobsList } from "./portal/jobs"
import { scheduleDay, scheduleWeek } from "./schedule/handlers"
import { visitsGet, visitsList } from "./visits/handlers"
import { visitsMarkClosed } from "./visits/money"
import { getLiveAdminData } from "@/lib/admin/live"

// The one rule (src/api/v1/visible.ts): a tech sees only the visits assigned to them and what belongs to those visits; another person's
// visit, job, customer, invoice and photo answer not found, the same as a missing one. An owner, a manager and every key are unchanged.

let db: TestDb
let mine: typeof s.visit.$inferSelect
let theirs: typeof s.visit.$inferSelect
let invoiceId: string
let myPay: string
let theirPay: string
const admin = { ...owner, id: "u-admin", email: "office@example.com", role: "admin" as const }
const NOW = "2027-04-20T15:00:00Z"
const TODAY = "2027-04-20"
const as = (p: Parameters<typeof ctxFor>[1]) => ctxFor(db, p, NOW)

beforeAll(async () => {
  vi.stubEnv("APP_URL", "https://site.test")
  db = await apiDb()
  await db.insert(s.person).values({ id: "person_office_vis", organizationId: (await db.select().from(s.organization))[0]!.id, name: "Olive Office", initials: "OO", email: "office@example.com", role: "admin" })
  await db.insert(s.person).values({ id: "person_tech_vis", organizationId: (await db.select().from(s.organization))[0]!.id, name: "Tess Tech", initials: "TT", email: tech.email, role: "tech", truck: "Truck 9" })
  const [a] = await db.select().from(s.visit).limit(1)
  // another customer's visit, on another job, held by nobody the tech is
  const [b] = await db.select().from(s.visit).where(and(ne(s.visit.customerId, a!.customerId), ne(s.visit.jobId, a!.jobId))).limit(1)
  await db.update(s.visit).set({ personId: "person_tech_vis", status: "scheduled", scheduledOn: TODAY }).where(eq(s.visit.id, a!.id))
  await db.update(s.visit).set({ personId: null }).where(eq(s.visit.id, b!.id))
  // every other visit of the tech's customer is someone else's, so "theirs" is only the one visit
  await db.update(s.visit).set({ personId: null }).where(and(eq(s.visit.jobId, a!.jobId), ne(s.visit.id, a!.id)))
  await db.update(s.property).set({ gateCode: "4471", accessNote: "Side gate", contactPhone: "+13035550111" }).where(eq(s.property.id, a!.propertyId))
  await db.update(s.property).set({ gateCode: "9999", accessNote: "Back gate", contactPhone: "+13035550199" }).where(eq(s.property.id, b!.propertyId))
  mine = (await db.select().from(s.visit).where(eq(s.visit.id, a!.id)))[0]!
  theirs = (await db.select().from(s.visit).where(eq(s.visit.id, b!.id)))[0]!
  const [bill] = await db
    .insert(s.invoice)
    .values({ organizationId: mine.organizationId, jobId: theirs.jobId, customerId: theirs.customerId, number: "INV-2027-0901", lines: [], amount: 95, total: 95, sentOn: TODAY, dueOn: "2027-05-01" })
    .returning()
  invoiceId = bill!.id
  const pays = await db.insert(s.charge).values([
    { organizationId: mine.organizationId, jobId: mine.jobId, visitId: mine.id, customerId: mine.customerId, amount: 10, attempt: 9, status: "succeeded", method: "cash", paidOn: TODAY },
    { organizationId: mine.organizationId, jobId: theirs.jobId, visitId: theirs.id, customerId: theirs.customerId, amount: 20, attempt: 9, status: "succeeded", method: "cash", paidOn: TODAY },
  ]).returning()
  myPay = pays[0]!.id
  theirPay = pays[1]!.id
})
afterAll(() => db.close())

describe("a tech's own visit", () => {
  it("is listed and read, with the gate code, access note, on-site phone and street", async () => {
    const list = await callApi(as(tech), visitsList, { limit: 100 })
    expect(list.data.map((v) => v.id)).toEqual([mine.id])
    const v = await callApi(as(tech), visitsGet, { id: mine.id })
    expect(v.property).toMatchObject({ gateCode: "4471", accessNote: "Side gate", contactPhone: "+13035550111" })
    expect(v.address).toBeTruthy()
    const customer = await callApi(as(tech), customersGet, { id: mine.customerId })
    expect(customer.properties.map((p) => p.id)).toEqual([mine.propertyId])
    expect(customer.properties[0]).toMatchObject({ gateCode: "4471" })
    // a tech works their own customers as the office does (Hannah, Dec 1 2026), so the customer's email and phone come with them
    expect(customer).toHaveProperty("email")
    expect(customer.jobs.flatMap((j) => j.visits.map((x) => x.id))).toEqual([mine.id])
    const seen = customer.jobs.flatMap((j) => j.payments)
    expect(seen.map((p) => p.id)).toContain(myPay)
    expect(seen.every((p) => p.visitId === mine.id || p.visitId === null)).toBe(true)
  })

  it("is the only one on the schedule, in the customers list and in the payments", async () => {
    const week = await callApi(as(tech), scheduleWeek, { from: TODAY })
    expect([...week.visits, ...week.tray].every((v) => v.id === mine.id)).toBe(true)
    const day = await callApi(as(tech), scheduleDay, { day: TODAY })
    expect(day.stops.map((x) => x.visitId)).toEqual([mine.id])
    const customers = await callApi(as(tech), customersList, { limit: 100 })
    expect(customers.data.map((c) => c.id)).toEqual([mine.customerId])
    await expect(callApi(as(tech), paymentsList, { customerId: theirs.customerId })).rejects.toMatchObject({ code: "not_found" })
    const ownPays = (await callApi(as(tech), paymentsList, { jobId: mine.jobId })).data
    expect(ownPays.map((p) => p.id)).toContain(myPay)
    expect(ownPays.map((p) => p.id)).not.toContain(theirPay)
  })

  it("may be marked done", async () => {
    expect((await callApi(as(tech), visitsMarkClosed, { id: mine.id })).status).toBe("completed")
    await db.update(s.visit).set({ status: "scheduled", completedOn: null }).where(eq(s.visit.id, mine.id))
  })
})

describe("another person's records answer not found to a tech", () => {
  const notFound = { code: "not_found" }
  it("the visit, its job, its customer, its invoice and its photos", async () => {
    await expect(callApi(as(tech), visitsGet, { id: theirs.id })).rejects.toMatchObject(notFound)
    await expect(callApi(as(tech), visitsMarkClosed, { id: theirs.id })).rejects.toMatchObject(notFound)
    await expect(callApi(as(tech), jobsGet, { id: theirs.jobId })).rejects.toMatchObject(notFound)
    await expect(callApi(as(tech), jobsList, { customerId: theirs.customerId })).rejects.toMatchObject(notFound)
    await expect(callApi(as(tech), customersGet, { id: theirs.customerId })).rejects.toMatchObject(notFound)
    await expect(callApi(as(tech), consentsList, { id: theirs.customerId })).rejects.toMatchObject(notFound)
    await expect(callApi(as(tech), invoicesGet, { id: invoiceId })).rejects.toMatchObject(notFound)
    await expect(callApi(as(tech), invoicesList, { customerId: theirs.customerId })).rejects.toMatchObject(notFound)
    await expect(callApi(as(tech), photosList, { id: theirs.id })).rejects.toMatchObject(notFound)
    await expect(callApi(as(tech), photosListForJob, { id: theirs.jobId })).rejects.toMatchObject(notFound)
    await expect(callApi(as(tech), eventsNote, { about: "visit", aboutId: theirs.id, text: "hi" })).rejects.toMatchObject(notFound)
    await expect(callApi(as(tech), eventsList, { customerId: theirs.customerId, limit: 100 })).rejects.toMatchObject(notFound)
    await expect(callApi(as(tech), messagesList, { customerId: theirs.customerId, limit: 100 })).rejects.toMatchObject(notFound)
    await expect(callApi(as(tech), paymentsRecord, { jobId: theirs.jobId, visitId: theirs.id, amount: 5, method: "cash" })).rejects.toMatchObject(notFound)
  })

  it("a pass that is not theirs is not listed or read", async () => {
    const passes = await callApi(as(tech), passesList, { limit: 100 })
    const [theirJob] = await db.select().from(s.job).where(eq(s.job.id, theirs.jobId))
    expect(passes.data.every((p) => p.id === mine.jobId)).toBe(true)
    if (theirJob!.season !== null) await expect(callApi(as(tech), passesGet, { id: theirs.jobId })).rejects.toMatchObject(notFound)
  })

  it("a tech texts their own customer about their own visit, and nobody else's", async () => {
    await expect(callApi(as(tech), messagesSend, { customerId: theirs.customerId, kind: "on-the-way", visitId: theirs.id })).rejects.toMatchObject(notFound)
    await expect(callApi(as(tech), messagesSend, { customerId: theirs.customerId, kind: "note", text: "Hello" })).rejects.toMatchObject(notFound)
    await expect(callApi(as(tech), messagesSend, { customerId: mine.customerId, kind: "on-the-way", visitId: theirs.id })).rejects.toMatchObject(notFound)
    // a free text to their own customer passes the gate (Hannah, Dec 1 2026); it may still be refused for the customer's own reasons (no mobile)
    const note = await callApi(as(tech), messagesSend, { customerId: mine.customerId, kind: "note", text: "Hello" }).catch((e: { code: string }) => e)
    expect(["forbidden", "not_found"]).not.toContain((note as { code?: string }).code)
    // their own visit passes the gate (it may still be refused for the customer's own reasons, never as forbidden or not found)
    const own = await callApi(as(tech), messagesSend, { customerId: mine.customerId, kind: "on-the-way", visitId: mine.id }).catch((e: { code: string }) => e)
    expect(["forbidden", "not_found"]).not.toContain((own as { code?: string }).code)
  })

  it("the admin's live data carries only their own visit, its job and its property", async () => {
    const data = await getLiveAdminData(as(tech))
    expect(data.visits.map((v) => v.id)).toEqual([mine.id])
    expect(data.clients.map((c) => c.id)).toEqual([mine.customerId])
    expect(mentions(JSON.stringify(data), "9999")).toBe(false)
    expect(JSON.stringify(data)).toContain("4471")
  })
})

describe("everyone else is unchanged", () => {
  it("an owner and an office admin see every visit, the other customer and its gate code", async () => {
    for (const who of [owner, admin]) {
      const v = await callApi(as(who), visitsGet, { id: theirs.id })
      expect(v.property).toMatchObject({ gateCode: "9999" })
      expect((await callApi(as(who), customersGet, { id: theirs.customerId })).id).toBe(theirs.customerId)
      expect((await callApi(as(who), invoicesGet, { id: invoiceId })).id).toBe(invoiceId)
      expect((await callApi(as(who), visitsList, { limit: 100 })).data.length).toBeGreaterThan(1)
    }
    expect((await callApi(as(writeKey), visitsGet, { id: theirs.id })).property).toMatchObject({ gateCode: "9999" })
  })

  it("a read-only key reads every visit and customer, still without the gate code, and still cannot send On my way", async () => {
    expect((await callApi(as(readKey), visitsList, { limit: 100 })).data.length).toBeGreaterThan(1)
    const v = await callApi(as(readKey), visitsGet, { id: mine.id })
    expect(v.property).not.toHaveProperty("gateCode")
    expect(v).not.toHaveProperty("address")
    expect((await callApi(as(readKey), customersGet, { id: theirs.customerId })).id).toBe(theirs.customerId)
    await expect(callApi(as(readKey), messagesSend, { customerId: mine.customerId, kind: "on-the-way", visitId: mine.id })).rejects.toMatchObject({ code: "forbidden" })
  })
})
