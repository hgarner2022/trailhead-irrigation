// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { and, eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import type { PublicPrincipal } from "@/lib/auth/types"
import { verifyToken } from "@/lib/messaging/tokens"
import { callApi } from "../../core/call"
import { makeCtx } from "../../core/context"
import { resetPublicRate } from "../../core/public-rate"
import { adminKey, apiDb, ctxFor, ORG, owner, readKey, tech, writeKey } from "../../test-helpers"
import { customersCreate } from "../customers/handlers"
import { eventsList } from "../events/handlers"
import { jobsCancel } from "../jobs/cancel"
import { jobsCreate } from "../jobs/handlers"
import { quoteFacts } from "@/lib/reports/quote-facts"
import { paymentsRecord } from "../payments/handlers"
import { visitsCreate } from "../visits/office"
import { visitsGet } from "../visits/handlers"
import { visitsMarkClosed } from "../visits/money"
import { requestsArchive, requestsCreate, requestsCreateJob, requestsGet, requestsList, requestsMarkSeen, requestsSendQuote } from "../requests/handlers"
import { DEFAULT_BOOKING_LIMITS } from "@/lib/settings/defaults"
import { quotesApprove, quotesArchive, quotesChangeService, quotesCreate, quotesCreateFromJob, quotesDecline, quotesGet, quotesList, quotesMarkApproved, quotesRemind, quotesRevise, quotesSend, quotesUpdateLines, quotesView } from "./handlers"
import { getLiveAdminData } from "@/lib/admin/live"
import { propertyOfJob } from "@/app/(admin)/admin/_screens/job-page-model"
import { jobFacts } from "@/app/(admin)/admin/_screens/job-panel-model"
import { jobRows } from "@/app/(admin)/admin/_screens/jobs-model"
import { QUOTE_ACTIONS, canQuote, quoteStateOf, type QuoteAction } from "@/lib/quotes/rules"

const { requestsPerEmailPerHour: MAX_REQUESTS_PER_EMAIL_PER_HOUR, requestsPerAddressPerHour: MAX_REQUESTS_PER_ADDRESS_PER_HOUR } = DEFAULT_BOOKING_LIMITS
const { reachable } = vi.hoisted(() => ({ reachable: vi.fn() }))
vi.mock("@/lib/pass/server/create", async (original) => ({ ...(await original<typeof import("@/lib/pass/server/create")>()), emailDomainReachable: reachable }))

let db: TestDb
const NOW = "2027-05-07T20:00:00Z"
const NEXT_DAY = "2027-05-08T20:00:00Z"
beforeAll(async () => {
  vi.stubEnv("APP_URL", "https://site.test")
  db = await apiDb()
  await db.update(s.customer).set({ email: "dana@example.com", phone: null }).where(eq(s.customer.id, "c100"))
  await db.insert(s.person).values({ id: "person_quote_tech", organizationId: ORG, name: "Tess Tech", initials: "TT", email: tech.email, role: "tech", createdAt: new Date("2026-01-01T00:00:00Z") })
})
afterAll(() => db.close())
beforeEach(() => {
  resetPublicRate()
  reachable.mockResolvedValue(true)
})

const staff = (now = NOW) => ctxFor(db, owner, now)
const asOwner = (now = NOW) => ctxFor(db, owner, now)
const visitor = (extra: Partial<PublicPrincipal> = {}, ip = "203.0.113.9"): ReturnType<typeof makeCtx> => makeCtx(db, { kind: "public", id: "checkout", organizationId: ORG, scopes: ["checkout"], ...extra }, { now: new Date(NOW), clientIp: ip })
const asLink = (quoteId: string) => visitor({ quoteId })
const messagesOf = async (kind: string) => (await db.select().from(s.messageLog)).filter((m) => m.kind === kind)
const eventKinds = async (aboutId: string) => (await db.select().from(s.event).where(eq(s.event.aboutId, aboutId))).map((e) => e.kind)
const staffMail = async (prefix: string) => (await db.select().from(s.queueItem).where(eq(s.queueItem.kind, "message"))).filter((q) => q.key.startsWith(prefix))

let n = 0
const requestInput = (over: Record<string, unknown> = {}) => {
  n++
  return { firstName: "rosa", lastName: "delgado", phone: "(303) 555-01" + String(10 + n), email: `rosa${n}@example.com`, contact: "both", street: `${200 + n} Spruce Ct`, town: "Louisville", zip: "80027", serviceName: "Christmas lights", words: "The roofline and two front trees.", source: "contact-form", ...over }
}
const newRequest = async (over: Record<string, unknown> = {}) => {
  const made = await callApi(visitor({}, `198.51.100.${n + 1}`), requestsCreate, requestInput(over))
  return made.id
}

/** A Draft quote for c100, priced and ready to send. */
async function draft(price = 1200) {
  const q = await callApi(staff(), quotesCreate, { customerId: "c100", serviceName: "Christmas lights", words: "Roofline." })
  return callApi(staff(), quotesUpdateLines, { id: q.id, lines: [{ name: "Roofline lights", quantity: 1, unitPrice: price - 300, taxable: false }, { name: "Porch columns", quantity: 1, unitPrice: 300, taxable: false }] })
}
const sent = async (price = 1200) => callApi(staff(), quotesSend, { id: (await draft(price)).id })

describe("the job an approved quote makes", () => {
  it("has the quote's lines as the customer approved them: in their order, with their own words and tax flag, still tied to the service", async () => {
    const q = await draft()
    const names = ["Zone 9 rebuild", "Spring turn-on", "Backflow cover", "Valve", "Another valve"]
    await callApi(staff(), quotesUpdateLines, { id: q.id, lines: names.map((name, i) => ({ name, quantity: 1, unitPrice: 100 + i, taxable: false, ...(i === 1 ? { description: "Back yard only", serviceKey: "turn-on-8" } : {}) })) })
    await db.update(s.service).set({ taxable: true }).where(eq(s.service.key, "turn-on-8"))
    await callApi(staff(), quotesSend, { id: q.id })
    const { jobId } = await callApi(staff(), quotesMarkApproved, { id: q.id })
    await db.update(s.service).set({ taxable: false }).where(eq(s.service.key, "turn-on-8"))
    const rows = await db.select().from(s.lineItem).where(eq(s.lineItem.jobId, jobId!)).orderBy(s.lineItem.createdAt, s.lineItem.id)
    expect(rows.map((l) => l.name)).toEqual(names)
    expect(rows[1]).toMatchObject({ description: "Back yard only", taxable: false, serviceId: expect.any(String) })
  })
})

