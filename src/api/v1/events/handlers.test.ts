// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { recordEvent } from "@/lib/events/record"
import { callApi } from "../../core/call"
import { adminKey, apiDb, ctxFor, customerPerson, eventsOf, ORG, owner, readKey, tech, writeKey } from "../../test-helpers"
import { customersGet } from "../customers/handlers"
import { passesGet } from "../passes/handlers"
import { visitsGet } from "../visits/handlers"
import { eventsList, eventsNote } from "./handlers"

let db: TestDb
let customerId: string
let propertyId: string
let jobId: string
const visitId = "p1-turn-on"
const OTHER = "org-events"
const otherAdmin = { ...adminKey, organizationId: OTHER }
const at = (n: number) => new Date(Date.UTC(2027, 3, 10, 12, n))

beforeAll(async () => {
  db = await apiDb()
  const [v] = await db.select().from(s.visit).where(eq(s.visit.id, visitId))
  customerId = v!.customerId
  jobId = v!.jobId
  propertyId = v!.propertyId
  // a tech reads only the story of the visits assigned to them (src/api/v1/visible.ts): this visit is the tech's
  await db.insert(s.person).values({ id: "person_tech_events", organizationId: ORG, name: "Tess Tech", initials: "TT", email: tech.email, role: "tech", truck: "Truck 9" })
  await db.update(s.visit).set({ personId: "person_tech_events" }).where(eq(s.visit.id, visitId))
  await db.insert(s.organization).values({ id: OTHER, name: "Other", termsVersion: "1", settings: { windows: [], bufferPercentEarly: 0, bufferPercentLate: 0, fallTownOrder: [], springTownOrder: [], messages: [] } })
  const base = { organizationId: ORG, customerId, who: owner.email }
  // oldest first: the sale, a note, the visit done and paid, the payment, a card, the invoice, a consent, and one from the system
  await recordEvent(db, { ...base, about: "job", aboutId: jobId, jobId, kind: "job.sold", detail: { source: "website", name: "Season Pass", passNumber: "TH-2027-0001", amount: 395 }, who: "customer", at: at(0) })
  await recordEvent(db, { ...base, about: "customer", aboutId: customerId, kind: "note", detail: { text: "Prefers mornings" }, at: at(1) })
  await recordEvent(db, { ...base, about: "visit", aboutId: visitId, jobId, visitId, kind: "visit.done", detail: { name: "Spring turn-on", completedOn: "2027-04-10", paidBy: "venmo", price: { from: 1, to: 2 } }, at: at(2) })
  await recordEvent(db, { ...base, about: "payment", aboutId: "pay-1", jobId, visitId, kind: "payment.succeeded", detail: { amount: 145, method: "venmo", name: "Spring turn-on", reference: "vm-9" }, at: at(3) })
  await recordEvent(db, { ...base, about: "customer", aboutId: customerId, kind: "card.saved", detail: { brand: "visa", last4: "4242" }, at: at(4) })
  await recordEvent(db, { ...base, about: "invoice", aboutId: "inv-1", jobId, kind: "invoice.sent", detail: { number: "INV-2027-0001", total: 145, dueOn: "2027-05-01" }, at: at(5) })
  await recordEvent(db, { ...base, about: "job", aboutId: jobId, jobId, kind: "consent", detail: { marketingOptIn: true, marketingChannels: ["sms"], source: "checkout" }, at: at(6) })
  await recordEvent(db, { ...base, about: "visit", aboutId: visitId, jobId, visitId, kind: "visit.moved", detail: { name: "Spring turn-on", day: "2027-04-22", from: "2027-04-20", personId: "x", accessNote: "dog" }, who: "system", at: at(7) })
  // another organization's rows, about the very same ids
  await recordEvent(db, { organizationId: OTHER, about: "customer", aboutId: customerId, customerId, jobId, visitId, kind: "note", detail: { text: "secret of another organization" }, who: "x@other.test", at: at(8) })
})
afterAll(() => db.close())

const list = (input: Record<string, unknown>, principal: Parameters<typeof ctxFor>[1] = readKey) => callApi(ctxFor(db, principal), eventsList, input)
// each note is a minute after the last, so "the newest note" is never a tie
let tick = 0
const note = (input: Record<string, unknown>, principal: Parameters<typeof ctxFor>[1] = adminKey) => callApi(ctxFor(db, principal, new Date(Date.UTC(2027, 3, 20, 15, tick++)).toISOString()), eventsNote, input)

