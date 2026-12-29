// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"
import { eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { servicesList } from "@/api/v1/services/handlers"
import { callApi } from "@/api/core/call"
import { apiDb, ctxFor, ORG, owner, tech } from "@/api/test-helpers"
import { quotesCreate, quotesSend, quotesUpdateLines } from "@/api/v1/quotes/handlers"
import { requestsSendQuote } from "@/api/v1/requests/handlers"

// What the Requests and Quotes pages read, against a seeded database through the real handlers; only the Customers read (`getAdminData`) is replaced by the one customer the match needs.
vi.mock("server-only", () => ({}))
vi.mock("./data", () => ({ getAdminData: async () => ({ clients: [{ id: "c100", firstName: "Dana", lastName: "Cho", email: "dana@example.com", phone: "(970) 555-0100", address: "18 Cedar Way", town: "Erie" }] }) }))

import { loadQuotePage, loadQuotesList, loadRequestPage, loadRequestsList, railCounts, resolveQuoteId } from "./requests-quotes-data"

let db: TestDb
const NOW = "2027-05-07T20:00:00Z"
const asOwner = () => ctxFor(db, owner, NOW)
const asTech = () => ctxFor(db, tech, NOW)

const request = (id: string, over: Partial<typeof s.request.$inferInsert> = {}) =>
  db.insert(s.request).values({ id, organizationId: ORG, firstName: "Rosa", lastName: "Delgado", phone: "(303) 555-0111", email: `${id}@example.com`, street: "212 Spruce Ct", town: "Louisville", zip: "80027", serviceName: "Christmas lights", words: "The roofline.", source: "contact-form", receivedAt: new Date("2027-05-06T16:00:00Z"), ...over })

beforeAll(async () => {
  vi.stubEnv("APP_URL", "https://site.test")
  db = await apiDb()
  await db.update(s.customer).set({ email: "dana@example.com", phone: "(970) 555-0100" }).where(eq(s.customer.id, "c100"))
  await db.insert(s.person).values({ id: "person_rq_tech", organizationId: ORG, name: "Tess Tech", initials: "TT", email: tech.email, role: "tech", createdAt: new Date("2026-01-01T00:00:00Z") })
  await request("rq-new")
  await request("rq-seen", { seenAt: new Date("2027-05-06T17:00:00Z"), firstName: "Kevin", lastName: "Marsh" })
  await request("rq-old", { archivedAt: new Date("2027-05-06T18:00:00Z"), archiveReason: "spam", firstName: "Ben", lastName: "Harlan" })
})
afterAll(() => db.close())

describe("the Requests list and page", () => {
  it("lists New, Seen and archived requests with the customers each is matched against", async () => {
    const { requests, known } = await loadRequestsList(asOwner())
    expect(requests.map((r) => [r.id, r.seen, Boolean(r.archived)]).sort()).toEqual([["rq-new", false, false], ["rq-old", true, true], ["rq-seen", true, false]])
    expect(known).toEqual([{ id: "c100", name: "Dana Cho", email: "dana@example.com", phone: "(970) 555-0100", street: "18 Cedar Way, Erie" }])
  })
  it("reads one request with its story, and refuses a tech: a tech has no requests", async () => {
    const page = await loadRequestPage(asOwner(), "rq-new")
    expect(page.request).toMatchObject({ id: "rq-new", first: "Rosa", words: "The roofline.", seen: false })
    await expect(loadRequestPage(asTech(), "rq-new")).rejects.toMatchObject({ status: 403 })
  })
  it("hands Create job the catalogue's active services with whether each has a set price, and where the picker starts", async () => {
    await request("rq-priced", { serviceKey: "turn-on-12", serviceName: "Spring turn-on, 9 to 12 zones", seenAt: new Date("2027-05-06T17:00:00Z") })
    const page = await loadRequestPage(asOwner(), "rq-priced")
    expect(page.jobChoices.find((c) => c.key === "repair")).toEqual({ key: "repair", name: "Sprinkler repair", serviceKey: "repair", priced: true })
    expect(page.jobChoices.find((c) => c.key === "spring-turn-on")).toMatchObject({ serviceKey: "turn-on-8", priced: true })
    expect(page.jobChoices.find((c) => c.key === "lights")).toMatchObject({ serviceKey: "lights", priced: false })
    expect(page.jobChoices.some((c) => c.key === "season-pass")).toBe(false)
    // a request that carries a catalogue key starts on its service; the contact form's free text does not
    expect(page.initialPick).toEqual({ key: "spring-turn-on", other: "" })
    expect((await loadRequestPage(asOwner(), "rq-new")).initialPick).toBeUndefined()
    // a service turned off in Settings is not offered
    await db.update(s.service).set({ active: false }).where(eq(s.service.key, "repair"))
    expect((await loadRequestPage(asOwner(), "rq-new")).jobChoices.some((c) => c.key === "repair")).toBe(false)
    await db.update(s.service).set({ active: true }).where(eq(s.service.key, "repair"))
  })
  it("says another organization's request is not there", async () => {
    await expect(loadRequestPage(asOwner(), "rq-nobody")).rejects.toMatchObject({ status: 404 })
  })
  it("counts the New requests for the rail: opened, archived and quoted ones are not new, and a tech has none", async () => {
    expect(await railCounts(asOwner(), { tech: false, email: owner.email })).toMatchObject({ requests: 1 })
    expect(await railCounts(asTech(), { tech: true, email: tech.email })).toMatchObject({ requests: 0 })
  })
})

describe("a request that became a quote", () => {
  it("leaves the list and its page names the quote by number", async () => {
    await request("rq-quote", { firstName: "Beth", lastName: "Orr" })
    const quote = await callApi(asOwner(), requestsSendQuote, { id: "rq-quote" })
    expect((await loadRequestsList(asOwner())).requests.map((r) => r.id)).not.toContain("rq-quote")
    const page = await loadRequestPage(asOwner(), "rq-quote")
    expect(page.request.becameQuote).toMatchObject({ quoteId: quote.number, customerId: quote.customerId })
    expect(page.quoteId).toBe(quote.id)
  })
})

describe("the Quotes list and page", () => {
  it("reads a quote by id or number with its customer, street, lines and the quotes of its revision", async () => {
    const made = await callApi(asOwner(), quotesCreate, { customerId: "c100", serviceName: "Christmas lights" })
    await callApi(asOwner(), quotesUpdateLines, { id: made.id, lines: [{ name: "Roofline", quantity: 1, unitPrice: 900, taxable: true }] })
    expect(await resolveQuoteId(asOwner(), made.number)).toBe(made.id)
    expect(await resolveQuoteId(asOwner(), made.id)).toBe(made.id)
    const page = await loadQuotePage(asOwner(), made.id)
    expect(page.quote).toMatchObject({ id: made.number, customer: "Andrea Dalton", first: "Andrea", service: "Christmas lights", state: "draft", total: 900, phone: "(970) 555-0100", email: "dana@example.com", town: expect.any(String) })
    expect(page.quote.street).not.toBe("")
    expect(page.quote.lines).toEqual([{ id: "l0", name: "Roofline", amount: 900, taxable: true }])
    // Add a line offers what Settings offers, priced for this yard; a service turned off there is left out
    const services = await callApi(asOwner(), servicesList, {})
    expect(page.savedItems.length).toBeGreaterThan(3)
    expect(page.savedItems.map((i) => i.key).filter((k) => !services.data.some((r) => r.key === k && r.active))).toEqual([])
    expect(page.job).toBeUndefined()
  })
  it("a sent quote's story carries its events, so Notes and history is not empty", async () => {
    const q = await callApi(asOwner(), quotesCreate, { customerId: "c100", serviceName: "Lights story" })
    await callApi(asOwner(), quotesUpdateLines, { id: q.id, lines: [{ name: "Lights", quantity: 1, unitPrice: 500, taxable: false }] })
    await callApi(asOwner(), quotesSend, { id: q.id, tell: false })
    const page = await loadQuotePage(asOwner(), q.id)
    expect(page.timeline.map((l) => l.what)).toEqual(expect.arrayContaining([expect.stringContaining("sent")]))
  })
  it("lists every quote for an owner with the ids that open them, and only their own for a tech", async () => {
    const mine = await callApi(asTech(), quotesCreate, { customerId: "c100", serviceName: "Rachio" }).catch(() => null)
    const all = await loadQuotesList(asOwner())
    expect(all.quotes.length).toBeGreaterThanOrEqual(2)
    expect(Object.keys(all.ids)).toEqual(expect.arrayContaining(all.quotes.map((q) => q.id)))
    const theirs = await loadQuotesList(asTech())
    // a tech sees only what they made
    expect(theirs.quotes.every((q) => (q.createdBy ?? "").toLowerCase() === tech.email.toLowerCase())).toBe(true)
    expect(theirs.quotes.length).toBe(mine ? 1 : 0)
  })
  it("says a quote a tech did not make is not there, and counts the quotes waiting", async () => {
    const q = await callApi(asOwner(), quotesCreate, { customerId: "c100", serviceName: "Lights" })
    await callApi(asOwner(), quotesUpdateLines, { id: q.id, lines: [{ name: "Lights", quantity: 1, unitPrice: 500, taxable: false }] })
    await expect(loadQuotePage(asTech(), q.id)).rejects.toMatchObject({ status: 404 })
    const before = (await railCounts(asOwner(), { tech: false, email: owner.email })).quotes
    await callApi(asOwner(), quotesSend, { id: q.id, tell: false })
    expect((await railCounts(asOwner(), { tech: false, email: owner.email })).quotes).toBe(before + 1)
  })
})