describe("requests.create", () => {
  it("keeps what was sent, makes no customer, job or visit, sends nothing to the person, and tells the office with a Home row and an email only", async () => {
    const customers = (await db.select().from(s.customer)).length
    const jobs = (await db.select().from(s.job)).length
    // a request from the booking form is the booking form's: refused to the anonymous caller while it is off, taken while it is on
    vi.stubEnv("APP_BOOKING_FORM", "")
    await expect(callApi(visitor(), requestsCreate, requestInput({ email: "rosa.first@example.com", source: "booking-quote" }))).rejects.toMatchObject({ code: "not_found" })
    vi.stubEnv("APP_BOOKING_FORM", "on")
    const out = await callApi(visitor(), requestsCreate, requestInput({ email: "rosa.first@example.com", source: "booking-quote" }))
    vi.stubEnv("APP_BOOKING_FORM", "")
    expect(out).toEqual({ id: expect.any(String), received: true })
    const [row] = await db.select().from(s.request).where(eq(s.request.id, out.id))
    expect(row).toMatchObject({ firstName: "Rosa", lastName: "Delgado", email: "rosa.first@example.com", street: expect.stringContaining("Spruce Ct"), zip: "80027", serviceName: "Christmas lights", words: "The roofline and two front trees.", source: "booking-quote", seenAt: null, archivedAt: null, becameQuoteId: null, customerId: null })
    expect((await db.select().from(s.customer)).length).toBe(customers)
    expect((await db.select().from(s.job)).length).toBe(jobs)
    expect((await messagesOf("request-received")).length).toBe(0)
    expect((await db.select().from(s.messageLog)).filter((m) => m.to === "rosa.first@example.com")).toEqual([])
    const [alert] = await db.select().from(s.adminAlert).where(eq(s.adminAlert.key, out.id))
    expect(alert).toMatchObject({ kind: "quote-request", message: "New request from Rosa Delgado, Christmas lights, Louisville.", resolvedAt: null })
    // an email to the owners and admins, and no staff text at all
    expect((await staffMail(`admin-alert:new-request:${out.id}`)).length).toBeGreaterThan(0)
    expect((await db.select().from(s.queueItem)).filter((q) => q.key.startsWith("staff-text:") && JSON.stringify(q.payload).includes("Rosa"))).toEqual([])
    expect(await eventKinds(out.id)).toEqual(["request.received"])
  })

  it("needs a phone or an email, a catalogue service that exists, and holds the anonymous caller to a mail server", async () => {
    await expect(callApi(visitor(), requestsCreate, requestInput({ phone: undefined, email: undefined }))).rejects.toMatchObject({ code: "invalid" })
    await expect(callApi(visitor(), requestsCreate, requestInput({ serviceKey: "no-such-service" }))).rejects.toMatchObject({ code: "invalid" })
    reachable.mockResolvedValue(false)
    await expect(callApi(visitor(), requestsCreate, requestInput())).rejects.toMatchObject({ code: "unprocessable" })
    // staff are not held to it
    await expect(callApi(staff(), requestsCreate, requestInput({ email: "staff.made@nowhere.invalid" }))).resolves.toMatchObject({ received: true })
  })

  it(`allows ${MAX_REQUESTS_PER_EMAIL_PER_HOUR} an hour from one email and ${MAX_REQUESTS_PER_ADDRESS_PER_HOUR} for one address, then refuses with too-many`, async () => {
    for (let i = 0; i < MAX_REQUESTS_PER_EMAIL_PER_HOUR; i++) await callApi(visitor({}, `198.51.100.${100 + i}`), requestsCreate, requestInput({ email: "cap.email@example.com", street: `${i} Elsewhere Rd` }))
    await expect(callApi(visitor({}, "198.51.100.150"), requestsCreate, requestInput({ email: "cap.email@example.com", street: "9 Elsewhere Rd" }))).rejects.toMatchObject({ code: "rate_limited", issues: [{ message: "too-many" }] })
    for (let i = 0; i < MAX_REQUESTS_PER_ADDRESS_PER_HOUR; i++) await callApi(visitor({}, `198.51.100.${160 + i}`), requestsCreate, requestInput({ email: `cap.addr${i}@example.com`, street: "55 Same Address Way" }))
    await expect(callApi(visitor({}, "198.51.100.190"), requestsCreate, requestInput({ email: "cap.addr9@example.com", street: "55 same address way." }))).rejects.toMatchObject({ code: "rate_limited" })
  })

  it("lets the anonymous caller save one and never read, list or change one", async () => {
    const id = await newRequest()
    for (const call of [() => callApi(visitor(), requestsList, {}), () => callApi(visitor(), requestsGet, { id }), () => callApi(visitor(), requestsMarkSeen, { id }), () => callApi(visitor(), requestsArchive, { id, reason: "spam" }), () => callApi(visitor(), requestsSendQuote, { id })])
      await expect(call()).rejects.toMatchObject({ code: "forbidden" })
  })
})

describe("the Requests list and a request's life", () => {
  it("lists newest first with a state read from the facts; contact details only for those who may write", async () => {
    const id = await newRequest({ email: "list.me@example.com" })
    const list = (await callApi(readKey && ctxFor(db, adminKey, NOW), requestsList, {})).data
    expect(list.find((r) => r.id === id)).toMatchObject({ state: "new", email: "list.me@example.com" })
    expect((await callApi(ctxFor(db, readKey, NOW), requestsGet, { id })).email).toBeNull()
    const seen = await callApi(staff(), requestsMarkSeen, { id })
    expect(seen.state).toBe("seen")
    await callApi(staff(), requestsMarkSeen, { id })
    expect((await eventKinds(id)).filter((k) => k === "request.seen")).toHaveLength(1)
    expect((await db.select().from(s.adminAlert).where(eq(s.adminAlert.key, id)))[0]!.resolvedAt).not.toBeNull()
    expect((await callApi(staff(), requestsList, { state: "seen" })).data.some((r) => r.id === id)).toBe(true)
    expect((await callApi(staff(), requestsList, { state: "new" })).data.some((r) => r.id === id)).toBe(false)
  })

  it("archives with a reason, once, and an archived request cannot start a quote", async () => {
    const id = await newRequest()
    const archived = await callApi(staff(), requestsArchive, { id, reason: "spam" })
    expect(archived).toMatchObject({ state: "archived", archiveReason: "spam" })
    expect(await callApi(staff(), requestsArchive, { id, reason: "duplicate" })).toMatchObject({ archiveReason: "spam" })
    expect((await eventKinds(id)).filter((k) => k === "request.archived")).toHaveLength(1)
    await expect(callApi(staff(), requestsSendQuote, { id })).rejects.toMatchObject({ code: "conflict" })
  })
})

describe("requests.sendQuote", () => {
  it("adds the person to Customers right now, makes one Draft quote with the service line and the words, sends nothing, and the request leaves the list", async () => {
    const id = await newRequest({ email: "Fresh.Person@Example.com", street: "310 Quote Lane" })
    const customersBefore = (await db.select().from(s.customer)).length
    const quote = await callApi(staff(), requestsSendQuote, { id })
    expect(quote).toMatchObject({ state: "draft", requestId: id, serviceName: "Christmas lights", words: "The roofline and two front trees.", sentOn: null, jobId: null, total: 0 })
    expect(quote.number).toMatch(/^Q-2027-\d{4}$/)
    expect((await db.select().from(s.customer)).length).toBe(customersBefore + 1)
    const [customer] = await db.select().from(s.customer).where(eq(s.customer.id, quote.customerId))
    expect(customer).toMatchObject({ firstName: "Rosa", email: "fresh.person@example.com", leadSource: "website" })
    const [property] = await db.select().from(s.property).where(eq(s.property.id, quote.propertyId))
    expect(property).toMatchObject({ address: "310 Quote Lane", town: "Louisville" })
    expect((await db.select().from(s.job)).some((j) => j.quoteId === quote.id)).toBe(false)
    expect((await db.select().from(s.messageLog)).filter((m) => m.customerId === quote.customerId)).toEqual([])
    const row = (await callApi(staff(), requestsGet, { id }))
    expect(row).toMatchObject({ becameQuoteId: quote.id, customerId: quote.customerId })
    expect((await callApi(staff(), requestsList, {})).data.some((r) => r.id === id)).toBe(false)
    expect((await db.select().from(s.adminAlert).where(eq(s.adminAlert.key, id)))[0]!.resolvedAt).not.toBeNull()
    expect(await eventKinds(id)).toEqual(expect.arrayContaining(["request.became-quote"]))
    expect(await eventKinds(quote.id)).toEqual(expect.arrayContaining(["quote.created", "note"]))
  })

  it("finds the customer already on file by email in any case, and their property by street, instead of making another", async () => {
    const [c] = await db.select().from(s.customer).where(eq(s.customer.id, "c100"))
    const [p] = await db.select().from(s.property).where(eq(s.property.customerId, "c100"))
    const customers = (await db.select().from(s.customer)).length
    const id = await newRequest({ email: c!.email!.toUpperCase(), street: p!.address, town: p!.town, zip: "80516", serviceName: "Something else" })
    const quote = await callApi(staff(), requestsSendQuote, { id })
    expect(quote).toMatchObject({ customerId: "c100", propertyId: p!.id })
    expect((await db.select().from(s.customer)).length).toBe(customers)
  })

  it("answers the same quote when pressed twice, or at the same moment, and numbers are not reused", async () => {
    const id = await newRequest()
    const results = await Promise.all([callApi(staff(), requestsSendQuote, { id }), callApi(staff(), requestsSendQuote, { id }), callApi(staff(), requestsSendQuote, { id })])
    expect(new Set(results.map((q) => q.id)).size).toBe(1)
    expect((await db.select().from(s.quote).where(eq(s.quote.requestId, id)))).toHaveLength(1)
    expect((await callApi(staff(), requestsSendQuote, { id })).id).toBe(results[0]!.id)
  })

  it("a catalogue service gives the line its price", async () => {
    const [svc] = await db.select().from(s.service).where(and(eq(s.service.organizationId, ORG), eq(s.service.kind, "repair"), eq(s.service.active, true))).limit(1)
    const id = await newRequest({ serviceKey: svc!.key, serviceName: undefined })
    const quote = await callApi(staff(), requestsSendQuote, { id })
    expect(quote.lines).toHaveLength(1)
    expect(quote.lines[0]).toMatchObject({ serviceKey: svc!.key, unitPrice: svc!.price ?? 0 })
  })
})