describe("events.list", () => {
  it("lists a customer's story newest first with the name of who did it, and never another organization's rows", async () => {
    const out = await list({ customerId }, writeKey)
    expect(out.data.map((e) => e.kind)).toEqual(["visit.moved", "consent", "invoice.sent", "card.saved", "payment.succeeded", "visit.done", "note", "job.sold"])
    expect(out.next_cursor).toBeNull()
    expect(out.data[0]).toMatchObject({ about: "visit", aboutId: visitId, customerId, jobId, visitId, who: "system", whoName: null, at: at(7).toISOString() })
    expect(out.data[1]).toMatchObject({ who: owner.email, whoName: "Owner" })
    expect(JSON.stringify(out)).not.toContain("another organization")
  })
  it("lists by job, by visit and by the record it is about", async () => {
    expect((await list({ jobId }, writeKey)).data.map((e) => e.kind)).toEqual(["visit.moved", "consent", "invoice.sent", "payment.succeeded", "visit.done", "job.sold"])
    expect((await list({ visitId }, writeKey)).data.map((e) => e.kind)).toEqual(["visit.moved", "payment.succeeded", "visit.done"])
    expect((await list({ about: "invoice", aboutId: "inv-1" }, writeKey)).data.map((e) => e.kind)).toEqual(["invoice.sent"])
    expect((await list({ about: "customer", aboutId: customerId }, writeKey)).data.map((e) => e.kind)).toEqual(["card.saved", "note"])
  })
  it("needs a customer, a job, a visit, or about with aboutId", async () => {
    await expect(list({})).rejects.toMatchObject({ code: "invalid" })
    await expect(list({ about: "visit" })).rejects.toMatchObject({ code: "invalid" })
    await expect(list({ aboutId: visitId })).rejects.toMatchObject({ code: "invalid" })
    await expect(list({ about: "nothing", aboutId: "x" })).rejects.toMatchObject({ code: "invalid" })
  })
  it("pages with a cursor and rejects a bad limit", async () => {
    const seen: string[] = []
    let cursor: string | undefined
    for (let guard = 0; guard < 10; guard++) {
      const out = await list({ customerId, limit: 3, ...(cursor ? { cursor } : {}) }, writeKey)
      expect(out.data.length).toBeLessThanOrEqual(3)
      seen.push(...out.data.map((e) => e.kind))
      cursor = out.next_cursor ?? undefined
      if (!cursor) break
    }
    expect(seen).toEqual(["visit.moved", "consent", "invoice.sent", "card.saved", "payment.succeeded", "visit.done", "note", "job.sold"])
    await expect(list({ customerId, limit: 500 })).rejects.toMatchObject({ code: "invalid" })
  })
  it("shows an organization only its own rows", async () => {
    const out = await callApi(ctxFor(db, otherAdmin), eventsList, { customerId })
    expect(out.data.map((e) => e.detail)).toEqual([{ text: "secret of another organization" }])
    expect((await callApi(ctxFor(db, otherAdmin), eventsList, { visitId })).data).toHaveLength(1)
  })
  it("gives a tech the whole story of a record they see, money included (they take and refund it), as the office reads it", async () => {
    const out = await list({ customerId }, tech)
    expect(out.data.map((e) => e.kind)).toEqual(["visit.moved", "consent", "invoice.sent", "card.saved", "payment.succeeded", "visit.done", "note", "job.sold"])
  })
  it("gives a read key only notes, the sale, the pass and the visit, with money, gate and contact fields stripped", async () => {
    for (const principal of [readKey]) {
      const out = await list({ customerId }, principal)
      expect(out.data.map((e) => e.kind)).toEqual(["visit.moved", "visit.done", "note", "job.sold"])
      // What a read key was shown, without the random ids: a uuid is hex and holds "395" or "4242" by chance now and then
      const text = JSON.stringify(out.data.map(({ kind, detail, who, whoName }) => ({ kind, detail, who, whoName })))
      for (const hidden of ["395", "vm-9", "4242", "INV-2027", "dog", "payment.succeeded", "card.saved", "consent"]) expect(text, hidden).not.toContain(hidden)
      expect(out.data.find((e) => e.kind === "visit.done")!.detail).toEqual({ name: "Spring turn-on", completedOn: "2027-04-10", paidBy: "venmo" })
      expect(out.data.find((e) => e.kind === "job.sold")!.detail).toEqual({ source: "website", name: "Season Pass", passNumber: "TH-2027-0001" })
    }
  })
  it("never gives a tech a colleague's email as who: the name, with whoName kept", async () => {
    const out = await list({ customerId }, tech)
    expect(JSON.stringify(out)).not.toContain(owner.email)
    expect(out.data.find((e) => e.kind === "note")).toMatchObject({ who: "Owner", whoName: "Owner" })
    expect((await list({ customerId }, writeKey)).data.find((e) => e.kind === "note")).toMatchObject({ who: owner.email })
  })
  it("fills a read key's page with kinds it may read, not with ones that are then dropped", async () => {
    const first = await list({ customerId, limit: 2 }, readKey)
    expect(first.data.map((e) => e.kind)).toEqual(["visit.moved", "visit.done"])
    expect(first.next_cursor).not.toBeNull()
    expect((await list({ customerId, limit: 2, cursor: first.next_cursor! }, readKey)).data.map((e) => e.kind)).toEqual(["note", "job.sold"])
  })
  it("is not a customer's call", async () => {
    await expect(callApi(ctxFor(db, customerPerson(customerId)), eventsList, { customerId })).rejects.toMatchObject({ code: "forbidden" })
  })
})

