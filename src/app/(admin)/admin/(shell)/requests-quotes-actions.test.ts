// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { callApi } from "@/api/core/call"
import { apiDb, ctxFor, ORG, owner, tech } from "@/api/test-helpers"
import { jobsCreate } from "@/api/v1/jobs/handlers"

// The Request and Quote pages' server actions run the real `requests.*` and `quotes.*` handlers against a seeded database; only the session and the guard are replaced. A press answers the API's own
// words when it is refused, and refreshes the admin when it goes through.
const state = vi.hoisted(() => ({ db: null as unknown, principal: null as unknown, revalidated: 0 }))
vi.mock("next/cache", () => ({ revalidatePath: () => void (state.revalidated += 1) }))
vi.mock("next/navigation", () => ({ redirect: (to: string) => { throw new Error(`redirect:${to}`) } }))
vi.mock("@/lib/auth/guard", () => ({ requireAdmin: async () => state.principal }))
vi.mock("@/lib/admin/api-ctx", async () => {
  const { ctxFor } = await import("@/api/test-helpers")
  return { ctxFromSession: async () => ctxFor(state.db as never, state.principal as never, "2027-05-07T20:00:00Z") }
})
vi.mock("@/lib/queue/drain-after", () => ({ drainAfter: () => undefined }))

import { openJobQuote } from "./job-actions"
import { SERVICE_CHOICES, serviceKeyOf } from "@/app/(admin)/admin/_screens/design/requests/request-catalogue"
import { archiveQuote, archiveRequest, changeQuoteService, createJobFromRequest, createQuote, markQuoteApproved, markRequestSeen, remindQuote, reviseQuote, saveQuoteLines, sendQuote, startQuote } from "./requests-quotes-actions"

let db: TestDb
const line = (name: string, unitPrice: number) => ({ name, description: null, quantity: 1, unitPrice, taxable: false })
const request = (id: string) =>
  db.insert(s.request).values({ id, organizationId: ORG, firstName: "Rosa", lastName: "Delgado", phone: "(303) 555-0111", email: `${id}@example.com`, street: "212 Spruce Ct", town: "Louisville", zip: "80027", serviceName: "Christmas lights", words: "The roofline.", source: "contact-form" })

beforeAll(async () => {
  vi.stubEnv("APP_URL", "https://site.test")
  db = await apiDb()
  state.db = db
})
afterAll(() => db.close())
beforeEach(() => {
  state.principal = owner
  state.revalidated = 0
})