describe("requests.createJob", () => {
  // saved by the office and dated two days back, so these are not counted against the website's hourly and daily caps in the tests that follow
  const officeRequest = async (over: Record<string, unknown> = {}) => {
    const { id } = await callApi(staff(), requestsCreate, requestInput(over))
    await db.update(s.request).set({ receivedAt: new Date("2027-05-05T20:00:00Z") }).where(eq(s.request.id, id))
    return id
  }
  it("adds the person to Customers, makes one job with an Unscheduled visit and the service's priced line, sends nothing, and the request leaves the list", async () => {
    const id = await officeRequest({ email: "job.person@example.com", street: "44 Job Lane", serviceKey: "repair", serviceName: undefined, words: "Zone 3 will not shut off." })
    const customersBefore = (await db.select().from(s.customer)).length
    const made = await callApi(staff(), requestsCreateJob, { id })
    expect((await db.select().from(s.customer)).length).toBe(customersBefore + 1)
    const [job] = await db.select().from(s.job).where(eq(s.job.id, made.jobId))
    expect(job).toMatchObject({ customerId: made.customerId, source: "office", soldOn: "2027-05-07", season: null, quoteId: null })
    const [property] = await db.select().from(s.property).where(eq(s.property.id, job!.propertyId))
    expect(property).toMatchObject({ address: "44 Job Lane", town: "Louisville" })
    const visits = await db.select().from(s.visit).where(eq(s.visit.jobId, made.jobId))
    expect(visits).toHaveLength(1)
    expect(visits[0]).toMatchObject({ kind: "repair", status: "unscheduled", scheduledOn: null, startTime: null, personId: null })
    const [svc] = await db.select().from(s.service).where(and(eq(s.service.organizationId, ORG), eq(s.service.key, "repair")))
    const lines = await db.select().from(s.lineItem).where(eq(s.lineItem.jobId, made.jobId))
    expect(lines).toHaveLength(1)
    expect(lines[0]).toMatchObject({ name: "Sprinkler repair", unitPrice: svc!.price, visitId: visits[0]!.id, serviceId: svc!.id })
    // nothing reaches the customer
    expect((await db.select().from(s.messageLog)).filter((m) => m.customerId === made.customerId)).toEqual([])
    expect(await callApi(staff(), requestsGet, { id })).toMatchObject({ becameJobId: made.jobId, becameQuoteId: null, customerId: made.customerId, state: "seen" })
    expect((await callApi(staff(), requestsList, {})).data.some((r) => r.id === id)).toBe(false)
    expect((await db.select().from(s.adminAlert).where(eq(s.adminAlert.key, id)))[0]!.resolvedAt).not.toBeNull()
    expect((await eventKinds(id)).filter((k) => k === "request.became-job")).toHaveLength(1)
    expect(await eventKinds(made.jobId)).toEqual(expect.arrayContaining(["job.sold", "note"]))
  })

  it("makes one job however often it is pressed, even at the same moment", async () => {
    const id = await officeRequest({ serviceKey: "repair", serviceName: undefined })
    const jobsBefore = (await db.select().from(s.job)).length
    const results = await Promise.all([callApi(staff(), requestsCreateJob, { id }), callApi(staff(), requestsCreateJob, { id }), callApi(staff(), requestsCreateJob, { id })])
    expect(new Set(results.map((r) => r.jobId)).size).toBe(1)
    expect((await callApi(staff(), requestsCreateJob, { id })).jobId).toBe(results[0]!.jobId)
    expect((await db.select().from(s.job)).length).toBe(jobsBefore + 1)
    expect(await db.select().from(s.visit).where(eq(s.visit.jobId, results[0]!.jobId))).toHaveLength(1)
    expect(await db.select().from(s.lineItem).where(eq(s.lineItem.jobId, results[0]!.jobId))).toHaveLength(1)
    expect((await eventKinds(id)).filter((k) => k === "request.became-job")).toHaveLength(1)
  })

  it("goes under the customer already on file, at their property", async () => {
    const [c] = await db.select().from(s.customer).where(eq(s.customer.id, "c100"))
    const [p] = await db.select().from(s.property).where(eq(s.property.customerId, "c100"))
    const customers = (await db.select().from(s.customer)).length
    const id = await officeRequest({ email: c!.email!.toUpperCase(), street: p!.address, town: p!.town, zip: "80516", serviceKey: "repair", serviceName: undefined })
    const made = await callApi(staff(), requestsCreateJob, { id })
    expect(made.customerId).toBe("c100")
    expect((await db.select().from(s.job).where(eq(s.job.id, made.jobId)))[0]!.propertyId).toBe(p!.id)
    expect((await db.select().from(s.customer)).length).toBe(customers)
  })

  it("refuses a service with no set price, a request that named none, an archived request and one that became a quote, and leaves nothing behind", async () => {
    const customers = (await db.select().from(s.customer)).length
    const jobs = (await db.select().from(s.job)).length
    const lights = await officeRequest({ serviceKey: "lights", serviceName: undefined })
    await expect(callApi(staff(), requestsCreateJob, { id: lights })).rejects.toMatchObject({ code: "unprocessable", message: "Needs a price. Use Send a quote." })
    const typed = await officeRequest()
    await expect(callApi(staff(), requestsCreateJob, { id: typed })).rejects.toMatchObject({ code: "unprocessable" })
    expect(await callApi(staff(), requestsGet, { id: lights })).toMatchObject({ becameJobId: null, customerId: null })
    const archived = await officeRequest({ serviceKey: "repair", serviceName: undefined })
    await callApi(staff(), requestsArchive, { id: archived, reason: "spam" })
    await expect(callApi(staff(), requestsCreateJob, { id: archived })).rejects.toMatchObject({ code: "conflict" })
    expect((await db.select().from(s.customer)).length).toBe(customers)
    expect((await db.select().from(s.job)).length).toBe(jobs)
    const quoted = await officeRequest({ serviceKey: "repair", serviceName: undefined })
    await callApi(staff(), requestsSendQuote, { id: quoted })
    await expect(callApi(staff(), requestsCreateJob, { id: quoted })).rejects.toMatchObject({ code: "conflict" })
    // and the other way round: a request that became a job starts no quote and is not archived
    const done = await officeRequest({ serviceKey: "repair", serviceName: undefined })
    await callApi(staff(), requestsCreateJob, { id: done })
    await expect(callApi(staff(), requestsSendQuote, { id: done })).rejects.toMatchObject({ code: "conflict" })
    await expect(callApi(staff(), requestsArchive, { id: done, reason: "duplicate" })).rejects.toMatchObject({ code: "conflict" })
  })

  it("makes the job for the service the office chose, whatever the request said: a typed service, or another catalogue service", async () => {
    // the website's contact form: free text, no catalogue key
    const typed = await officeRequest({ serviceName: "Sprinkler repair", street: "51 Picker Lane" })
    const made = await callApi(staff(), requestsCreateJob, { id: typed, serviceKey: "repair" })
    const [svc] = await db.select().from(s.service).where(and(eq(s.service.organizationId, ORG), eq(s.service.key, "repair")))
    const visits = await db.select().from(s.visit).where(eq(s.visit.jobId, made.jobId))
    expect(visits).toHaveLength(1)
    expect(visits[0]).toMatchObject({ kind: "repair", status: "unscheduled", scheduledOn: null })
    const lines = await db.select().from(s.lineItem).where(eq(s.lineItem.jobId, made.jobId))
    expect(lines).toHaveLength(1)
    expect(lines[0]).toMatchObject({ name: "Sprinkler repair", unitPrice: svc!.price, serviceId: svc!.id })
    expect(await callApi(staff(), requestsGet, { id: typed })).toMatchObject({ becameJobId: made.jobId, becameQuoteId: null, serviceKey: null, serviceName: "Sprinkler repair" })
    expect((await db.select().from(s.messageLog)).filter((m) => m.customerId === made.customerId)).toEqual([])
    // the chosen service wins over the request's own (here one with no set price)
    const lights = await officeRequest({ serviceKey: "lights", serviceName: undefined })
    const other = await callApi(staff(), requestsCreateJob, { id: lights, serviceKey: "blowout" })
    expect((await db.select().from(s.visit).where(eq(s.visit.jobId, other.jobId)))[0]).toMatchObject({ kind: "blowout", status: "unscheduled" })
    expect((await db.select().from(s.lineItem).where(eq(s.lineItem.jobId, other.jobId)))[0]).toMatchObject({ name: "Fall blowout" })
  })

  it("refuses a chosen service with no set price, one that is turned off and one that does not exist, and leaves nothing behind", async () => {
    const customers = (await db.select().from(s.customer)).length
    const jobs = (await db.select().from(s.job)).length
    const id = await officeRequest({ serviceName: "Sprinkler repair" })
    await expect(callApi(staff(), requestsCreateJob, { id, serviceKey: "lights" })).rejects.toMatchObject({ code: "unprocessable", message: "Needs a price. Use Send a quote." })
    await db.update(s.service).set({ active: false }).where(and(eq(s.service.organizationId, ORG), eq(s.service.key, "aeration")))
    await expect(callApi(staff(), requestsCreateJob, { id, serviceKey: "aeration" })).rejects.toMatchObject({ code: "invalid", message: "That service is not offered" })
    // a request whose own service is priced is refused too when the chosen one is off: the choice is what was asked
    const priced = await officeRequest({ serviceKey: "repair", serviceName: undefined })
    await expect(callApi(staff(), requestsCreateJob, { id: priced, serviceKey: "aeration" })).rejects.toMatchObject({ code: "invalid" })
    await db.update(s.service).set({ active: true }).where(and(eq(s.service.organizationId, ORG), eq(s.service.key, "aeration")))
    await expect(callApi(staff(), requestsCreateJob, { id, serviceKey: "no-such-service" })).rejects.toMatchObject({ code: "invalid", message: "That service is not offered" })
    expect(await callApi(staff(), requestsGet, { id })).toMatchObject({ becameJobId: null, customerId: null, state: "new" })
    expect((await db.select().from(s.customer)).length).toBe(customers)
    expect((await db.select().from(s.job)).length).toBe(jobs)
    // and it is still an open request: Send a quote works
    expect((await callApi(staff(), requestsSendQuote, { id })).state).toBe("draft")
  })

  it("with a chosen service a double press still makes one job, and a later press with another service answers the same job", async () => {
    const id = await officeRequest({ serviceName: "Sprinkler repair" })
    const jobsBefore = (await db.select().from(s.job)).length
    const results = await Promise.all([callApi(staff(), requestsCreateJob, { id, serviceKey: "repair" }), callApi(staff(), requestsCreateJob, { id, serviceKey: "repair" }), callApi(staff(), requestsCreateJob, { id, serviceKey: "repair" })])
    expect(new Set(results.map((r) => r.jobId)).size).toBe(1)
    expect((await callApi(staff(), requestsCreateJob, { id, serviceKey: "blowout" })).jobId).toBe(results[0]!.jobId)
    expect((await callApi(staff(), requestsCreateJob, { id })).jobId).toBe(results[0]!.jobId)
    expect((await db.select().from(s.job)).length).toBe(jobsBefore + 1)
    const visits = await db.select().from(s.visit).where(eq(s.visit.jobId, results[0]!.jobId))
    expect(visits).toHaveLength(1)
    expect(visits[0]!.kind).toBe("repair")
    expect(await db.select().from(s.lineItem).where(eq(s.lineItem.jobId, results[0]!.jobId))).toHaveLength(1)
    expect((await eventKinds(id)).filter((k) => k === "request.became-job")).toHaveLength(1)
  })

  it("is closed to the anonymous caller, a read key and a tech", async () => {
    const id = await officeRequest({ serviceKey: "repair", serviceName: undefined })
    await expect(callApi(ctxFor(db, tech, NOW), requestsCreateJob, { id, serviceKey: "repair" })).rejects.toMatchObject({ code: "forbidden" })
    await expect(callApi(visitor(), requestsCreateJob, { id })).rejects.toMatchObject({ code: "forbidden" })
    await expect(callApi(ctxFor(db, readKey, NOW), requestsCreateJob, { id })).rejects.toMatchObject({ code: "forbidden" })
    await expect(callApi(ctxFor(db, tech, NOW), requestsCreateJob, { id })).rejects.toMatchObject({ code: "forbidden" })
  })
})