describe("events.note", () => {
  const storedNote = async (about: string, aboutId: string) => (await eventsOf(db, { kind: "note", about, aboutId })).at(-1)!

  it("adds a note about a customer: the event only, and no alias column", async () => {
    const out = await note({ about: "customer", aboutId: customerId, text: "  Call before coming  " })
    expect(out).toMatchObject({ about: "customer", aboutId: customerId, customerId, jobId: null, visitId: null, kind: "note", detail: { text: "Call before coming" }, who: "api", whoName: null, at: "2027-04-20T15:00:00.000Z" })
    expect(await storedNote("customer", customerId)).toMatchObject({ id: out.id, customerId, who: "api", detail: { text: "Call before coming" } })
  })
  it("adds a note about a visit: the event with its job and customer, and the visit's notes read the newest one", async () => {
    const out = await note({ about: "visit", aboutId: visitId, text: "Gate sticks" }, owner)
    expect(out).toMatchObject({ about: "visit", aboutId: visitId, customerId, jobId, visitId, who: owner.email, whoName: "Owner", detail: { text: "Gate sticks" } })
    expect(await storedNote("visit", visitId)).toMatchObject({ id: out.id, jobId, visitId })
    expect((await callApi(ctxFor(db, writeKey), visitsGet, { id: visitId })).notes).toBe("Gate sticks")
  })
  it("adds a note about a job: the event with its customer, and the job's notes read the newest one", async () => {
    const out = await note({ about: "job", aboutId: jobId, text: "Paid at the door" })
    expect(out).toMatchObject({ about: "job", aboutId: jobId, customerId, jobId, visitId: null })
    const read = async () => (await callApi(ctxFor(db, writeKey), customersGet, { id: customerId })).jobs.find((j) => j.id === jobId)!.notes
    expect(await read()).toBe("Paid at the door")
    await note({ about: "job", aboutId: jobId, text: "Left the gate open" })
    expect(await read()).toBe("Left the gate open")
  })
  it("adds a note about a property without touching the property's standing notes", async () => {
    await db.update(s.property).set({ notes: "Sprinkler heads along the fence" }).where(eq(s.property.id, propertyId))
    const out = await note({ about: "property", aboutId: propertyId, text: "New fence going in" })
    expect(out).toMatchObject({ about: "property", aboutId: propertyId, customerId, jobId: null, visitId: null, detail: { text: "New fence going in" } })
    const [property] = await db.select().from(s.property).where(eq(s.property.id, propertyId))
    expect(property!.notes).toBe("Sprinkler heads along the fence")
  })
  it("a tech's story of their customer leaves out the quotes somebody else made, and keeps their own", async () => {
    const [yard] = await db.select().from(s.property).where(eq(s.property.customerId, customerId))
    const quote = { organizationId: ORG, customerId, propertyId: yard!.id, serviceName: "Christmas lights", lines: [], createdOn: "2027-04-01" }
    await db.insert(s.quote).values([{ ...quote, id: "q-office", number: "Q-2027-0951", createdBy: owner.email }, { ...quote, id: "q-tech", number: "Q-2027-0952", createdBy: tech.email }])
    for (const id of ["q-office", "q-tech"]) await recordEvent(db, { organizationId: ORG, customerId, about: "quote", aboutId: id, kind: "quote.sent", detail: { number: id, total: 700 }, who: "customer", at: new Date("2027-04-02T12:00:00Z") })
    expect((await list({ customerId }, tech)).data.filter((e) => e.about === "quote").map((e) => e.aboutId)).toEqual(["q-tech"])
    expect((await list({ customerId }, owner)).data.filter((e) => e.about === "quote")).toHaveLength(2)
    await db.delete(s.event).where(eq(s.event.about, "quote"))
    await db.delete(s.quote).where(eq(s.quote.customerId, customerId))
  })
  it("adds a note about a quote (in its story, with its customer) and about a request (with no customer until it has one); a tech adds to their own quote only and to no request", async () => {
    await db.insert(s.quote).values({ id: "q-note", organizationId: ORG, customerId, propertyId, number: "Q-2027-0901", createdBy: owner.email, serviceName: "Christmas lights", createdOn: "2027-04-10" })
    await db.insert(s.request).values({ id: "rq-note", organizationId: ORG, firstName: "Rosa", source: "contact-form" })
    const q = await note({ about: "quote", aboutId: "q-note", text: "Wants white lights" }, owner)
    expect(q).toMatchObject({ about: "quote", aboutId: "q-note", customerId, jobId: null, visitId: null, kind: "note", detail: { text: "Wants white lights" } })
    expect((await list({ about: "quote", aboutId: "q-note" }, writeKey)).data.map((e) => e.detail.text)).toContain("Wants white lights")
    const r = await note({ about: "request", aboutId: "rq-note", text: "Called back, no answer" }, owner)
    expect(r).toMatchObject({ about: "request", aboutId: "rq-note", customerId: null, jobId: null, kind: "note" })
    expect((await list({ about: "request", aboutId: "rq-note" }, writeKey)).data.map((e) => e.detail.text)).toContain("Called back, no answer")
    await expect(note({ about: "request", aboutId: "rq-note", text: "x" }, tech)).rejects.toMatchObject({ code: "not_found" })
    await expect(note({ about: "quote", aboutId: "q-note", text: "x" }, tech)).rejects.toMatchObject({ code: "not_found" })
    await db.update(s.quote).set({ createdBy: tech.email }).where(eq(s.quote.id, "q-note"))
    expect(await note({ about: "quote", aboutId: "q-note", text: "Measured the roofline" }, tech)).toMatchObject({ kind: "note", about: "quote" })
    await expect(note({ about: "quote", aboutId: "q-missing", text: "x" })).rejects.toMatchObject({ code: "not_found" })
    await expect(callApi(ctxFor(db, otherAdmin), eventsNote, { about: "request", aboutId: "rq-note", text: "x" })).rejects.toMatchObject({ code: "not_found" })
  })
  it("shows the note at the top of the story, in full", async () => {
    const text = "Line one\nLine two"
    await callApi(ctxFor(db, adminKey, "2027-04-21T09:00:00Z"), eventsNote, { about: "customer", aboutId: customerId, text })
    expect((await list({ customerId }, writeKey)).data[0]).toMatchObject({ kind: "note", detail: { text } })
  })

  it("lets a tech add a note, and a tech reads it back", async () => {
    const out = await note({ about: "visit", aboutId: visitId, text: "Left a door hanger" }, tech)
    // a tech reads a person's name, never an email: here their own name, since the tech is a person of the organization
    expect(out).toMatchObject({ kind: "note", who: "Tess Tech", detail: { text: "Left a door hanger" } })
    // the stored row keeps the real email; only what a tech reads is blanked
    expect(await eventsOf(db, { kind: "note", about: "visit", aboutId: visitId })).toEqual(expect.arrayContaining([expect.objectContaining({ id: out.id, who: tech.email })]))
    expect((await list({ visitId }, tech)).data.map((e) => e.detail.text).filter(Boolean)).toContain("Left a door hanger")
  })
  it("refuses a read-only key, a customer and a call with no text, too much text or no record", async () => {
    await expect(note({ about: "visit", aboutId: visitId, text: "x" }, readKey)).rejects.toMatchObject({ code: "forbidden", message: "A read key cannot add notes" })
    await expect(note({ about: "visit", aboutId: visitId, text: "x" }, customerPerson(customerId))).rejects.toMatchObject({ code: "forbidden" })
    await expect(note({ about: "visit", aboutId: visitId, text: "   " })).rejects.toMatchObject({ code: "invalid" })
    await expect(note({ about: "visit", aboutId: visitId, text: "" })).rejects.toMatchObject({ code: "invalid" })
    await expect(note({ about: "visit", aboutId: visitId, text: "a".repeat(2001) })).rejects.toMatchObject({ code: "invalid" })
    await expect(note({ about: "payment", aboutId: "pay-1", text: "x" })).rejects.toMatchObject({ code: "invalid" })
    expect((await note({ about: "customer", aboutId: customerId, text: "a".repeat(2000) })).detail.text).toHaveLength(2000)
  })
  it("refuses a record of another organization and writes nothing", async () => {
    const before = (await db.select().from(s.event)).length
    for (const about of ["customer", "property", "job", "visit"] as const) {
      const id = { customer: customerId, property: propertyId, job: jobId, visit: visitId }[about]
      await expect(callApi(ctxFor(db, otherAdmin), eventsNote, { about, aboutId: id, text: "hello" })).rejects.toMatchObject({ code: "not_found" })
    }
    expect((await db.select().from(s.event)).length).toBe(before)
  })
})