describe("a request to a quote, through the page's actions", () => {
  it("opens once, starts a quote that adds the person to Customers, and prices and sends it", async () => {
    await request("rq-1")
    expect(await markRequestSeen("rq-1")).toMatchObject({ ok: true })
    const customers = (await db.select().from(s.customer)).length
    const started = await startQuote("rq-1")
    expect(started).toMatchObject({ ok: true, data: { number: expect.stringMatching(/^Q-\d{4}-\d{4}$/), customerId: expect.any(String), id: expect.any(String) } })
    if (!started.ok) throw new Error("unreachable")
    expect((await db.select().from(s.customer)).length).toBe(customers + 1)
    // a second press answers the same quote
    expect(await startQuote("rq-1")).toMatchObject({ ok: true, data: { id: started.data.id } })
    expect(await saveQuoteLines(started.data.id, [line("Roofline", 900), line("Trees", 300)])).toMatchObject({ ok: true })
    const [priced] = await db.select().from(s.quote).where(eq(s.quote.id, started.data.id))
    expect(priced).toMatchObject({ total: 1200, sentOn: null })
    // "Send without telling" sends nothing to the customer
    expect(await sendQuote(started.data.id, false)).toMatchObject({ ok: true })
    const [sent] = await db.select().from(s.quote).where(eq(s.quote.id, started.data.id))
    expect(sent).toMatchObject({ sentOn: expect.any(String), sentVia: "none" })
    expect(state.revalidated).toBeGreaterThan(0)
  })

  it("marks a sent quote approved after a call, which makes the job and links it", async () => {
    await request("rq-2")
    const started = await startQuote("rq-2")
    if (!started.ok) throw new Error("unreachable")
    await saveQuoteLines(started.data.id, [line("Roofline", 700)])
    await sendQuote(started.data.id, false)
    const approved = await markQuoteApproved(started.data.id, false)
    expect(approved).toMatchObject({ ok: true, data: { jobId: expect.any(String) } })
    if (!approved.ok) throw new Error("unreachable")
    const [row] = await db.select().from(s.quote).where(eq(s.quote.id, started.data.id))
    expect(row).toMatchObject({ outcome: "approved", jobId: approved.data.jobId })
  })

  it("refuses what the API refuses, in its own words: sending twice, lines of a sent quote, archiving an approved one", async () => {
    await request("rq-3")
    const started = await startQuote("rq-3")
    if (!started.ok) throw new Error("unreachable")
    await saveQuoteLines(started.data.id, [line("Roofline", 400)])
    await sendQuote(started.data.id, false)
    expect(await sendQuote(started.data.id, false)).toMatchObject({ ok: false, message: expect.stringContaining("already sent") })
    expect(await saveQuoteLines(started.data.id, [line("Roofline", 500)])).toMatchObject({ ok: false })
    await markQuoteApproved(started.data.id, false)
    expect(await archiveQuote(started.data.id, "no-answer")).toMatchObject({ ok: false, message: expect.stringContaining("approved") })
  })

  it("revises a sent quote into a new Draft with its own number, and reminds once a day", async () => {
    await request("rq-4")
    const started = await startQuote("rq-4")
    if (!started.ok) throw new Error("unreachable")
    await saveQuoteLines(started.data.id, [line("Roofline", 400)])
    await sendQuote(started.data.id, false)
    expect(await remindQuote(started.data.id)).toMatchObject({ ok: true })
    const revised = await reviseQuote(started.data.id)
    expect(revised).toMatchObject({ ok: true, data: { number: expect.stringMatching(/^Q-/) } })
    if (!revised.ok) throw new Error("unreachable")
    expect(revised.data.id).not.toBe(started.data.id)
    const [old] = await db.select().from(s.quote).where(eq(s.quote.id, started.data.id))
    expect(old!.replacedByQuoteId).toBe(revised.data.id)
  })

  it("changes the service of a Draft: the line takes the price Settings holds, for the property's zones, and its key", async () => {
    await request("rq-5")
    const started = await startQuote("rq-5")
    if (!started.ok) throw new Error("unreachable")
    const id = started.data.id
    const read = async () => (await db.select().from(s.quote).where(eq(s.quote.id, id)))[0]!
    // every service the picker offers: named as the picker names it, priced as its Settings row is (nothing for one with no set price)
    for (const c of SERVICE_CHOICES) {
      const key = serviceKeyOf({ key: c.key, other: "" })!
      const [service] = await db.select().from(s.service).where(eq(s.service.key, key))
      if (!service!.active) continue
      expect(await changeQuoteService(id, { name: c.name, key }, [line(c.name, 0)], 0)).toMatchObject({ ok: true })
      expect(await read()).toMatchObject({ serviceName: c.name, lines: [{ name: c.name, unitPrice: service!.price ?? 0, serviceKey: key }] })
    }
    // a price changed in Settings, and a yard with more zones than the price covers
    await db.update(s.service).set({ price: 150 }).where(eq(s.service.key, "turn-on-8"))
    await db.update(s.property).set({ zones: 10 }).where(eq(s.property.id, (await read()).propertyId))
    await changeQuoteService(id, { name: "Spring turn-on", key: "turn-on-8" }, [line("Spring turn-on", 0), line("Head", 20)], 0)
    expect((await read()).lines.map((l) => l.unitPrice)).toEqual([170, 20])
    // named by hand: no price and no key. Turned off: refused, nothing changes
    await changeQuoteService(id, { name: "Fence" }, [line("Fence", 0)], 0)
    expect(await read()).toMatchObject({ serviceName: "Fence", lines: [{ unitPrice: 0 }] })
    await db.update(s.service).set({ active: false }).where(eq(s.service.key, "turn-on-8"))
    expect(await changeQuoteService(id, { name: "Spring turn-on", key: "turn-on-8" }, [line("Spring turn-on", 0)], 0)).toMatchObject({ ok: false, message: "That service is not offered" })
    expect(await read()).toMatchObject({ serviceName: "Fence" })
    await db.update(s.service).set({ active: true, price: 145 }).where(eq(s.service.key, "turn-on-8"))
  })

  it("archives a request with a reason, and a quote archives its request with it", async () => {
    await request("rq-6")
    expect(await archiveRequest("rq-6", "not-a-fit")).toMatchObject({ ok: true })
    const [archived] = await db.select().from(s.request).where(eq(s.request.id, "rq-6"))
    expect(archived).toMatchObject({ archiveReason: "not-a-fit" })
    await request("rq-7")
    const started = await startQuote("rq-7")
    if (!started.ok) throw new Error("unreachable")
    expect(await archiveRequest("rq-7", "spam")).toMatchObject({ ok: false, message: expect.stringContaining("became a quote") })
    expect(await archiveQuote(started.data.id, "duplicate")).toMatchObject({ ok: true })
    const [request7] = await db.select().from(s.request).where(eq(s.request.id, "rq-7"))
    expect(request7).toMatchObject({ archiveReason: "duplicate" })
  })

  it("a tech may not touch requests, and cannot send or approve a quote they did not make", async () => {
    await request("rq-8")
    state.principal = tech
    expect(await markRequestSeen("rq-8")).toMatchObject({ ok: false })
    expect(await startQuote("rq-8")).toMatchObject({ ok: false })
    expect(await archiveRequest("rq-8", "spam")).toMatchObject({ ok: false })
    state.principal = owner
    const started = await startQuote("rq-8")
    if (!started.ok) throw new Error("unreachable")
    state.principal = tech
    expect(await sendQuote(started.data.id, false)).toMatchObject({ ok: false })
    expect(await markQuoteApproved(started.data.id, false)).toMatchObject({ ok: false })
  })

  it("a job that needs a quote gets its one Draft quote the first time, and the same quote after", async () => {
    const job = await callApi(ctxFor(db, owner, "2027-05-07T20:00:00Z"), jobsCreate, {
      customer: { firstName: "Dana", lastName: "Quill", email: "dana.quill.q@example.com", phone: "970-555-0143" },
      property: { address: "12 Cottonwood Way", town: "Erie" },
      serviceKey: "install", needsQuote: true,
    })
    const first = await openJobQuote(job.id)
    expect(first).toMatchObject({ ok: true, data: { id: expect.any(String) } })
    expect(await openJobQuote(job.id)).toEqual(first)
    state.principal = tech
    expect(await openJobQuote(job.id)).toMatchObject({ ok: false })
  })
})