describe("quote numbers", () => {
  it("count up inside the year, one each, even when made at the same moment", async () => {
    const made = await Promise.all([1, 2, 3, 4].map(() => callApi(staff(), quotesCreate, { customerId: "c100", serviceName: "Race" })))
    const numbers = made.map((q) => q.number).sort()
    expect(new Set(numbers).size).toBe(4)
    const counts = numbers.map((x) => Number(x.slice(-4)))
    expect(counts[3]! - counts[0]!).toBe(3)
    const later = await callApi(ctxFor(db, writeKey, "2028-01-03T20:00:00Z"), quotesCreate, { customerId: "c100", serviceName: "New year" })
    expect(later.number).toBe("Q-2028-0001")
  })
})

describe("a Draft quote", () => {
  it("is edited by lines, reads its money again, and the service can change until it is a revision", async () => {
    const q = await callApi(staff(), quotesCreate, { customerId: "c100", serviceName: "Lights" })
    expect(q).toMatchObject({ state: "draft", total: 0, createdBy: owner.email })
    const edited = await callApi(staff(), quotesUpdateLines, { id: q.id, lines: [{ name: "Roofline", quantity: 2, unitPrice: 450, taxable: true, description: "Front" }] })
    expect(edited).toMatchObject({ amount: 900, tax: 0, total: 900 })
    expect(edited.lines[0]).toMatchObject({ name: "Roofline", quantity: 2, unitPrice: 450, description: "Front" })
    expect((await callApi(staff(), quotesChangeService, { id: q.id, serviceName: "Holiday lights" })).serviceName).toBe("Holiday lights")
    await expect(callApi(staff(), quotesUpdateLines, { id: q.id, lines: [] })).rejects.toMatchObject({ code: "invalid" })
  })

  it("adds the sales tax of Settings > Billing per line, once the organization collects it", async () => {
    const [org] = await db.select().from(s.organization).where(eq(s.organization.id, ORG))
    await db.update(s.organization).set({ settings: { ...org!.settings, billing: { dueDays: 14, collectsSalesTax: true, salesTaxPercent: 10 } } }).where(eq(s.organization.id, ORG))
    try {
      const q = await callApi(staff(), quotesCreate, { customerId: "c100", serviceName: "Taxed" })
      const out = await callApi(staff(), quotesUpdateLines, { id: q.id, lines: [{ name: "A", quantity: 1, unitPrice: 100, taxable: true }, { name: "B", quantity: 1, unitPrice: 50, taxable: false }] })
      expect(out).toMatchObject({ amount: 150, tax: 10, total: 160 })
    } finally {
      await db.update(s.organization).set({ settings: org!.settings }).where(eq(s.organization.id, ORG))
    }
  })

  it("is not offered to a customer's link: a draft was never sent", async () => {
    const q = await draft()
    await expect(callApi(asLink(q.id), quotesView, { id: q.id })).rejects.toMatchObject({ code: "not_found" })
  })
})