describe("events on the other handlers", () => {
  it("visits.get carries the visit's events, newest first; a tech reads their own visit's whole story but never a colleague's email, a read key reads it stripped", async () => {
    const full = await callApi(ctxFor(db, writeKey), visitsGet, { id: visitId })
    expect(full.events!.map((e) => e.kind)).toEqual(expect.arrayContaining(["visit.moved", "payment.succeeded", "visit.done", "note"]))
    expect(full.events![0]!.at >= full.events![1]!.at).toBe(true)
    const asTech = await callApi(ctxFor(db, tech), visitsGet, { id: visitId })
    expect(asTech.events!.map((e) => e.kind)).toContain("payment.succeeded")
    expect(JSON.stringify(asTech.events)).not.toContain(owner.email)
    const asKey = await callApi(ctxFor(db, readKey), visitsGet, { id: visitId })
    expect(asKey.events!.map((e) => e.kind)).not.toContain("payment.succeeded")
    expect(JSON.stringify(asKey.events)).not.toContain("vm-9")
    expect(JSON.stringify(asKey.events)).not.toContain(owner.email)
  })
  it("a signed-in customer reading their own pass gets no events at all", async () => {
    const pass = await callApi(ctxFor(db, customerPerson("c100")), passesGet, { id: "p1" })
    expect(pass.visits.length).toBeGreaterThan(0)
    for (const v of pass.visits) expect(v).not.toHaveProperty("events")
  })
  it("a tech's note reaches no customer: the visit's notes alias and the yard's notes read null on the customer's own pass", async () => {
    await db.update(s.property).set({ notes: "Staff only: dog in the yard" }).where(eq(s.property.id, propertyId))
    // the very next call after the note, so a later write cannot overwrite the alias before the assertion
    await note({ about: "visit", aboutId: visitId, text: "Gate sticks, tech only" }, tech)
    const mine = await callApi(ctxFor(db, customerPerson(customerId)), passesGet, { id: "p1" })
    const turnOn = mine.visits.find((v) => v.id === visitId)!
    expect(turnOn.notes).toBeNull()
    for (const v of mine.visits) {
      expect(v.notes).toBeNull()
      expect(v.property.notes).toBeNull()
    }
    expect(JSON.stringify(mine)).not.toContain("Gate sticks")
    expect(JSON.stringify(mine)).not.toContain("dog in the yard")
    const staff = await callApi(ctxFor(db, writeKey), passesGet, { id: "p1" })
    expect(staff.visits.find((v) => v.id === visitId)!.notes).toBe("Gate sticks, tech only")
    expect(staff.visits.find((v) => v.id === visitId)!.property.notes).toBe("Staff only: dog in the yard")
  })
})