describe("Create job from a request, through the page's action", () => {
  it("makes one job with no day for a priced service however often it is pressed, and says why for a service with no set price", async () => {
    await request("rq-job").then(() => db.update(s.request).set({ serviceKey: "repair", serviceName: "Sprinkler repair visit", phone: "(303) 555-0190" }).where(eq(s.request.id, "rq-job")))
    const messages = (await db.select().from(s.messageLog)).length
    const made = await createJobFromRequest("rq-job")
    expect(made).toMatchObject({ ok: true, data: { jobId: expect.any(String), customerId: expect.any(String) } })
    if (!made.ok) throw new Error("unreachable")
    expect(await createJobFromRequest("rq-job")).toMatchObject({ ok: true, data: { jobId: made.data.jobId } })
    const visits = await db.select().from(s.visit).where(eq(s.visit.jobId, made.data.jobId))
    expect(visits).toHaveLength(1)
    expect(visits[0]).toMatchObject({ status: "unscheduled", scheduledOn: null })
    expect((await db.select().from(s.messageLog)).length).toBe(messages)
    await request("rq-lights")
    expect(await createJobFromRequest("rq-lights")).toEqual({ ok: false, message: "Needs a price. Use Send a quote." })
    // the service chosen in the dialog: an unpriced one says the same, a priced one makes the job of a request that named no catalogue service
    expect(await createJobFromRequest("rq-lights", "lights")).toEqual({ ok: false, message: "Needs a price. Use Send a quote." })
    const chosen = await createJobFromRequest("rq-lights", "repair")
    expect(chosen).toMatchObject({ ok: true, data: { jobId: expect.any(String) } })
    if (!chosen.ok) throw new Error("unreachable")
    expect((await db.select().from(s.visit).where(eq(s.visit.jobId, chosen.data.jobId))).map((v) => v.kind)).toEqual(["repair"])
  })
  it("is refused to a tech in the API's words", async () => {
    await request("rq-tech").then(() => db.update(s.request).set({ serviceKey: "repair" }).where(eq(s.request.id, "rq-tech")))
    await db.insert(s.person).values({ id: "person_action_tech", organizationId: ORG, name: "Tess Tech", initials: "TT", email: tech.email, role: "tech", createdAt: new Date("2026-01-01T00:00:00Z") }).onConflictDoNothing()
    state.principal = tech
    expect(await createJobFromRequest("rq-tech")).toEqual({ ok: false, message: expect.stringMatching(/admin/i) })
    expect((await db.select().from(s.request).where(eq(s.request.id, "rq-tech")))[0]!.becameJobId).toBeNull()
  })
})