describe("quotes.send", () => {
  it("fixes the lines and what they come to, sends today, queues one message with the signed link, writes the event, and a second send is refused", async () => {
    const q = await draft(1200)
    const out = await callApi(staff(), quotesSend, { id: q.id })
    expect(out).toMatchObject({ state: "sent", sentOn: "2027-05-07", sentVia: "email", amount: 1200, total: 1200 })
    expect(out.quoteUrl).toMatch(/^https:\/\/site\.test\/quote\/Q-2027-\d{4}\?token=/)
    expect(verifyToken("quote-view", q.id, new URL(out.quoteUrl!).searchParams.get("token"))).toBe(true)
    const msgs = (await messagesOf("quote")).filter((m) => m.key === `quote-${q.id}`)
    expect(msgs).toHaveLength(1)
    expect(msgs[0]).toMatchObject({ channel: "email", to: "dana@example.com", status: "queued" })
    expect(msgs[0]!.subject).toMatch(/^Quote: \$1,200 for Christmas lights at /)
    expect(msgs[0]!.body).toContain(out.quoteUrl)
    expect(await eventKinds(q.id)).toContain("quote.sent")
    await expect(callApi(staff(), quotesSend, { id: q.id })).rejects.toMatchObject({ code: "conflict" })
    // lines are frozen: they cannot be edited, and a read key never sees the link
    await expect(callApi(staff(), quotesUpdateLines, { id: q.id, lines: [{ name: "x", quantity: 1, unitPrice: 1, taxable: false }] })).rejects.toMatchObject({ code: "conflict" })
    expect((await callApi(ctxFor(db, readKey, NOW), quotesGet, { id: q.id })).quoteUrl).toBeUndefined()
  })

  it("texts the link when the customer has a mobile", async () => {
    await db.update(s.customer).set({ phone: "+17205550177" }).where(eq(s.customer.id, "c100"))
    try {
      const q = await sent(900)
      const msg = (await messagesOf("quote")).find((m) => m.key === `quote-${q.id}`)!
      expect(msg).toMatchObject({ channel: "sms", to: "+17205550177" })
      expect(msg.body).toMatch(/^Hello from Trailhead Lawn & Irrigation\. Your quote for Christmas lights at .+ is ready: \$900\. Take a look and approve here: https:\/\/site\.test\/l\/[a-z0-9]{8}/)
      expect(q.sentVia).toBe("text")
    } finally {
      await db.update(s.customer).set({ phone: null }).where(eq(s.customer.id, "c100"))
    }
  })

  it("refuses a quote with no priced line, and a customer who cannot be reached, before writing anything", async () => {
    const empty = await callApi(staff(), quotesCreate, { customerId: "c100", serviceName: "Unpriced" })
    await expect(callApi(staff(), quotesSend, { id: empty.id })).rejects.toMatchObject({ code: "unprocessable" })
    await db.update(s.customer).set({ email: null }).where(eq(s.customer.id, "c100"))
    try {
      const q = await draft()
      await expect(callApi(staff(), quotesSend, { id: q.id })).rejects.toMatchObject({ code: "unprocessable", message: expect.stringContaining("no phone or email") })
      expect((await callApi(staff(), quotesGet, { id: q.id })).state).toBe("draft")
      // "Send without telling" still marks it sent, with no message
      const quiet = await callApi(staff(), quotesSend, { id: q.id, tell: false })
      expect(quiet).toMatchObject({ state: "sent", sentVia: "none" })
      expect((await messagesOf("quote")).some((m) => m.key === `quote-${q.id}`)).toBe(false)
    } finally {
      await db.update(s.customer).set({ email: "dana@example.com" }).where(eq(s.customer.id, "c100"))
    }
  })

  it("two sends at the same moment send one message", async () => {
    const q = await draft()
    const results = await Promise.allSettled([callApi(staff(), quotesSend, { id: q.id }), callApi(staff(), quotesSend, { id: q.id })])
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1)
    expect((await messagesOf("quote")).filter((m) => m.key === `quote-${q.id}`)).toHaveLength(1)
  })
})

describe("quotes.remind", () => {
  it("sends only when pressed, once a day, only for a Sent quote", async () => {
    const draftQuote = await draft()
    await expect(callApi(staff(), quotesRemind, { id: draftQuote.id })).rejects.toMatchObject({ code: "conflict" })
    const q = await callApi(staff(), quotesSend, { id: draftQuote.id })
    expect((await messagesOf("quote-reminder")).filter((m) => m.key.startsWith(`quote-${q.id}`))).toHaveLength(0)
    await callApi(staff(), quotesRemind, { id: q.id })
    await callApi(staff(), quotesRemind, { id: q.id })
    expect((await messagesOf("quote-reminder")).filter((m) => m.key === `quote-${q.id}-2027-05-07`)).toHaveLength(1)
    expect((await eventKinds(q.id)).filter((k) => k === "quote.reminded")).toHaveLength(1)
    await callApi(staff(NEXT_DAY), quotesRemind, { id: q.id })
    expect((await messagesOf("quote-reminder")).filter((m) => m.key.startsWith(`quote-${q.id}`))).toHaveLength(2)
    const reminder = (await messagesOf("quote-reminder")).find((m) => m.key === `quote-${q.id}-2027-05-07`)!
    expect(reminder.subject).toMatch(/^Reminder: quote for Christmas lights at /)
  })
})

describe("quotes.revise", () => {
  it("replaces a Sent quote with a new Draft under a new number with the same lines, once, and the old link says so", async () => {
    const q = await sent(1200)
    const [a, b] = await Promise.all([callApi(staff(), quotesRevise, { id: q.id }), callApi(staff(), quotesRevise, { id: q.id })])
    expect(a.id).toBe(b.id)
    expect(a).toMatchObject({ state: "draft", replacesQuoteId: q.id, total: 1200 })
    expect(a.number).not.toBe(q.number)
    expect(a.lines).toEqual((await callApi(staff(), quotesGet, { id: q.id })).lines)
    const old = await callApi(staff(), quotesGet, { id: q.id })
    expect(old).toMatchObject({ state: "replaced", replacedByQuoteId: a.id })
    expect((await callApi(asLink(q.id), quotesView, { id: q.id })).status).toBe("replaced")
    await expect(callApi(asLink(q.id), quotesApprove, { id: q.id })).rejects.toMatchObject({ code: "conflict" })
    // a revision keeps the service of the quote it replaces
    await expect(callApi(staff(), quotesChangeService, { id: a.id, serviceName: "Other" })).rejects.toMatchObject({ code: "conflict" })
    expect(await eventKinds(q.id)).toContain("quote.revised")
  })
})

describe("quotes.archive", () => {
  it("archives a Draft, a Sent or a Declined quote with a reason, archives the request it came from with the same reason, and the old link says so", async () => {
    const id = await newRequest()
    const quote = await callApi(staff(), requestsSendQuote, { id })
    await callApi(staff(), quotesUpdateLines, { id: quote.id, lines: [{ name: "Lights", quantity: 1, unitPrice: 800, taxable: false }] })
    const out = await callApi(staff(), quotesSend, { id: quote.id })
    const archived = await callApi(staff(), quotesArchive, { id: out.id, reason: "no-answer" })
    expect(archived).toMatchObject({ state: "archived", archiveReason: "no-answer" })
    expect(await callApi(staff(), requestsGet, { id })).toMatchObject({ state: "archived", archiveReason: "no-answer" })
    // the request is back on the list, as archived
    expect((await callApi(staff(), requestsList, { state: "archived" })).data.some((r) => r.id === id)).toBe(true)
    expect((await callApi(asLink(out.id), quotesView, { id: out.id })).status).toBe("archived")
    expect(await callApi(staff(), quotesArchive, { id: out.id, reason: "spam" })).toMatchObject({ archiveReason: "no-answer" })
    expect(await eventKinds(out.id)).toContain("quote.archived")
  })

  it("refuses to archive an approved quote until its job is canceled, and the report still counts it as approved", async () => {
    const q = await sent()
    await callApi(asLink(q.id), quotesApprove, { id: q.id })
    await expect(callApi(staff(), quotesArchive, { id: q.id, reason: "spam" })).rejects.toMatchObject({ code: "conflict" })
    const [approved] = await db.select().from(s.quote).where(eq(s.quote.id, q.id))
    await callApi(staff(), jobsCancel, { id: approved!.jobId! })
    expect(await callApi(staff(), quotesArchive, { id: q.id, reason: "not-a-fit" })).toMatchObject({ state: "archived", archiveReason: "not-a-fit", jobId: approved!.jobId })
    const [row] = await db.select().from(s.quote).where(eq(s.quote.id, q.id))
    expect(quoteFacts({ quotes: [row!], requests: [] }).quotes).toMatchObject([{ number: row!.number, outcome: "approved" }])
  })
})

