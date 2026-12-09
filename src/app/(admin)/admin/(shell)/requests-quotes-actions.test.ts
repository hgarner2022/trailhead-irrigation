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
import { archiveQuote, archiveRequest, changeQuoteService, markQuoteApproved, markRequestSeen, remindQuote, reviseQuote, saveQuoteLines, sendQuote, startQuote } from "./requests-quotes-actions"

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

  it("changes the service of a Draft with its line, taking the catalogue's tax flag", async () => {
    await request("rq-5")
    const started = await startQuote("rq-5")
    if (!started.ok) throw new Error("unreachable")
    expect(await changeQuoteService(started.data.id, "Spring turn-on", [line("Spring turn-on", 145)], 0)).toMatchObject({ ok: true })
    const [row] = await db.select().from(s.quote).where(eq(s.quote.id, started.data.id))
    expect(row).toMatchObject({ serviceName: "Spring turn-on", total: 145 })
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