describe("New quote, through the page's action", () => {
  it("makes a Draft for a customer on file: a catalogue service by its key under its plain name, or a name typed by hand", async () => {
    const made = await createQuote({ customerId: "c100", serviceKey: "repair", serviceName: "Sprinkler repair" })
    expect(made).toMatchObject({ ok: true, data: { customerId: "c100", number: expect.stringMatching(/^Q-\d{4}-\d{4}$/) } })
    if (!made.ok) throw new Error("unreachable")
    const [q] = await db.select().from(s.quote).where(eq(s.quote.id, made.data.id))
    const [svc] = await db.select().from(s.service).where(eq(s.service.key, "repair"))
    expect(q).toMatchObject({ serviceName: "Sprinkler repair", sentOn: null, total: svc!.price })
    expect(q!.lines[0]).toMatchObject({ name: "Sprinkler repair", unitPrice: svc!.price, serviceKey: "repair" })
    const typed = await createQuote({ customerId: "c100", serviceName: "Fence line drip" })
    if (!typed.ok) throw new Error("unreachable")
    expect((await db.select().from(s.quote).where(eq(s.quote.id, typed.data.id)))[0]).toMatchObject({ serviceName: "Fence line drip", total: 0 })
  })
  it("adds a customer typed into the sheet first, with their property", async () => {
    const customers = (await db.select().from(s.customer)).length
    const made = await createQuote({ newCustomer: { firstName: "Nora", lastName: "Quill", phone: "3035550177", property: { address: "9 Typed Way", town: "Erie" } }, serviceName: "Christmas lights", serviceKey: "lights" })
    expect(made).toMatchObject({ ok: true })
    if (!made.ok) throw new Error("unreachable")
    expect((await db.select().from(s.customer)).length).toBe(customers + 1)
    const [q] = await db.select().from(s.quote).where(eq(s.quote.id, made.data.id))
    expect((await db.select().from(s.property).where(eq(s.property.id, q!.propertyId)))[0]).toMatchObject({ address: "9 Typed Way", customerId: made.data.customerId })
  })
  it("a tech is told nothing of a customer they do not see", async () => {
    await db.insert(s.person).values({ id: "person_action_tech", organizationId: ORG, name: "Tess Tech", initials: "TT", email: tech.email, role: "tech", createdAt: new Date("2026-01-01T00:00:00Z") }).onConflictDoNothing()
    state.principal = tech
    expect(await createQuote({ customerId: "c100", serviceName: "Christmas lights" })).toEqual({ ok: false, message: "Customer not found" })
  })
})