describe("every state refuses what the transition table does not allow", () => {
  it("answers conflict for each action in each state that may not take it", async () => {
    const approved = await sent()
    await callApi(asLink(approved.id), quotesApprove, { id: approved.id })
    const declined = await sent()
    await callApi(asLink(declined.id), quotesDecline, { id: declined.id })
    const replaced = await sent()
    await callApi(staff(), quotesRevise, { id: replaced.id })
    const archived = await callApi(staff(), quotesArchive, { id: (await draft()).id, reason: "duplicate" })
    const drafted = await draft()
    const waiting = await sent()
    const states = { draft: drafted.id, sent: waiting.id, approved: approved.id, declined: declined.id, replaced: replaced.id, archived: archived.id }
    const attempt: Record<QuoteAction, (id: string) => Promise<unknown>> = {
      edit: (id) => callApi(staff(), quotesUpdateLines, { id, lines: [{ name: "x", quantity: 1, unitPrice: 5, taxable: false }] }),
      send: (id) => callApi(staff(), quotesSend, { id }),
      remind: (id) => callApi(staff(), quotesRemind, { id }),
      revise: (id) => callApi(staff(), quotesRevise, { id }),
      approve: (id) => callApi(staff(), quotesMarkApproved, { id }),
      decline: (id) => callApi(asLink(id), quotesDecline, { id }),
      archive: (id) => callApi(staff(), quotesArchive, { id, reason: "spam" }),
    }
    for (const [state, id] of Object.entries(states)) {
      for (const action of QUOTE_ACTIONS) {
        const allowed = canQuote(state as never, action)
        // an archive of an archived quote and a decline of a declined one, and a markApproved of an approved one, repeat the same answer; skip the actions whose repeat is the same answer
        const repeats = (state === "archived" && action === "archive") || (state === "declined" && action === "decline") || (state === "approved" && action === "approve")
        if (allowed || repeats) continue
        await expect(attempt[action](id), `${action} on ${state}`).rejects.toMatchObject({ code: expect.stringMatching(/conflict|not_found/) })
      }
    }
    // the facts really read as those states
    const read = await Promise.all(Object.values(states).map((id) => callApi(staff(), quotesGet, { id })))
    expect(read.map((q) => q.state)).toEqual(["draft", "sent", "approved", "declined", "replaced", "archived"])
    expect(read.map((q) => quoteStateOf({ ...q, archivedAt: q.archivedAt }))).toEqual(read.map((q) => q.state))
  })
})

describe("the customer's own link", () => {
  it("shows the quote in customer words and nothing of the office", async () => {
    const q = await sent(1200)
    const view = await callApi(asLink(q.id), quotesView, { id: q.id })
    expect(view).toMatchObject({ number: q.number, firstName: "Andrea", serviceName: "Christmas lights", total: 1200, status: "open", decidedOn: null })
    expect(view.lines.map((l) => l.name)).toEqual(["Roofline lights", "Porch columns"])
    expect(Object.keys(view).sort()).toEqual(["address", "amount", "decidedOn", "deposit", "depositPaid", "depositPaymentId", "firstName", "id", "lines", "number", "receiptEmail", "serviceName", "status", "tax", "total"])
    // a quote with no deposit says so and names no address
    expect(view).toMatchObject({ deposit: null, depositPaid: false, depositPaymentId: null, receiptEmail: null })
    expect(JSON.stringify(view)).not.toMatch(/c100|createdBy|customerId|requestId/)
  })

  it("opens only its own quote, only the quote calls, and a key or a signed-in person never approves for the customer", async () => {
    const a = await sent()
    const b = await sent()
    await expect(callApi(asLink(a.id), quotesView, { id: b.id })).rejects.toMatchObject({ code: "forbidden" })
    await expect(callApi(asLink(a.id), quotesApprove, { id: b.id })).rejects.toMatchObject({ code: "forbidden" })
    await expect(callApi(asLink(a.id), quotesGet, { id: a.id })).rejects.toMatchObject({ code: "forbidden" })
    await expect(callApi(asLink(a.id), quotesList, {})).rejects.toMatchObject({ code: "forbidden" })
    await expect(callApi(asLink(a.id), requestsCreate, requestInput())).rejects.toMatchObject({ code: "forbidden" })
    await expect(callApi(visitor(), quotesView, { id: a.id })).rejects.toMatchObject({ code: "forbidden" })
    await expect(callApi(ctxFor(db, adminKey, NOW), quotesApprove, { id: a.id })).rejects.toMatchObject({ code: "forbidden" })
    await expect(callApi(asOwner(), quotesDecline, { id: a.id })).rejects.toMatchObject({ code: "forbidden" })
    expect((await callApi(staff(), quotesGet, { id: a.id })).state).toBe("sent")
  })
})

describe("approval", () => {
  it("makes the job with the quote's lines, once, sets the quote's dates and id, confirms to the customer, and tells the office with a Home row and an email, never a text", async () => {
    const q = await sent(1200)
    const jobsBefore = (await db.select().from(s.job)).length
    const view = await callApi(asLink(q.id), quotesApprove, { id: q.id })
    expect(view).toMatchObject({ status: "approved", decidedOn: "2027-05-07" })
    const after = await callApi(staff(), quotesGet, { id: q.id })
    expect(after).toMatchObject({ state: "approved", outcome: "approved", decidedBy: "customer", jobId: expect.any(String) })
    expect((await db.select().from(s.job)).length).toBe(jobsBefore + 1)
    const [job] = await db.select().from(s.job).where(eq(s.job.id, after.jobId!))
    expect(job).toMatchObject({ customerId: "c100", propertyId: q.propertyId, soldOn: "2027-05-07", quoteSentOn: "2027-05-07", quoteAcceptedOn: "2027-05-07", quoteId: q.id, source: "office" })
    const lines = await db.select().from(s.lineItem).where(eq(s.lineItem.jobId, job!.id))
    expect(lines.map((l) => [l.name, l.unitPrice, l.visitId])).toEqual(expect.arrayContaining([["Roofline lights", 900, null], ["Porch columns", 300, null]]))
    expect(lines).toHaveLength(2)
    expect(await eventKinds(job!.id)).toContain("job.sold")
    expect(await eventKinds(q.id)).toContain("quote.approved")
    // one confirmation to the customer
    const confirm = (await messagesOf("quote-approved")).filter((m) => m.key === `quote-approved-${q.id}`)
    expect(confirm).toHaveLength(1)
    expect(confirm[0]!.subject).toMatch(/^Approved: quote for Christmas lights at .+, \$1,200$/)
    // the Home row and the email to the office
    const [alert] = await db.select().from(s.adminAlert).where(eq(s.adminAlert.key, q.id))
    expect(alert).toMatchObject({ kind: "quote-decided", jobId: job!.id, message: "Andrea Dalton approved quote " + q.number + ", $1,200." })
    expect((await staffMail(`admin-alert:quote-approved:${q.id}`)).length).toBeGreaterThan(0)
    expect((await db.select().from(s.queueItem)).filter((x) => x.key.startsWith("staff-text:") && JSON.stringify(x.payload).includes(q.number))).toEqual([])
  })

  it("five taps at once, and a tap again afterwards, make one job and send one confirmation", async () => {
    const q = await sent(700)
    const jobsBefore = (await db.select().from(s.job)).length
    const results = await Promise.allSettled([1, 2, 3, 4, 5].map(() => callApi(asLink(q.id), quotesApprove, { id: q.id })))
    expect(results.every((r) => r.status === "fulfilled" || (r.status === "rejected" && (r.reason as { code?: string }).code === "conflict"))).toBe(true)
    expect(results.some((r) => r.status === "fulfilled")).toBe(true)
    await callApi(asLink(q.id), quotesApprove, { id: q.id })
    expect((await db.select().from(s.job)).length).toBe(jobsBefore + 1)
    expect((await db.select().from(s.job)).filter((j) => j.quoteId === q.id)).toHaveLength(1)
    expect((await messagesOf("quote-approved")).filter((m) => m.key === `quote-approved-${q.id}`)).toHaveLength(1)
    expect((await db.select().from(s.adminAlert)).filter((a) => a.key === q.id)).toHaveLength(1)
    const job = (await db.select().from(s.job).where(eq(s.job.quoteId, q.id)))[0]!
    expect(await db.select().from(s.lineItem).where(eq(s.lineItem.jobId, job.id))).toHaveLength(2)
  })

  it("a retry after the job failed to be made finishes it on the same id and does not duplicate the lines", async () => {
    const q = await sent(500)
    await callApi(asLink(q.id), quotesApprove, { id: q.id })
    const [approved] = await db.select().from(s.quote).where(eq(s.quote.id, q.id))
    // simulate a failure partway: the quote is approved and holds its job's id, but the job and its lines were never written
    await db.delete(s.lineItem).where(eq(s.lineItem.jobId, approved!.jobId!))
    await db.delete(s.event).where(eq(s.event.jobId, approved!.jobId!))
    await db.delete(s.job).where(eq(s.job.id, approved!.jobId!))
    await callApi(asLink(q.id), quotesApprove, { id: q.id })
    expect((await db.select().from(s.job).where(eq(s.job.id, approved!.jobId!)))).toHaveLength(1)
    expect((await db.select().from(s.lineItem).where(eq(s.lineItem.jobId, approved!.jobId!)))).toHaveLength(2)
  })

  it("an approval by the office after a call is the same approval, with no confirmation unless it chooses to tell, and no Home row", async () => {
    const q = await sent(600)
    const out = await callApi(staff(), quotesMarkApproved, { id: q.id })
    expect(out).toMatchObject({ state: "approved", decidedBy: owner.email, jobId: expect.any(String) })
    expect((await messagesOf("quote-approved")).some((m) => m.key === `quote-approved-${q.id}`)).toBe(false)
    expect((await db.select().from(s.adminAlert)).some((a) => a.key === q.id)).toBe(false)
    const told = await sent(650)
    await callApi(staff(), quotesMarkApproved, { id: told.id, tell: true })
    expect((await messagesOf("quote-approved")).filter((m) => m.key === `quote-approved-${told.id}`)).toHaveLength(1)
  })

  it("the confirmation texts when the customer has a mobile and goes by email while texts are paused", async () => {
    await db.update(s.customer).set({ phone: "+17205550188" }).where(eq(s.customer.id, "c100"))
    try {
      const a = await sent(400)
      await callApi(asLink(a.id), quotesApprove, { id: a.id })
      const text = (await messagesOf("quote-approved")).find((m) => m.key === `quote-approved-${a.id}`)!
      expect(text).toMatchObject({ channel: "sms", to: "+17205550188" })
      expect(text.body).toMatch(/^Hello from Trailhead Lawn & Irrigation\. You approved your quote for Christmas lights at .+, \$400\. Ryan sets the day and we text it to you\./)
      vi.stubEnv("TEXTS_PAUSED", "on")
      const b = await sent(450)
      await callApi(asLink(b.id), quotesApprove, { id: b.id })
      expect((await messagesOf("quote-approved")).find((m) => m.key === `quote-approved-${b.id}`)).toMatchObject({ channel: "email", to: "dana@example.com" })
    } finally {
      vi.unstubAllEnvs()
      vi.stubEnv("APP_URL", "https://site.test")
      vi.stubEnv("API_KEY_PEPPER", "test-pepper")
      await db.update(s.customer).set({ phone: null }).where(eq(s.customer.id, "c100"))
    }
  })

  it("the words say no job, line or stage, promise no time, and ask no question", async () => {
    const q = await sent(1200)
    await callApi(asLink(q.id), quotesApprove, { id: q.id })
    const mine = (await db.select().from(s.messageLog)).filter((m) => m.key.includes(q.id))
    expect(mine.length).toBeGreaterThanOrEqual(2)
    for (const m of mine) {
      const words = `${m.subject ?? ""}\n${m.body}`.replace(/https?:\/\/\S+/g, "")
      expect(words).not.toMatch(/\b(job|line item|stage|request)\b/i)
      expect(words).not.toMatch(/\?|!|—|free|guarantee|refund|within \d+|by tomorrow/i)
    }
  })
})

describe("declining", () => {
  it("makes no job, sends the customer nothing, tells the office with a Home row and an email, and cannot be approved afterwards", async () => {
    const q = await sent(1000)
    const jobsBefore = (await db.select().from(s.job)).length
    const messagesBefore = (await db.select().from(s.messageLog)).length
    expect(await callApi(asLink(q.id), quotesDecline, { id: q.id })).toMatchObject({ status: "declined", decidedOn: "2027-05-07" })
    await callApi(asLink(q.id), quotesDecline, { id: q.id })
    expect((await db.select().from(s.job)).length).toBe(jobsBefore)
    expect((await db.select().from(s.messageLog)).length).toBe(messagesBefore)
    const alerts = (await db.select().from(s.adminAlert)).filter((a) => a.key === q.id)
    expect(alerts).toHaveLength(1)
    expect(alerts[0]).toMatchObject({ kind: "quote-decided", jobId: null, message: expect.stringContaining("declined quote " + q.number) })
    expect((await staffMail(`admin-alert:quote-declined:${q.id}`)).length).toBeGreaterThan(0)
    await expect(callApi(asLink(q.id), quotesApprove, { id: q.id })).rejects.toMatchObject({ code: "conflict", message: "This quote was declined." })
    expect(await eventKinds(q.id)).toContain("quote.declined")
    // a declined quote can still be archived
    expect(await callApi(staff(), quotesArchive, { id: q.id, reason: "not-a-fit" })).toMatchObject({ state: "archived" })
  })
})

describe("a quote made from a job that was waiting for one", () => {
  it("copies the job, is made once, and approval sells that same job with the priced lines instead of making another", async () => {
    const job = await callApi(staff(), jobsCreate, { customerId: "c100", serviceKey: "lights", needsQuote: true, notes: "Two trees." })
    const quote = await callApi(staff(), quotesCreateFromJob, { jobId: job.id })
    expect(await callApi(staff(), quotesCreateFromJob, { jobId: job.id })).toMatchObject({ id: quote.id })
    expect(quote).toMatchObject({ state: "draft", jobId: job.id, customerId: "c100" })
    await callApi(staff(), quotesUpdateLines, { id: quote.id, lines: [{ name: "Lights", quantity: 1, unitPrice: 1500, taxable: false }] })
    await callApi(staff(), quotesSend, { id: quote.id })
    const jobsBefore = (await db.select().from(s.job)).length
    await callApi(asLink(quote.id), quotesApprove, { id: quote.id })
    await callApi(asLink(quote.id), quotesApprove, { id: quote.id })
    expect((await db.select().from(s.job)).length).toBe(jobsBefore)
    const [sold] = await db.select().from(s.job).where(eq(s.job.id, job.id))
    expect(sold).toMatchObject({ soldOn: "2027-05-07", quoteAcceptedOn: "2027-05-07", quoteId: quote.id })
    const live = (await db.select().from(s.lineItem).where(eq(s.lineItem.jobId, job.id))).filter((l) => !l.cancelledAt)
    expect(live.map((l) => [l.name, l.unitPrice])).toEqual([["Lights", 1500]])
    await expect(callApi(staff(), quotesCreateFromJob, { jobId: job.id })).resolves.toMatchObject({ id: quote.id })
  })

  it("carries the quote's lines on the job's one visit, so the visit shows the price, Done and How is this paid? offer the quote total, and paying settles the job", async () => {
    const job = await callApi(staff(), jobsCreate, { customerId: "c100", serviceKey: "lights", needsQuote: true })
    const added = await callApi(staff(), visitsCreate, { jobId: job.id, serviceKey: "repair", scheduledOn: "2027-05-07" })
    const visitId = added.id
    const quote = await callApi(staff(), quotesCreateFromJob, { jobId: job.id })
    await callApi(staff(), quotesUpdateLines, { id: quote.id, lines: [{ name: "Roofline lights", quantity: 1, unitPrice: 1500, taxable: false }, { name: "Porch columns", quantity: 1, unitPrice: 300, taxable: false }] })
    await callApi(staff(), quotesSend, { id: quote.id })
    await callApi(asLink(quote.id), quotesApprove, { id: quote.id })
    const live = (await db.select().from(s.lineItem).where(eq(s.lineItem.jobId, job.id))).filter((l) => !l.cancelledAt)
    expect(live.map((l) => [l.name, l.unitPrice, l.visitId]).sort()).toEqual([["Porch columns", 300, visitId], ["Roofline lights", 1500, visitId]])
    const shown = await callApi(staff(), visitsGet, { id: visitId })
    expect(shown.amount).toBe(1800)
    expect(shown.lineItems.filter((l) => !l.cancelledAt).map((l) => l.name).sort()).toEqual(["Porch columns", "Roofline lights"])
    const done = await callApi(staff(), visitsMarkClosed, { id: visitId })
    expect(done).toMatchObject({ status: "completed", amount: 1800 })
    // "How is this paid?" offers what is unpaid on the visit: the quote total, not the repair's own price
    await expect(callApi(staff(), paymentsRecord, { jobId: job.id, visitId, amount: 1801, method: "cash" })).rejects.toMatchObject({ code: expect.any(String) })
    await callApi(staff(), paymentsRecord, { jobId: job.id, visitId, amount: 1800, method: "check", reference: "2210" })
    const paid = await callApi(staff(), visitsGet, { id: visitId })
    expect(paid).toMatchObject({ amount: 1800, chargedAt: expect.any(String) })
  })

  it("refuses a job that was already sold", async () => {
    const sold = await callApi(staff(), jobsCreate, { customerId: "c100", serviceKey: "repair" })
    await expect(callApi(staff(), quotesCreateFromJob, { jobId: sold.id })).rejects.toMatchObject({ code: "conflict" })
  })
})

describe("search and lists", () => {
  it("finds a quote by its number, with or without the prefix, by its customer and its street", async () => {
    const q = await sent(1100)
    const short = q.number.slice(-4)
    for (const term of [q.number, short, q.number.toLowerCase(), "andrea", "christmas"]) expect((await callApi(staff(), quotesList, { search: term })).data.some((x) => x.id === q.id), term).toBe(true)
    const row = (await callApi(staff(), quotesList, { search: q.number })).data[0]!
    expect(row).toMatchObject({ customerName: "Andrea Dalton", state: "sent", total: 1100 })
    expect((await callApi(staff(), quotesList, { state: "draft", search: q.number })).data).toEqual([])
    expect((await callApi(staff(), quotesList, { customerId: "c100", state: "sent" })).data.every((x) => x.state === "sent")).toBe(true)
  })
})

describe("a tech", () => {
  it("makes a quote for a customer they see, sees only the quotes they made, and owns the job its approval makes", async () => {
    // a customer the tech added themselves is theirs (and so is the yard)
    const mine = await callApi(ctxFor(db, tech, NOW), customersCreate, { firstName: "Terry", lastName: "Techmade", email: "terry.techmade@example.com" })
    await db.insert(s.property).values({ organizationId: ORG, customerId: mine.id, address: "8 Tech Way", town: "Erie" })
    const officeQuote = await sent(2000)
    const q = await callApi(ctxFor(db, tech, NOW), quotesCreate, { customerId: mine.id, serviceName: "Aeration" })
    expect(q).toMatchObject({ createdBy: tech.email, state: "draft" })
    // office quotes and colleagues' are not found; a customer the tech does not see cannot be quoted
    await expect(callApi(ctxFor(db, tech, NOW), quotesGet, { id: officeQuote.id })).rejects.toMatchObject({ code: "not_found" })
    await expect(callApi(ctxFor(db, tech, NOW), quotesCreate, { customerId: "c100", serviceName: "x" })).rejects.toMatchObject({ code: "not_found" })
    const listed = (await callApi(ctxFor(db, tech, NOW), quotesList, {})).data
    expect(listed.map((x) => x.id)).toEqual([q.id])
    expect((await callApi(ctxFor(db, tech, NOW), quotesList, { search: officeQuote.number })).data).toEqual([])
    // they price and send it, the customer approves, and the job is theirs to see
    await callApi(ctxFor(db, tech, NOW), quotesUpdateLines, { id: q.id, lines: [{ name: "Aeration", quantity: 1, unitPrice: 180, taxable: false }] })
    await callApi(ctxFor(db, tech, NOW), quotesSend, { id: q.id })
    const view = await callApi(asLink(q.id), quotesApprove, { id: q.id })
    expect(view.status).toBe("approved")
    const approved = await callApi(staff(), quotesGet, { id: q.id })
    await expect(callApi(ctxFor(db, tech, NOW), eventsList, { jobId: approved.jobId! })).resolves.toBeDefined()
    // markApproved and a job made from an old waiting job are the office's
    await expect(callApi(ctxFor(db, tech, NOW), quotesMarkApproved, { id: q.id })).rejects.toMatchObject({ code: "forbidden" })
  })
})

describe("a quote for a customer's second property", () => {
  it("from the request to the job with no visit yet: the job is at the quote's property, on its row and on the Jobs list and page", async () => {
    const mine = await callApi(staff(), customersCreate, { firstName: "Nora", lastName: "Pell", email: "nora.two@example.com", property: { address: "480 First Home St", town: "Erie" } })
    const request = await newRequest({ email: "nora.two@example.com", street: "675 Second Home St", town: "Lafayette", zip: "80026" })
    const made = await callApi(staff(), requestsSendQuote, { id: request })
    const quote = (await db.select().from(s.quote).where(eq(s.quote.requestId, request)))[0]!
    expect(quote.customerId).toBe(mine.id)
    expect(made).toBeDefined()
    await callApi(staff(), quotesUpdateLines, { id: quote.id, lines: [{ name: "Installation", quantity: 1, unitPrice: 4000, taxable: false }] })
    await callApi(staff(), quotesSend, { id: quote.id })
    await callApi(asLink(quote.id), quotesApprove, { id: quote.id })
    const [job] = await db.select().from(s.job).where(eq(s.job.quoteId, quote.id))
    expect(job!.propertyId).toBe(quote.propertyId)
    const data = await getLiveAdminData(staff())
    const place = () => jobRows(data, NOW).find((r) => r.id === job!.id)!.property
    expect(data.visits.some((v) => v.jobId === job!.id)).toBe(false)
    expect(place()).toBe("675 Second Home St, Lafayette")
    expect(propertyOfJob(jobFacts(data, job!.id, NOW)!).id).toBe(quote.propertyId)
    // the visit added later is there too
    const visit = await callApi(staff(), visitsCreate, { jobId: job!.id, kind: "install" })
    expect((await db.select().from(s.visit).where(eq(s.visit.id, visit.id)))[0]!.propertyId).toBe(quote.propertyId)
  })
})

describe("the whole walk, request to job", () => {
  it("a request is saved, becomes a priced quote that is sent, opened by its signed link and approved, and the job exists", async () => {
    const id = await newRequest({ email: "walk.through@example.com", street: "12 Walk Way", serviceName: "Christmas lights" })
    // Home shows the request until someone acts on it
    expect((await getLiveAdminData(staff())).attention.some((a) => a.kind === "quote-request" && a.key === id && a.message === "New request from Rosa Delgado, Christmas lights, Louisville.")).toBe(true)
    const quote = await callApi(staff(), requestsSendQuote, { id })
    expect((await getLiveAdminData(staff())).attention.some((a) => a.kind === "quote-request" && a.key === id)).toBe(false)
    const priced = await callApi(staff(), quotesUpdateLines, { id: quote.id, lines: [{ name: "Roofline lights", quantity: 1, unitPrice: 1200, taxable: false }] })
    const out = await callApi(staff(), quotesSend, { id: priced.id })
    const token = new URL(out.quoteUrl!).searchParams.get("token")
    expect(verifyToken("quote-view", out.id, token)).toBe(true)
    const link = asLink(out.id)
    const view = await callApi(link, quotesView, { id: out.id })
    expect(view).toMatchObject({ firstName: "Rosa", total: 1200, status: "open", address: "12 Walk Way" })
    await callApi(link, quotesApprove, { id: out.id })
    // Home tells the office, with the job the approval made
    const row = (await getLiveAdminData(staff())).attention.find((a) => a.kind === "quote-decided" && a.key === out.id)
    expect(row).toMatchObject({ message: expect.stringContaining("approved quote " + out.number), jobId: expect.any(String) })
    const done = await callApi(staff(), quotesGet, { id: out.id })
    const [job] = await db.select().from(s.job).where(eq(s.job.id, done.jobId!))
    expect(job).toMatchObject({ customerId: quote.customerId, quoteId: out.id, soldOn: "2027-05-07" })
    expect((await db.select().from(s.lineItem).where(eq(s.lineItem.jobId, job!.id))).map((l) => l.unitPrice)).toEqual([1200])
  })
})
