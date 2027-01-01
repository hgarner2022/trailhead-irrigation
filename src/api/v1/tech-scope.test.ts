// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { and, asc, eq, inArray, ne } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { choose, model, play, pretendFetch } from "@/lib/jev/pretend-model"
import { stubStripe } from "@/lib/stripe/test-stripe"

// Nothing here reaches the real photo store or Stripe.
const blob = vi.hoisted(() => ({ files: new Map<string, { size: number; contentType: string }>() }))
vi.mock("@vercel/blob", () => ({
  head: async (key: string) => {
    const f = blob.files.get(key)
    if (!f) throw new Error("not found")
    return { size: f.size, contentType: f.contentType }
  },
  del: async (key: string) => { blob.files.delete(key) },
  get: async () => null,
}))
const { getStripe } = vi.hoisted(() => ({ getStripe: vi.fn() }))
vi.mock("@/lib/stripe/client", async (original) => ({ ...(await original<typeof import("@/lib/stripe/client")>()), getStripe }))

import { callApi } from "../core/call"
import type { AnyHandler } from "../core/handler"
import { adminKey, apiDb, ctxFor, key, mentions, ORG, owner, readKey, tech, writeKey } from "../test-helpers"
import { handlers } from "./index"
import { customersCreate, customersGet, customersList, customersUpdate, consentsList, consentsRecord } from "./customers/handlers"
import { eventsList, eventsNote } from "./events/handlers"
import { invoicesCancel, invoicesGet, invoicesList, invoicesRemind, invoicesSend } from "./invoices/handlers"
import { jobsCancel } from "./jobs/cancel"
import { jobsCreate } from "./jobs/handlers"
import { linesAdd, linesCancel, linesUpdate } from "./lines/handlers"
import { messagesList, messagesSend } from "./messages/handlers"
import { passesCancel, passesGet, passesList, passesSkipVisit, passesUpdatePreference } from "./passes/handlers"
import { passesSell } from "./passes/sell"
import { paymentsList, paymentsRecord, paymentsRefund } from "./payments/handlers"
import { peopleList, peopleUpdate } from "./people/handlers"
import { checklistList, checklistUpdate } from "./checklist/handlers"
import { photosAdd, photosList, photosRemove, photosUpdate } from "./photos/handlers"
import { jobsGet } from "./portal/jobs"
import { paymentsReceipt } from "./portal/receipt"
import { propertiesUpdate } from "./properties/handlers"
import { jevPickDays, jevPickTime } from "./jev/handlers"
import { scheduleDay, scheduleOfferDays, scheduleSlots, scheduleWeek } from "./schedule/handlers"
import { settingsChangesList, settingsGet, settingsUpdate } from "./settings/handlers"
import { visitsConfirm, visitsGet, visitsList, visitsMove, visitsStretch } from "./visits/handlers"
import { visitsMarkClosed } from "./visits/money"
import { visitsCancel, visitsCreate, visitsMarkNotDone, visitsUpdate } from "./visits/office"
import { getLiveAdminData } from "@/lib/admin/live"
import { refreshDelivery } from "@/lib/messaging/delivery-refresh"
import { inScope, loadVisibleScope } from "./visible"

// The decided rule (Hannah, Dec 1 2026; docs/ROLES.md, docs/plans/2026-12-02-tech-scope.md): a tech does every action an admin does, but only
// on the records they see: their own visits, those visits' jobs, customers and properties, and what they made themselves. Another person's
// record answers not found for a read AND for a write; Settings, People, API keys, Reports and the office's own tools are refused. An admin
// (a legacy owner too) and every API key are unchanged.

let db: TestDb
let mine: typeof s.visit.$inferSelect
let theirs: typeof s.visit.$inferSelect
const ME = "person_tech_a"
const THEM = "person_tech_b"
const tech2 = { ...tech, id: "u-tech2", email: "tech2@example.com" }
const legacyOwner = { ...owner, id: "u-legacy", email: "ryan-legacy@example.com", role: "owner" as const }
const NOW = "2027-04-20T15:00:00Z"
const TODAY = "2027-04-20"
const as = (p: Parameters<typeof ctxFor>[1]) => ctxFor(db, p, NOW)
const call = <H extends AnyHandler>(p: Parameters<typeof ctxFor>[1], h: H, input: unknown) => callApi(as(p), h as never, input) as Promise<any> // eslint-disable-line @typescript-eslint/no-explicit-any
const notFound = { code: "not_found", status: 404 }
const forbidden = { code: "forbidden", status: 403 }

/** What is theirs: every id a tech might name to reach a colleague's record. */
let f: { visit: string; job: string; customer: string; property: string; invoice: string; payment: string; line: string; photo: string; checklistItem: string; quote: string; person: string; timeOff: string; pass: string; legacyPass: string | null }
let myPay: string
let serviceKey: string
// A person's row is dated before every moment these tests act at (the test clock is April 2027): "what a tech made" counts only the events from the day their row began, and a row
// stamped with the real date would begin after them once the real date passes April 2027.
const JOINED = new Date("2026-01-01T00:00:00Z")
const SECRET = { email: "foreign-secret@example.com", lastName: "Zzyzxfamily", address: "777 Hidden Ln", gate: "9999-GATE", phone: "+13035550199" }

beforeAll(async () => {
  vi.stubEnv("APP_URL", "https://site.test")
  db = await apiDb()
  await db.insert(s.person).values([
    { id: ME, organizationId: ORG, name: "Tess Tech", initials: "TT", email: tech.email, role: "tech", truck: "Truck 9", createdAt: JOINED },
    { id: THEM, organizationId: ORG, name: "Uma Tech", initials: "UT", email: tech2.email, role: "tech", truck: "Truck 8", createdAt: JOINED },
    // every signed-in person is re-read from `person` on each call: the legacy owner's stored role is still `owner`
    { id: "person_legacy", organizationId: ORG, name: "Ryan Legacy", initials: "RL", email: legacyOwner.email, role: "owner", createdAt: JOINED },
  ])
  // two spring turn-ons of two customers (April 20 is inside the turn-on window, so each can be placed on it)
  const [a] = await db.select().from(s.visit).where(eq(s.visit.kind, "turn-on")).orderBy(asc(s.visit.id)).limit(1)
  const [b] = await db.select().from(s.visit).where(and(eq(s.visit.kind, "turn-on"), ne(s.visit.customerId, a!.customerId), ne(s.visit.jobId, a!.jobId))).orderBy(asc(s.visit.id)).limit(1)
  // every other visit of both jobs is nobody's, so each tech has exactly one visit
  await db.update(s.visit).set({ personId: null }).where(inArray(s.visit.jobId, [a!.jobId, b!.jobId]))
  await db.update(s.visit).set({ personId: ME, status: "scheduled", scheduledOn: TODAY }).where(eq(s.visit.id, a!.id))
  await db.update(s.visit).set({ personId: THEM, status: "scheduled", scheduledOn: TODAY }).where(eq(s.visit.id, b!.id))
  await db.update(s.property).set({ gateCode: "4471", accessNote: "Side gate" }).where(eq(s.property.id, a!.propertyId))
  await db.update(s.property).set({ gateCode: SECRET.gate, accessNote: "Back gate", contactPhone: SECRET.phone, address: SECRET.address }).where(eq(s.property.id, b!.propertyId))
  await db.update(s.customer).set({ email: SECRET.email, lastName: SECRET.lastName }).where(eq(s.customer.id, b!.customerId))
  await db.update(s.customer).set({ email: "mine@example.com", phone: "+13035550111" }).where(eq(s.customer.id, a!.customerId))
  mine = (await db.select().from(s.visit).where(eq(s.visit.id, a!.id)))[0]!
  theirs = (await db.select().from(s.visit).where(eq(s.visit.id, b!.id)))[0]!
  const [bill] = await db.insert(s.invoice).values({ organizationId: ORG, jobId: theirs.jobId, customerId: theirs.customerId, number: "INV-2027-0901", lines: [], amount: 95, total: 95, sentOn: TODAY, dueOn: "2027-05-01" }).returning()
  const pays = await db.insert(s.charge).values([
    { organizationId: ORG, jobId: mine.jobId, visitId: mine.id, customerId: mine.customerId, amount: 10, attempt: 9, status: "succeeded", method: "cash", paidOn: TODAY },
    { organizationId: ORG, jobId: theirs.jobId, visitId: theirs.id, customerId: theirs.customerId, amount: 20, attempt: 9, status: "succeeded", method: "cash", paidOn: TODAY },
  ]).returning()
  myPay = pays[0]!.id
  const [line] = await db.select().from(s.lineItem).where(eq(s.lineItem.jobId, theirs.jobId)).limit(1)
  const [photo] = await db.insert(s.photo).values({ organizationId: ORG, visitId: theirs.id, jobId: theirs.jobId, customerId: theirs.customerId, blobKey: `photos/${theirs.id}/theirs.png`, contentType: "image/png", bytes: 10, addedBy: tech2.email }).returning()
  const [theirItem] = await db.insert(s.checklistItem).values({ organizationId: ORG, visitId: theirs.id, label: "Colleague's step", position: 0, note: "Uma's private note" }).returning()
  await db.insert(s.messageLog).values({ organizationId: ORG, customerId: theirs.customerId, visitId: theirs.id, channel: "sms", kind: "note", key: "theirs-1", to: SECRET.phone, body: "For Uma's customer only", status: "sent" })
  // a quote the colleague made for their own customer: a tech sees only the quotes they made (decision 8, Dec 8 2026)
  const [theirQuote] = await db.insert(s.quote).values({ organizationId: ORG, customerId: theirs.customerId, propertyId: theirs.propertyId, number: "Q-2027-0901", createdBy: tech2.email, serviceName: "Christmas lights", lines: [], createdOn: TODAY }).returning()
  const [theirJob] = await db.select().from(s.job).where(eq(s.job.id, theirs.jobId))
  const [service] = await db.select().from(s.service).where(and(eq(s.service.organizationId, ORG), eq(s.service.kind, "repair"), eq(s.service.active, true))).limit(1)
  serviceKey = service!.key
  const [theirOff] = await db.insert(s.timeOff).values({ organizationId: ORG, personId: THEM, fromDay: TODAY, toDay: TODAY, note: "Uma's dentist", createdBy: tech2.email }).returning()
  f = { timeOff: theirOff!.id, visit: theirs.id, job: theirs.jobId, customer: theirs.customerId, property: theirs.propertyId, invoice: bill!.id, payment: pays[1]!.id, line: line!.id, photo: photo!.id, checklistItem: theirItem!.id, quote: theirQuote!.id, person: THEM, pass: theirs.jobId, legacyPass: theirJob!.legacyPassId }
})
afterAll(() => db.close())
beforeEach(() => {
  vi.stubEnv("BLOB_READ_WRITE_TOKEN", "test-token")
  getStripe.mockReturnValue(stubStripe().stripe)
})

/** Everything a tech must not be able to change: the colleague's records, the tech's own visit's assignee, and the organization's own tables. */
async function fingerprint() {
  const byCustomer = <T extends { customerId: unknown }>(table: T) => eq(table.customerId as never, f.customer)
  const rows = await Promise.all([
    db.select().from(s.customer).where(eq(s.customer.id, f.customer)),
    db.select().from(s.property).where(byCustomer(s.property)).orderBy(asc(s.property.id)),
    db.select().from(s.job).where(byCustomer(s.job)).orderBy(asc(s.job.id)),
    db.select().from(s.visit).where(byCustomer(s.visit)).orderBy(asc(s.visit.id)),
    db.select().from(s.lineItem).where(eq(s.lineItem.jobId, f.job)).orderBy(asc(s.lineItem.id)),
    db.select().from(s.charge).where(byCustomer(s.charge)).orderBy(asc(s.charge.id)),
    db.select().from(s.invoice).where(byCustomer(s.invoice)).orderBy(asc(s.invoice.id)),
    db.select().from(s.photo).where(byCustomer(s.photo)).orderBy(asc(s.photo.id)),
    db.select().from(s.checklistItem).where(eq(s.checklistItem.visitId, f.visit)).orderBy(asc(s.checklistItem.id)),
    db.select().from(s.quote).orderBy(asc(s.quote.id)),
    db.select().from(s.request).orderBy(asc(s.request.id)),
    db.select().from(s.consent).where(byCustomer(s.consent)).orderBy(asc(s.consent.id)),
    db.select({ id: s.event.id }).from(s.event).where(byCustomer(s.event)).orderBy(asc(s.event.id)),
    db.select().from(s.messageLog).where(byCustomer(s.messageLog)).orderBy(asc(s.messageLog.id)),
    db.select({ id: s.visit.id, personId: s.visit.personId, scheduledOn: s.visit.scheduledOn }).from(s.visit).where(eq(s.visit.id, mine.id)),
    db.select().from(s.person).orderBy(asc(s.person.id)),
    db.select().from(s.service).orderBy(asc(s.service.id)),
    db.select().from(s.area).orderBy(asc(s.area.id)),
    db.select().from(s.organization),
    db.select().from(s.apiKey),
    db.select().from(s.webhookEndpoint),
    db.select().from(s.settingsChange),
    db.select().from(s.adminAlert).orderBy(asc(s.adminAlert.kind), asc(s.adminAlert.key)),
    db.select().from(s.scheduleRun),
  ])
  return JSON.stringify(rows)
}

/** The words and ids that are the colleague's: none may appear in anything a tech is answered. */
const markers = () => [
  f.visit, f.job, f.customer, f.property, f.invoice, f.payment, f.line, f.photo, f.checklistItem, f.timeOff, "Uma's private note", "Uma's dentist", SECRET.email, SECRET.lastName, SECRET.address, SECRET.gate, SECRET.phone, tech2.email,
  // a colleague is never named, not even as someone free on a day (`schedule.slots`, `schedule.offerDays` answer a tech with their own starts)
  THEM, "Uma Tech",
]

describe("the gate", () => {
  it("every registered handler says what a tech may do: none is left to its scope alone", () => {
    expect(handlers.filter((h) => h.tech === undefined).map((h) => h.name)).toEqual([])
  })

  it("keeps the admin-only calls closed to a tech, whatever scope they carry", async () => {
    const adminOnly = [
      "settings.update", "settings.changes.list", "reports.revenue", "reports.productsAndServices", "reports.quotes", "reports.seasonPass", "reports.efficiency", "people.create", "people.update", "people.deactivate", "services.create", "services.update", "services.deactivate", "services.delete",
      "apiKeys.list", "apiKeys.create", "apiKeys.revoke", "webhooks.list", "webhooks.create", "webhooks.delete", "webhooks.test", "mirror.upsert", "schedule.hold", "schedule.timeOff.decide",
      "areas.create", "areas.update", "areas.delete", "customers.delete", "organization.get", "alerts.dismiss", "photos.update", "passes.create", "passes.activate", "passes.consent",
      "bookings.create", "bookings.createPass", "bookings.passDays", "bookings.cardSession", "bookings.cardSaved", "bookings.cancel", "properties.create", "properties.atAddress", "bookings.addPhoto", "bookings.knownAddress", "bookings.knownEmail", "requests.photos", "requests.addPhoto", "requests.create", "requests.list", "requests.get", "requests.markSeen", "requests.sendQuote", "requests.createJob", "requests.archive", "requests.delete", "quotes.delete", "quotes.createFromJob", "quotes.markApproved", "quotes.view", "quotes.approve", "quotes.decline", "quotes.startDeposit", "quotes.finishDeposit", "conversations.markRead", "conversations.markUnread", "visits.linkRequest", "visits.cancelSelf", "consent.setEmailMarketing", "consent.unsubscribe", "customers.me", "customers.updateSelf", "customers.startCardUpdate", "invoices.payWithSavedCard", "properties.updateSelf", "customers.archive", "customers.unarchive", "customers.setDoNotService", "customers.setContactBy", "customers.setEmailMarketing", "customers.consents.record",
    ]
    expect(handlers.filter((h) => h.tech === "deny").map((h) => h.name).sort()).toEqual([...adminOnly].sort())
    for (const h of handlers.filter((x) => x.tech === "deny")) await expect(call(tech, h, {}), h.name).rejects.toMatchObject(forbidden)
  })

  it("the central check is what refuses: a handler that does no checking of its own still answers not found for a colleague's record", async () => {
    const { defineHandler } = await import("../core/handler")
    const { z } = await import("zod")
    // a handler that hands back whatever visit it is asked for, with no check in it at all
    const raw = (tech: "filtered" | { refs: (i: { id: string }) => [["visit", string]] }) =>
      defineHandler({ name: "test.raw", tech, method: "GET", path: "/raw/{id}", scope: "read", summary: "No check of its own", input: z.object({ id: z.string() }), output: z.object({ customerId: z.string() }), async run(ctx, input) { const [v] = await ctx.db.select().from(s.visit).where(eq(s.visit.id, input.id)); return { customerId: v!.customerId } } })
    const checked = raw({ refs: (i) => [["visit", i.id]] })
    // with the record named in its policy, `callApi` refuses before the handler runs (this fails if `assertTechRefs` is stubbed out or skipped)
    await expect(call(tech, checked, { id: f.visit })).rejects.toMatchObject(notFound)
    expect(await call(tech, checked, { id: mine.id })).toEqual({ customerId: mine.customerId })
    expect(await call(owner, checked, { id: f.visit })).toEqual({ customerId: f.customer })
    // the same handler without the policy naming the record leaks: the policy is the lock, which is why every handler must declare one
    expect(await call(tech, raw("filtered"), { id: f.visit })).toEqual({ customerId: f.customer })
  })

  it("a handler with no policy is closed to a tech and open to an admin as before", async () => {
    const { defineHandler } = await import("../core/handler")
    const { z } = await import("zod")
    const bare = defineHandler({ name: "test.bare", method: "POST", path: "/bare", scope: "read", summary: "No policy", input: z.object({}), output: z.object({ ok: z.boolean() }), async run() { return { ok: true } } })
    await expect(call(tech, bare, {})).rejects.toMatchObject(forbidden)
    await expect(call(owner, bare, {})).resolves.toEqual({ ok: true })
    await expect(call(readKey, bare, {})).resolves.toEqual({ ok: true })
  })
})

describe("a tech on their own records does what an admin does", () => {
  it("reads and edits their customer and its property, with the contact details", async () => {
    const c = await call(tech, customersGet, { id: mine.customerId })
    expect(c).toMatchObject({ id: mine.customerId, email: "mine@example.com" })
    expect(c.properties[0]).toMatchObject({ gateCode: "4471" })
    expect((await call(tech, customersUpdate, { id: mine.customerId, phone: "+13035550122" })).phone).toBeTruthy()
    expect((await call(tech, propertiesUpdate, { id: mine.propertyId, gateCode: "5582" })).gateCode).toBe("5582")
    // the yard is theirs to edit, the address is the office's to correct
    await expect(call(tech, propertiesUpdate, { id: mine.propertyId, address: "1 Other St" })).rejects.toMatchObject(forbidden)
    await expect(call(tech, consentsRecord, { id: mine.customerId, marketingOptIn: false, marketingChannels: [], source: "admin" })).rejects.toMatchObject(forbidden)
    expect((await call(tech, consentsList, { id: mine.customerId })).data.length).toBeGreaterThan(0)
    expect((await call(tech, customersList, { limit: 100 })).data.map((x: { id: string }) => x.id)).toEqual([mine.customerId])
  })

  it("edits, moves, confirms and notes their visit, and only onto their own day", async () => {
    expect((await call(tech, visitsStretch, { id: mine.id, durationMinutes: 90 })).durationMinutes).toBe(90)
    expect((await call(tech, visitsUpdate, { id: mine.id, notes: "Valve box by the fence" })).notes).toBe("Valve box by the fence")
    expect((await call(tech, visitsConfirm, { id: mine.id })).id).toBe(mine.id)
    expect((await call(tech, eventsNote, { about: "visit", aboutId: mine.id, text: "Left a tag" })).kind).toBe("note")
    expect((await call(tech, eventsList, { visitId: mine.id, limit: 100 })).data.length).toBeGreaterThan(0)
    const moved = await call(tech, visitsMove, { id: mine.id, personId: ME, scheduledOn: TODAY, notify: false, confirm: true })
    expect(moved).toMatchObject({ id: mine.id, personId: ME, scheduledOn: TODAY })
    await expect(call(tech, visitsMove, { id: mine.id, personId: THEM, scheduledOn: TODAY, notify: false })).rejects.toMatchObject(notFound)
    await expect(call(tech, visitsUpdate, { id: mine.id, personId: THEM })).rejects.toMatchObject(notFound)
    expect((await call(tech, scheduleWeek, { from: TODAY })).people.map((p: { id: string }) => p.id)).toEqual([ME])
    expect((await call(tech, scheduleDay, { day: TODAY, personId: ME })).stops.map((x: { visitId: string }) => x.visitId)).toEqual([mine.id])
    expect((await call(tech, peopleList, {})).data.map((p: { id: string }) => p.id)).toEqual([ME])
  })

  it("takes the money and gives it back: records a payment, reads its receipt, refunds it", async () => {
    await call(tech, visitsMarkClosed, { id: mine.id })
    const paid = await call(tech, paymentsRecord, { jobId: mine.jobId, visitId: mine.id, amount: 5, method: "cash" }).catch((e: { code: string }) => e)
    // the fixture visit may already be paid in full by the seeded row: either way it is never refused as someone else's
    expect(["forbidden", "not_found"]).not.toContain(paid.code)
    expect((await call(tech, paymentsList, { jobId: mine.jobId })).data.map((p: { id: string }) => p.id)).toContain(myPay)
    expect((await call(tech, paymentsReceipt, { id: myPay })).id).toBe(myPay)
    // a refund is `admin` for a key; a tech refunds a payment of their own visit
    const refund = await call(tech, paymentsRefund, { paymentId: myPay, reason: "Charged twice" })
    expect(refund).toMatchObject({ amount: -10, refundsPaymentId: myPay })
    await db.update(s.visit).set({ status: "scheduled", completedOn: null }).where(eq(s.visit.id, mine.id))
  })

  it("reads their pass and changes it, texts their customer and adds a photo", async () => {
    const [job] = await db.select().from(s.job).where(eq(s.job.id, mine.jobId))
    if (job!.season !== null) {
      expect((await call(tech, passesGet, { id: mine.jobId })).id).toBe(mine.jobId)
      expect((await call(tech, passesList, { limit: 100 })).data.map((p: { id: string }) => p.id)).toEqual([mine.jobId])
      const changed = await call(tech, passesUpdatePreference, { id: mine.jobId, kind: "blowout", preference: "later" }).catch((e: { code: string }) => e)
      expect(["forbidden", "not_found"]).not.toContain(changed.code)
    }
    const text = await call(tech, messagesSend, { customerId: mine.customerId, kind: "note", text: "Running ten minutes late", visitId: mine.id }).catch((e: { code: string }) => e)
    expect(["forbidden", "not_found"]).not.toContain(text.code)
    expect((await call(tech, messagesList, { visitId: mine.id, limit: 100 })).data.every((m: { visitId: string }) => m.visitId === mine.id)).toBe(true)
    const blobKey = `photos/${mine.id}/own.png`
    blob.files.set(blobKey, { size: 1000, contentType: "image/png" })
    const photo = await call(tech, photosAdd, { id: mine.id, blobKey })
    // the checklist of their own visit is theirs; a colleague's item is not found
    const own = (await call(tech, checklistList, { id: mine.id })).data
    if (own.length > 0) expect((await call(tech, checklistUpdate, { id: own[0].id, done: true })).done).toBe(true)
    expect((await call(tech, photosList, { id: mine.id })).data.map((p: { id: string }) => p.id)).toContain(photo.id)
    // showing a photo to the customer stays the office's (src/api/v1/photos/access.ts)
    await expect(call(tech, photosUpdate, { id: photo.id, shownToCustomer: true })).rejects.toMatchObject(forbidden)
    expect(await call(tech, photosRemove, { id: photo.id })).toEqual({ id: photo.id, removed: true })
  })
})

describe("what a tech makes is theirs to see", () => {
  it("adds a customer and then reads, lists and edits them; the other tech does not", async () => {
    const made = await call(tech, customersCreate, { firstName: "Nora", lastName: "Newcomer", email: "nora@example.com", property: { address: "12 Fresh St", town: "Erie" } })
    expect(made).toMatchObject({ firstName: "Nora", email: "nora@example.com" })
    // a new call reads the scope fresh, from the creation event that names the tech
    expect((await call(tech, customersGet, { id: made.id })).properties).toHaveLength(1)
    expect((await call(tech, customersList, { limit: 100 })).data.map((x: { id: string }) => x.id)).toContain(made.id)
    expect((await call(tech, customersUpdate, { id: made.id, phone: "+13035550133" })).id).toBe(made.id)
    expect((await call(tech, propertiesUpdate, { id: made.properties[0].id, zones: 7 })).zones).toBe(7)
    await expect(call(tech2, customersGet, { id: made.id })).rejects.toMatchObject(notFound)
    await expect(call(tech2, customersUpdate, { id: made.id, firstName: "Mine now" })).rejects.toMatchObject(notFound)
    expect((await call(owner, customersGet, { id: made.id })).id).toBe(made.id)
  })

  it("books a job for a customer they see, prices it with lines, and cancels it", async () => {
    const job = await call(tech, jobsCreate, { customerId: mine.customerId, serviceKey })
    expect(job).toMatchObject({ customerId: mine.customerId, source: "office" })
    expect((await call(tech, jobsGet, { id: job.id })).id).toBe(job.id)
    const line = await call(tech, linesAdd, { jobId: job.id, name: "Rotor", quantity: 2, unitPrice: 38 })
    expect((await call(tech, linesUpdate, { id: line.id, unitPrice: 40 })).unitPrice).toBe(40)
    expect((await call(tech, linesCancel, { id: line.id })).cancelledAt).toBeTruthy()
    expect((await call(tech, eventsNote, { about: "job", aboutId: job.id, text: "Quoted on site" })).jobId).toBe(job.id)
    // the other tech sees neither the job nor its lines
    await expect(call(tech2, jobsGet, { id: job.id })).rejects.toMatchObject(notFound)
    await expect(call(tech2, linesAdd, { jobId: job.id, name: "Mine", unitPrice: 1 })).rejects.toMatchObject(notFound)
    await expect(call(tech2, linesUpdate, { id: line.id, unitPrice: 1 })).rejects.toMatchObject(notFound)
    await expect(call(tech2, jobsCancel, { id: job.id })).rejects.toMatchObject(notFound)
    expect((await call(tech, jobsCancel, { id: job.id })).id).toBe(job.id)
  })

  it("books a visit for a new customer with no day, then sees the visit, its job and its customer; a day lands it on their own schedule", async () => {
    const waiting = await call(tech, visitsCreate, { newCustomer: { firstName: "Omar", lastName: "Onsite", phone: "+13035550144", property: { address: "9 Curb Ct", town: "Erie" } }, kind: "repair", price: 145 })
    expect(waiting).toMatchObject({ status: "unscheduled", personId: null })
    expect((await call(tech, visitsGet, { id: waiting.id })).id).toBe(waiting.id)
    expect((await call(tech, customersGet, { id: waiting.customerId })).firstName).toBe("Omar")
    expect((await call(tech, visitsList, { limit: 100 })).data.map((v: { id: string }) => v.id)).toContain(waiting.id)
    await expect(call(tech2, visitsGet, { id: waiting.id })).rejects.toMatchObject(notFound)
    await expect(call(tech2, customersGet, { id: waiting.customerId })).rejects.toMatchObject(notFound)
    // no person named: a tech books onto their own day, never the first person on the schedule
    const booked = await call(tech, visitsCreate, { customerId: waiting.customerId, kind: "repair", price: 145, scheduledOn: "2027-04-22" })
    expect(booked).toMatchObject({ status: "scheduled", personId: ME, scheduledOn: "2027-04-22" })
    // and never onto a colleague's
    await expect(call(tech, visitsCreate, { customerId: waiting.customerId, kind: "repair", scheduledOn: "2027-04-23", personId: THEM })).rejects.toMatchObject(notFound)
    // done, invoiced, reminded and voided, all by the tech
    await call(tech, visitsMarkClosed, { id: booked.id })
    await db.update(s.customer).set({ email: "omar@example.com" }).where(eq(s.customer.id, waiting.customerId))
    const bill = await call(tech, invoicesSend, { jobId: booked.jobId })
    expect(bill).toMatchObject({ jobId: booked.jobId, total: 145 })
    expect(bill.payUrl).toBeTruthy()
    expect((await call(tech, invoicesGet, { id: bill.id })).id).toBe(bill.id)
    expect((await call(tech, invoicesList, { jobId: booked.jobId })).data.map((b: { id: string }) => b.id)).toEqual([bill.id])
    expect((await call(tech, invoicesRemind, { id: bill.id })).id).toBe(bill.id)
    await expect(call(tech2, invoicesGet, { id: bill.id })).rejects.toMatchObject(notFound)
    await expect(call(tech2, invoicesCancel, { id: bill.id })).rejects.toMatchObject(notFound)
    // voiding an invoice is `admin` for a key; a tech voids the one on their own job
    expect((await call(tech, invoicesCancel, { id: bill.id })).cancelledAt).toBeTruthy()
    // not done sends it back to the office's list, and it leaves the tech's (the owner, Dec 31 2026)
    const again = await call(tech, visitsCreate, { customerId: waiting.customerId, kind: "repair", price: 95, scheduledOn: "2027-04-22" })
    expect((await call(tech, visitsMarkNotDone, { id: again.id, reason: "other", note: "Gate locked" })).status).toBe("unscheduled")
    await expect(call(tech, visitsGet, { id: again.id })).rejects.toMatchObject(notFound)
    await expect(call(tech, visitsCancel, { id: again.id })).rejects.toMatchObject(notFound)
  })

  it("a job the office made for their customer is not theirs until they have a visit on it, and adding to it is refused", async () => {
    const officeJob = await call(owner, jobsCreate, { customerId: mine.customerId, serviceKey })
    await expect(call(tech, jobsGet, { id: officeJob.id })).rejects.toMatchObject(notFound)
    await expect(call(tech, visitsCreate, { jobId: officeJob.id, kind: "repair" })).rejects.toMatchObject(notFound)
    await expect(call(tech, linesAdd, { jobId: officeJob.id, name: "Extra", unitPrice: 5 })).rejects.toMatchObject(notFound)
    await expect(call(tech, jobsCancel, { id: officeJob.id })).rejects.toMatchObject(notFound)
  })

  it("an email already on file with a customer they do not see opens nothing and tells nothing: the answer is the same as for a new address", async () => {
    const hidden = await call(tech, jobsCreate, { customer: { firstName: "Guess", email: SECRET.email.toUpperCase() }, serviceKey })
    const fresh = await call(tech, jobsCreate, { customer: { firstName: "Guess", email: "never-seen@example.com" }, serviceKey })
    // the same shape either way, and a NEW customer row each time: never the colleague's
    expect(Object.keys(hidden).sort()).toEqual(Object.keys(fresh).sort())
    expect(hidden.customerId).not.toBe(f.customer)
    expect(hidden.propertyId).not.toBe(f.property)
    const [dup] = await db.select().from(s.customer).where(eq(s.customer.id, hidden.customerId))
    expect(dup).toMatchObject({ firstName: "Guess", lastName: null })
    await expect(call(tech, customersGet, { id: f.customer })).rejects.toMatchObject(notFound)
    // an email of a customer they DO see finds that customer, as it does for the office
    expect((await call(tech, jobsCreate, { customer: { firstName: "Mine", email: "MINE@example.com" }, serviceKey })).customerId).toBe(mine.customerId)
    // tidy: the duplicate carries the colleague's customer's email, which the later tests search every answer for
    for (const made of [hidden]) {
      await db.delete(s.lineItem).where(eq(s.lineItem.jobId, made.id))
      await db.delete(s.event).where(eq(s.event.customerId, made.customerId))
      await db.delete(s.job).where(eq(s.job.id, made.id))
      await db.delete(s.property).where(eq(s.property.id, made.propertyId))
      await db.delete(s.customer).where(eq(s.customer.id, made.customerId))
    }
  })
})

describe("a customer with two properties: booking for them never opens the other yard", () => {
  let other: typeof s.property.$inferSelect
  beforeAll(async () => {
    // the newest property of the tech's own customer, where the tech has no visit
    ;[other] = await db.insert(s.property).values({ organizationId: ORG, customerId: mine.customerId, address: "88 Second Home Rd", town: "Erie", zones: 4, gateCode: "P2-GATE", accessNote: "Other yard" }).returning() as [typeof s.property.$inferSelect]
  })
  const unchanged = async () => expect((await db.select().from(s.property).where(eq(s.property.id, other.id)))[0]).toMatchObject({ zones: 4, gateCode: "P2-GATE", accessNote: "Other yard" })

  it("defaults to the yard they see, never the customer's newest; naming the other yard, by id or by address, does not reach it", async () => {
    expect((await call(owner, customersGet, { id: mine.customerId })).properties.map((p: { id: string }) => p.id)).toContain(other.id)
    expect((await call(tech, jobsCreate, { customerId: mine.customerId, serviceKey })).propertyId).toBe(mine.propertyId)
    await expect(call(tech, jobsCreate, { customerId: mine.customerId, propertyId: other.id, serviceKey })).rejects.toMatchObject(notFound)
    // the same address typed in is a new yard for the tech, not the one on file
    const typed = await call(tech, jobsCreate, { customerId: mine.customerId, property: { address: "88 Second Home Rd", town: "Erie" }, serviceKey })
    expect([mine.propertyId, other.id]).not.toContain(typed.propertyId)
    const visit = await call(tech, visitsCreate, { customerId: mine.customerId, kind: "repair", price: 95 })
    expect((await db.select().from(s.visit).where(eq(s.visit.id, visit.id)))[0]!.propertyId).toBe(mine.propertyId)
    await expect(call(tech, visitsCreate, { customerId: mine.customerId, propertyId: other.id, kind: "repair" })).rejects.toMatchObject(notFound)
    // a pass sold for the other yard is refused before its zone count is overwritten
    await expect(call(tech, passesSell, { customerId: mine.customerId, propertyId: other.id, zones: 12, paysBy: "at-visit", termsAccepted: true })).rejects.toMatchObject(notFound)
    await call(tech, passesSell, { customerId: mine.customerId, zones: 6, paysBy: "at-visit", termsAccepted: true }).catch(() => undefined)
    await unchanged()
    const seen = JSON.stringify([await call(tech, customersGet, { id: mine.customerId }), await getLiveAdminData(as(tech))])
    for (const hiddenWord of [other.id, "P2-GATE", "Other yard"]) expect(mentions(seen, hiddenWord), hiddenWord).toBe(false)
  })
})

describe("a tech sells a Season Pass with a day", () => {
  it("the visit lands on their own day, never a colleague's, and the job stays theirs", async () => {
    const pass = await call(tech, passesSell, { newCustomer: { firstName: "Nora", lastName: "Vale", email: "nora.vale@example.com", phone: "+13035550177", property: { address: "12 Pass Day Ln", town: "Erie" } }, zones: 6, days: { "turn-on": "2027-04-27" }, paysBy: "at-visit", termsAccepted: true })
    const visits = await db.select().from(s.visit).where(eq(s.visit.jobId, pass.id))
    expect(visits.find((v) => v.kind === "turn-on")).toMatchObject({ personId: ME, scheduledOn: "2027-04-27" })
    expect((await getLiveAdminData(as(tech))).clients.map((c) => c.lastName)).toContain("Vale")
  })
})

describe("a tech sells a Season Pass with a day nobody works", () => {
  it("the move to the next open day stays on their own schedule", async () => {
    const pass = await call(tech, passesSell, { newCustomer: { firstName: "Omar", lastName: "Reed", email: "omar.reed@example.com", phone: "+13035550178", property: { address: "14 Pass Day Ln", town: "Erie" } }, zones: 6, days: { "turn-on": "2027-04-25" }, paysBy: "at-visit", termsAccepted: true })
    const visits = await db.select().from(s.visit).where(eq(s.visit.jobId, pass.id))
    expect(visits.filter((v) => v.personId !== null && v.personId !== ME)).toEqual([])
    expect(visits.find((v) => v.kind === "turn-on")!.personId).toBe(ME)
  })
})

describe("the open times a tech is offered", () => {
  it("are all of their own free times, though a colleague is free at the same times too", async () => {
    const input = { service: serviceKey, town: "Erie", from: "2027-06-07", days: 5 }
    const offered = await call(tech, scheduleSlots, input)
    const office = await call(owner, scheduleSlots, input)
    expect(offered.data.map((d: { personId: string }) => d.personId)).toEqual(Array(5).fill(ME))
    // an empty week: every start of the working day, not only those no colleague could take
    const most = Math.max(...office.data.map((d: { starts: string[] }) => d.starts.length))
    for (const d of offered.data as { starts: string[] }[]) expect(d.starts.length).toBeGreaterThanOrEqual(most - 2)
  })
})

describe("two techs on one job: a change to the whole job never reaches the colleague's visit", () => {
  it("a one-off job with a visit each: neither tech cancels it, the office does", async () => {
    const first = await call(owner, visitsCreate, { customerId: mine.customerId, kind: "repair", price: 145, scheduledOn: "2027-04-26", personId: ME })
    const second = await call(owner, visitsCreate, { jobId: first.jobId, kind: "other", price: 60, scheduledOn: "2027-04-27", personId: THEM })
    // each sees the job through their own visit, and only their own visit of it
    expect((await call(tech, visitsGet, { id: first.id })).id).toBe(first.id)
    await expect(call(tech, visitsGet, { id: second.id })).rejects.toMatchObject(notFound)
    await expect(call(tech, visitsCancel, { id: second.id })).rejects.toMatchObject(notFound)
    await expect(call(tech, jobsCancel, { id: first.jobId })).rejects.toMatchObject(notFound)
    await expect(call(tech2, jobsCancel, { id: first.jobId })).rejects.toMatchObject(notFound)
    expect((await db.select().from(s.visit).where(eq(s.visit.id, second.id)))[0]).toMatchObject({ status: "scheduled", personId: THEM })
    // their own visit is still theirs to cancel, and once the colleague's is nobody's the job is theirs to cancel too
    await db.update(s.visit).set({ personId: null, status: "unscheduled", scheduledOn: null }).where(eq(s.visit.id, second.id))
    expect((await call(tech, jobsCancel, { id: first.jobId })).visitsCancelled).toBe(2)
    // the office was never held to it
    const again = await call(owner, visitsCreate, { customerId: mine.customerId, kind: "repair", price: 145, scheduledOn: "2027-04-28", personId: THEM })
    expect((await call(owner, jobsCancel, { id: again.jobId })).id).toBe(again.jobId)
  })

  it("a pass whose blowout a colleague holds: the tech re-times, skips and cancels only what is theirs", async () => {
    const [blowout] = await db.select().from(s.visit).where(and(eq(s.visit.jobId, mine.jobId), eq(s.visit.kind, "blowout")))
    if (!blowout) return
    await db.update(s.visit).set({ personId: THEM, status: "scheduled", scheduledOn: "2027-10-12" }).where(eq(s.visit.id, blowout.id))
    try {
      await expect(call(tech, passesUpdatePreference, { id: mine.jobId, kind: "blowout", preference: "earlier" })).rejects.toMatchObject(notFound)
      await expect(call(tech, passesSkipVisit, { id: mine.jobId, kind: "blowout" })).rejects.toMatchObject(notFound)
      await expect(call(tech, passesCancel, { id: mine.jobId })).rejects.toMatchObject(notFound)
      expect((await db.select().from(s.visit).where(eq(s.visit.id, blowout.id)))[0]).toMatchObject({ status: "scheduled", personId: THEM, scheduledOn: "2027-10-12" })
      expect((await db.select().from(s.job).where(eq(s.job.id, mine.jobId)))[0]!.cancelledAt).toBeNull()
      // their own turn-on is theirs to re-time, and the office re-times the colleague's
      expect((await call(tech, passesUpdatePreference, { id: mine.jobId, kind: "turn-on", preference: "later" })).preference).toBe("later")
      expect((await call(owner, passesUpdatePreference, { id: mine.jobId, kind: "blowout", preference: "earlier" })).preference).toBe("earlier")
    } finally {
      await db.update(s.visit).set({ personId: null, status: blowout.status, scheduledOn: blowout.scheduledOn }).where(eq(s.visit.id, blowout.id))
    }
  })
})

describe("what a tech made stops being theirs when the work is handed on", () => {
  it("a job they booked is theirs until every visit of it is someone else's", async () => {
    const v = await call(tech, visitsCreate, { newCustomer: { firstName: "Hana", lastName: "Handover", phone: "+13035550166", property: { address: "3 Relay Rd", town: "Erie" } }, kind: "repair", price: 145, scheduledOn: "2027-04-29" })
    expect((await call(tech, jobsGet, { id: v.jobId })).id).toBe(v.jobId)
    // the office gives the visit to the other tech: the job, its customer and its yard go with it
    expect((await call(owner, visitsMove, { id: v.id, personId: THEM, scheduledOn: "2027-04-29", notify: false })).personId).toBe(THEM)
    await expect(call(tech, visitsGet, { id: v.id })).rejects.toMatchObject(notFound)
    await expect(call(tech, jobsGet, { id: v.jobId })).rejects.toMatchObject(notFound)
    await expect(call(tech, customersGet, { id: v.customerId })).rejects.toMatchObject(notFound)
    await expect(call(tech, linesAdd, { jobId: v.jobId, name: "Still mine?", unitPrice: 1 })).rejects.toMatchObject(notFound)
    expect((await call(tech2, jobsGet, { id: v.jobId })).id).toBe(v.jobId)
    // handed back to nobody, it is the maker's again
    await call(owner, visitsUpdate, { id: v.id, unscheduled: true })
    expect((await call(tech, jobsGet, { id: v.jobId })).id).toBe(v.jobId)
    // (and given to the colleague again, so the later sweep's tech holds no record whose history names them)
    await call(owner, visitsMove, { id: v.id, personId: THEM, scheduledOn: "2027-04-29", notify: false })
  })

  it("a customer they added is theirs until every visit that customer has is someone else's", async () => {
    const c = await call(tech, customersCreate, { firstName: "Cal", lastName: "Created", email: "cal@example.com", property: { address: "5 Added Ave", town: "Erie" } })
    expect((await call(tech, customersGet, { id: c.id })).id).toBe(c.id)
    await call(owner, visitsCreate, { customerId: c.id, kind: "repair", price: 145, scheduledOn: "2027-04-30", personId: THEM })
    await expect(call(tech, customersGet, { id: c.id })).rejects.toMatchObject(notFound)
    await expect(call(tech, propertiesUpdate, { id: c.properties[0].id, gateCode: "1" })).rejects.toMatchObject(notFound)
    expect((await call(tech2, customersGet, { id: c.id })).id).toBe(c.id)
  })

  it("an event from before the person row existed is never theirs: an address handed to a new person brings nothing with it", async () => {
    const job = await call(tech, jobsCreate, { customerId: mine.customerId, serviceKey })
    expect((await call(tech, jobsGet, { id: job.id })).id).toBe(job.id)
    // the same email on a person row made after the event (the fixed test clock is 2027, so the row is dated after it)
    await db.update(s.person).set({ createdAt: new Date("2028-01-01T00:00:00Z") }).where(eq(s.person.id, ME))
    try {
      await expect(call(tech, jobsGet, { id: job.id })).rejects.toMatchObject(notFound)
    } finally {
      await db.update(s.person).set({ createdAt: JOINED }).where(eq(s.person.id, ME))
    }
    expect((await call(tech, jobsGet, { id: job.id })).id).toBe(job.id)
  })
})

describe("a session is only as good as the person is today", () => {
  const stale = { ...owner, id: "u-stale", email: "demoted@example.com", role: "admin" as const }
  beforeAll(async () => {
    await db.insert(s.person).values({ id: "person_demoted", organizationId: ORG, name: "Dee Demoted", initials: "DD", email: stale.email, role: "tech", createdAt: JOINED })
  })

  it("an admin made a tech is a tech on the next call: admin-only is refused and a colleague's record is not found", async () => {
    await expect(call(stale, settingsUpdate, { section: "billing", value: {} })).rejects.toMatchObject(forbidden)
    await expect(call(stale, peopleUpdate, { id: "person_demoted", role: "admin" })).rejects.toMatchObject(forbidden)
    await expect(call(stale, visitsGet, { id: f.visit })).rejects.toMatchObject(notFound)
    await expect(call(stale, customersUpdate, { id: f.customer, firstName: "x" })).rejects.toMatchObject(notFound)
    expect((await call(stale, peopleList, {})).data.map((p: { id: string }) => p.id)).toEqual(["person_demoted"])
    expect((await call(stale, visitsList, { limit: 100 })).data).toEqual([])
    const data = JSON.stringify(await getLiveAdminData(as(stale)))
    for (const m of [f.visit, f.customer, SECRET.gate, mine.id]) expect(mentions(data, m), m).toBe(false)
  })

  it("a tech made an admin is an admin on the next call, with a session that still says tech", async () => {
    await db.update(s.person).set({ role: "admin" }).where(eq(s.person.id, ME))
    try {
      expect((await call(tech, visitsGet, { id: f.visit })).id).toBe(f.visit)
      expect((await call(tech, peopleList, {})).data.length).toBeGreaterThan(2)
    } finally {
      await db.update(s.person).set({ role: "tech" }).where(eq(s.person.id, ME))
    }
    await expect(call(tech, visitsGet, { id: f.visit })).rejects.toMatchObject(notFound)
  })

  it("a person taken out of service is refused everywhere, their own records included, and so is an address no person holds", async () => {
    const out = { code: "unauthorized", status: 401 }
    await db.update(s.person).set({ active: false }).where(eq(s.person.id, ME))
    try {
      await expect(call(tech, visitsGet, { id: mine.id })).rejects.toMatchObject(out)
      await expect(call(tech, visitsMarkClosed, { id: mine.id })).rejects.toMatchObject(out)
      await expect(call(tech, customersList, { limit: 10 })).rejects.toMatchObject(out)
      await expect(call(tech, customersCreate, { firstName: "After", lastName: "Hours" })).rejects.toMatchObject(out)
      await expect(call(tech, settingsGet, {})).rejects.toMatchObject(out)
      await expect(getLiveAdminData(as(tech))).rejects.toMatchObject(out)
      expect((await db.select().from(s.visit).where(eq(s.visit.id, mine.id)))[0]!.status).toBe("scheduled")
    } finally {
      await db.update(s.person).set({ active: true }).where(eq(s.person.id, ME))
    }
    await expect(call({ ...owner, id: "u-ghost", email: "ghost@example.com" }, visitsList, { limit: 1 })).rejects.toMatchObject(out)
    await db.update(s.person).set({ active: false }).where(eq(s.person.id, "person_legacy"))
    await expect(call(legacyOwner, settingsGet, {})).rejects.toMatchObject(out)
    await db.update(s.person).set({ active: true }).where(eq(s.person.id, "person_legacy"))
    expect((await call(tech, visitsGet, { id: mine.id })).id).toBe(mine.id)
  })
})

describe("the smaller doors", () => {
  it("a tech is offered only their own open starts, and no colleague is named", async () => {
    const [bookable] = await db.select().from(s.service).where(and(eq(s.service.organizationId, ORG), eq(s.service.active, true), eq(s.service.bookable, true), eq(s.service.quoteOnly, false))).limit(1)
    const input = { service: bookable!.key, town: "Erie", from: "2027-05-03", days: 14 }
    const office = await call(owner, scheduleSlots, input).catch(() => null)
    const own = await call(tech, scheduleSlots, input).catch(() => null)
    if (office && own) {
      expect(new Set(office.data.map((d: { personId: string }) => d.personId)).size).toBeGreaterThan(1)
      expect([...new Set(own.data.map((d: { personId: string }) => d.personId))]).toEqual(own.data.length ? [ME] : [])
    }
    const days = await call(tech, scheduleOfferDays, { town: "Erie", kind: "turn-on", season: 2027, zones: 6 })
    for (const o of days.offers) expect(o.slots.every((x: { personId: string }) => x.personId === ME)).toBe(true)
    expect(days.days.every((d: { personId: string }) => d.personId === ME)).toBe(true)
    expect(JSON.stringify(days)).not.toContain("Uma Tech")
  })

  it("Check delivery asks Twilio only about the texts of the tech's own visits", async () => {
    await db.insert(s.messageLog).values([
      { organizationId: ORG, customerId: mine.customerId, visitId: mine.id, channel: "sms", kind: "note", key: "refresh-mine", to: "+13035550111", body: "mine", status: "sent", providerId: "SM-mine", createdAt: new Date(NOW) },
      { organizationId: ORG, customerId: theirs.customerId, visitId: theirs.id, channel: "sms", kind: "note", key: "refresh-theirs", to: SECRET.phone, body: "theirs", status: "sent", providerId: "SM-theirs", createdAt: new Date(NOW) },
    ])
    const asked: string[] = []
    const fetchStatus = async (sid: string) => { asked.push(sid); return { status: "delivered", errorCode: null } }
    const ctx = as(tech)
    await loadVisibleScope(ctx)
    const out = await refreshDelivery(db, { organizationId: ORG, now: new Date(NOW), fetchStatus, only: inScope(ctx, s.messageLog.visitId, "visit") })
    expect(asked).toEqual(["SM-mine"])
    expect(out).toHaveLength(1)
    expect((await db.select().from(s.messageLog).where(eq(s.messageLog.providerId, "SM-theirs")))[0]!.deliveryStatus).toBeNull()
    // the office's check is the whole organization's, as before
    asked.length = 0
    await refreshDelivery(db, { organizationId: ORG, now: new Date(NOW), fetchStatus, only: inScope(as(owner), s.messageLog.visitId, "visit") })
    expect(asked).toEqual(["SM-theirs"])
    await db.delete(s.messageLog).where(inArray(s.messageLog.key, ["refresh-mine", "refresh-theirs"]))
  })
})

// One attempt on a colleague's record: the input, and what the tech is answered. `not_found` unless it says otherwise.
type Attempt = { input: Record<string, unknown>; code?: "not_found" | "conflict" }
const one = (input: Record<string, unknown>, code?: Attempt["code"]): Attempt => ({ input, ...(code ? { code } : {}) })

/** Every handler, called by a tech with a colleague's ids in every place an id goes. A handler missing here fails the sweep. */
const attempts = (): Record<string, Attempt[]> => ({
  "alerts.dismiss": [one({ kind: "unplaced", key: f.visit })],
  "apiKeys.list": [one({})], "apiKeys.create": [one({ name: "x", scopes: ["read"] })], "apiKeys.revoke": [one({ id: "any" })],
  "areas.list": [one({})], "areas.create": [one({ name: "Z", towns: ["Erie"] })], "areas.update": [one({ id: "any", name: "Z" })], "areas.delete": [one({ id: "any" })],
  "bookings.create": [one({})], "bookings.createPass": [one({})], "bookings.passDays": [one({})], "bookings.cardSession": [one({})], "bookings.cardSaved": [one({})], "bookings.cancel": [one({ id: f.job })],
  "bookings.knownAddress": [one({ property: { address: "1 Sweep St", zip: "80516" } })], "bookings.knownEmail": [one({ property: { address: "1 Sweep St", zip: "80516" }, email: SECRET.email })],
  "conversations.list": [one({ limit: 100 }), one({ q: SECRET.lastName, limit: 100 }), one({ unread: true, limit: 100 })],
  "conversations.get": [one({ id: `customer:${f.customer}` })],
  "conversations.markRead": [one({ id: `customer:${f.customer}` })], "conversations.markUnread": [one({ id: `customer:${f.customer}` })],
  "customers.list": [one({ limit: 100 }), one({ q: SECRET.lastName, limit: 100 }), one({ q: SECRET.email, limit: 100 })],
  "customers.get": [one({ id: f.customer })],
  "customers.create": [one({ firstName: "Sweep", lastName: "Newperson", email: "sweep-new@example.com" })],
  "customers.update": [one({ id: f.customer, firstName: "Hacked" })], "customers.sendCardUpdateLink": [one({ id: f.customer })],
  "customers.archive": [one({ id: f.customer })], "customers.unarchive": [one({ id: f.customer })], "customers.delete": [one({ id: f.customer })],
  "customers.setDoNotService": [one({ id: f.customer, on: true, reason: "Hacked" })], "customers.setContactBy": [one({ id: f.customer, contactBy: "email" })],
  "customers.consents.list": [one({ id: f.customer })],
  "customers.consents.record": [one({ id: f.customer, marketingOptIn: true, marketingChannels: ["email"], source: "admin" })],
  "consent.setEmailMarketing": [one({ on: false })], "consent.unsubscribe": [one({ id: f.customer })], "customers.setEmailMarketing": [one({ id: f.customer, on: true, note: "Hacked" })],
  "customers.me": [one({})], "customers.updateSelf": [one({ firstName: "Hacked" })], "customers.startCardUpdate": [one({})],
  "events.list": [
    one({ customerId: f.customer, limit: 100 }), one({ jobId: f.job, limit: 100 }), one({ visitId: f.visit, limit: 100 }),
    one({ about: "property", aboutId: f.property, limit: 100 }), one({ about: "payment", aboutId: f.payment, limit: 100 }), one({ about: "invoice", aboutId: f.invoice, limit: 100 }), one({ about: "customer", aboutId: f.customer, limit: 100 }),
  ],
  "events.note": [one({ about: "customer", aboutId: f.customer, text: "x" }), one({ about: "property", aboutId: f.property, text: "x" }), one({ about: "job", aboutId: f.job, text: "x" }), one({ about: "visit", aboutId: f.visit, text: "x" })],
  "invoices.send": [one({ jobId: f.job })],
  "invoices.list": [one({ jobId: f.job }), one({ customerId: f.customer }), one({ status: "sent" }), one({ status: "overdue" })],
  "invoices.rows": [one({}), one({ customerId: f.customer }), one({ jobId: f.job }), one({ search: SECRET.lastName })],
  "invoices.get": [one({ id: f.invoice })], "invoices.payView": [one({ id: f.invoice })], "invoices.remind": [one({ id: f.invoice })], "invoices.cancel": [one({ id: f.invoice })],
  "invoices.chargeCard": [one({ id: f.invoice })], "invoices.resend": [one({ id: f.invoice })], "invoices.payWithSavedCard": [one({ id: f.invoice })],
  "jobs.create": [one({ customerId: f.customer, serviceKey }), one({ customerId: mine.customerId, propertyId: f.property, serviceKey })],
  "jobs.cancel": [one({ id: f.job })], "jobs.list": [one({ customerId: f.customer })], "jobs.get": [one({ id: f.job })],
  "visits.cancelSelf": [one({ id: f.visit })],
  "lines.add": [one({ jobId: f.job, name: "Hack", unitPrice: 1 })], "lines.update": [one({ id: f.line, unitPrice: 1 })], "lines.cancel": [one({ id: f.line })],
  "messages.list": [one({ customerId: f.customer, limit: 100 }), one({ visitId: f.visit, limit: 100 }), one({ limit: 100 })],
  "messages.refreshDelivery": [one({ limit: 50 })],
  "messages.send": [one({ customerId: f.customer, kind: "note", text: "hi" }), one({ customerId: mine.customerId, kind: "on-the-way", visitId: f.visit })],
  "mirror.upsert": [one({})], "organization.get": [one({})],
  "passes.list": [one({ limit: 100 })],
  "passes.get": [one({ id: f.pass }), ...(f.legacyPass ? [one({ id: f.legacyPass })] : [])],
  "passes.create": [one({})], "passes.activate": [one({ id: f.pass })], "passes.consent": [one({ id: f.pass })],
  "passes.sell": [one({ customerId: f.customer, zones: 6, paysBy: "at-visit", termsAccepted: true }), one({ customerId: mine.customerId, propertyId: f.property, zones: 6, paysBy: "at-visit", termsAccepted: true })],
  "passes.cancel": [one({ id: f.pass }), ...(f.legacyPass ? [one({ id: f.legacyPass })] : [])],
  "passes.resendConfirmation": [one({ id: f.pass })], "passes.sendCardUpdateLink": [one({ id: f.pass })], "passes.startCardUpdate": [one({ id: f.pass })],
  "passes.updatePreference": [one({ id: f.pass, kind: "turn-on", preference: "earlier" })], "passes.addInspection": [one({ id: f.pass })], "passes.inspectionDays": [one({ id: f.pass })], "passes.skipVisit": [one({ id: f.pass, kind: "turn-on" })],
  "payments.list": [one({ jobId: f.job }), one({ customerId: f.customer })],
  "payments.record": [one({ jobId: f.job, amount: 5, method: "cash" }), one({ jobId: mine.jobId, visitId: f.visit, amount: 5, method: "cash" })],
  "payments.refund": [one({ paymentId: f.payment })], "payments.chargeCard": [one({ visitId: f.visit })], "payments.receipt": [one({ id: f.payment })],
  "people.list": [one({})], "people.create": [one({ name: "New Admin", role: "admin", email: "evil@example.com" })], "people.update": [one({ id: ME, role: "admin" })], "people.deactivate": [one({ id: f.person })],
  "photos.add": [one({ id: f.visit, blobKey: `photos/${f.visit}/x.png` })], "photos.list": [one({ id: f.visit })], "photos.listForJob": [one({ id: f.job })],
  "checklist.list": [one({ id: f.visit })], "checklist.update": [one({ id: f.checklistItem, done: true }), one({ id: f.checklistItem, note: "Hacked" })],
  "photos.update": [one({ id: f.photo, shownToCustomer: true })], "photos.remove": [one({ id: f.photo })],
  "requests.create": [one({})], "requests.list": [one({})], "requests.get": [one({ id: "any" })], "requests.markSeen": [one({ id: "any" })], "requests.sendQuote": [one({ id: "any" })], "requests.createJob": [one({ id: "any" })], "requests.archive": [one({ id: "any" })], "requests.delete": [one({ id: "any" })],
  "requests.photos": [one({ id: "any" })], "requests.addPhoto": [one({ id: "any", blobKey: "request-photos/any/x.png" })], "bookings.addPhoto": [one({ grant: "visit.any.9999999999.forged-signature", blobKey: "photos/any/x.png" })],
  "quotes.create": [one({ customerId: f.customer, serviceName: "Christmas lights" }), one({ customerId: mine.customerId, propertyId: f.property, serviceName: "Christmas lights" })],
  "quotes.createFromJob": [one({ jobId: f.job })], "quotes.list": [one({}), one({ customerId: f.customer }), one({ search: SECRET.lastName })],
  "quotes.get": [one({ id: f.quote })], "quotes.updateLines": [one({ id: f.quote, lines: [{ name: "x", quantity: 1, unitPrice: 1 }] })], "quotes.changeService": [one({ id: f.quote, serviceName: "Hack" })],
  "quotes.send": [one({ id: f.quote })], "quotes.remind": [one({ id: f.quote })], "quotes.revise": [one({ id: f.quote })], "quotes.markApproved": [one({ id: f.quote })], "quotes.archive": [one({ id: f.quote, reason: "spam" })],
  "quotes.delete": [one({ id: f.quote })], "quotes.view": [one({ id: f.quote })], "quotes.approve": [one({ id: f.quote })], "quotes.decline": [one({ id: f.quote })],
  "quotes.setDeposit": [one({ id: f.quote, deposit: { amount: 1 } }), one({ id: f.quote, deposit: null })], "quotes.startDeposit": [one({ id: f.quote })], "quotes.finishDeposit": [one({ id: f.quote })],
  "properties.create": [one({ customerId: f.customer, address: "1 Hacked St", town: "Erie" }), one({ customerId: mine.customerId, address: "1 Hacked St", town: "Erie" })],
  "properties.update": [one({ id: f.property, gateCode: "0000" }), one({ id: f.property, address: "1 Hacked St" })], "properties.atAddress": [one({ propertyId: f.property, address: "1 Hacked St", town: "Erie" })], "properties.updateSelf": [one({ id: f.property, gateCode: "0000" })],
  "schedule.hold": [one({ bookingKey: "booking-key-0123456789", slots: [{ kind: "turn-on", town: "Erie", day: "2027-05-05", start: "09:00" }] })],
  "schedule.week": [one({ from: TODAY })],
  "schedule.day": [one({ day: TODAY }), one({ day: TODAY, personId: f.person }), one({ day: TODAY, truckId: "tech_b" })],
  "schedule.slots": [one({ service: serviceKey, town: "Erie" })], "schedule.offerDays": [one({ town: "Erie", kind: "turn-on", season: 2027, zones: 6 })],
  "schedule.suggest": [one({ visitIds: [f.visit] })],
  // Find a time lists only the tech's own schedule; naming a colleague's property, person or visit is not found. Check answers about one person's day, so the same three doors.
  "schedule.findTime": [one({ serviceKey, town: "Erie" }),one({ serviceKey, propertyId: f.property }), one({ serviceKey, town: "Erie", personId: f.person }), one({ serviceKey, visitId: f.visit })],
  "schedule.check": [one({ visitId: f.visit, personId: ME, day: TODAY }), one({ kind: "repair", town: "Erie", personId: f.person, day: TODAY }), one({ kind: "repair", propertyId: f.property, personId: ME, day: TODAY })],
  "schedule.timeOff.list": [one({ from: TODAY }), one({ from: TODAY, personId: f.person })],
  "schedule.timeOff.add": [one({ personId: f.person, fromDay: TODAY })],
  "schedule.timeOff.remove": [one({ id: f.timeOff })],
  "schedule.timeOff.requests": [one({ from: TODAY }), one({ from: TODAY, personId: f.person })],
  "schedule.timeOff.withdraw": [one({ id: f.timeOff })],
  "schedule.timeOff.decide": [one({ id: f.timeOff, answer: "approve" })],
  "people.me": [one({})],
  "people.updateMe": [one({}), one({ email: "someone@example.com" })],
  // a colleague's picture: not found, as a missing person is
  "people.setPhoto": [one({ id: f.person, blobKey: `person-photos/${f.person}/x.jpg` })], "people.removePhoto": [one({ id: f.person })],
  "services.list": [one({})], "services.create": [one({})], "services.update": [one({ id: "any", price: 1 })], "services.deactivate": [one({ id: "any" })], "services.delete": [one({ id: "any" })],
  "settings.get": [one({})], "settings.update": [one({ section: "billing", value: { dueDays: 1, collectsSalesTax: true, salesTaxPercent: 9 } })], "settings.changes.list": [one({ limit: 100 })],
  "reports.revenue": [one({})], "reports.productsAndServices": [one({})], "reports.quotes": [one({})], "reports.seasonPass": [one({})], "reports.efficiency": [one({})],
  "visits.list": [one({ limit: 100 }), one({ personId: f.person, limit: 100 }), one({ truckId: "tech_b", limit: 100 }), one({ passId: f.pass, limit: 100 })],
  "visits.get": [one({ id: f.visit })],
  "visits.move": [one({ id: f.visit, personId: ME, scheduledOn: "2027-04-23" }), one({ id: mine.id, personId: f.person, scheduledOn: "2027-04-23" }), one({ id: mine.id, truckId: "tech_b", scheduledOn: "2027-04-23" })],
  "visits.confirm": [one({ id: f.visit })], "visits.markClosed": [one({ id: f.visit }), one({ id: f.visit, undo: true })], "visits.stretch": [one({ id: f.visit, durationMinutes: 60 })],
  "visits.notifyPreview": [one({ id: f.visit })], "visits.notifyMove": [one({ id: f.visit })],
  "visits.requestMove": [one({ id: f.visit })], "visits.linkRequest": [one({ id: f.visit, url: "https://example.com/x" })],
  "visits.areaDays": [one({ id: f.visit })], "visits.pick": [one({ id: f.visit, day: "2027-05-03" })],
  "visits.create": [
    one({ jobId: f.job, kind: "repair" }), one({ customerId: f.customer, kind: "repair" }), one({ customerId: mine.customerId, propertyId: f.property, kind: "repair" }),
    one({ customerId: mine.customerId, kind: "repair", scheduledOn: "2027-04-23", personId: f.person }),
  ],
  "visits.update": [one({ id: f.visit, notes: "x" }), one({ id: f.visit, price: 1 }), one({ id: mine.id, personId: f.person })],
  "visits.markNotDone": [one({ id: f.visit, reason: "other", note: "x" })], "visits.cancel": [one({ id: f.visit })],
  "webhooks.list": [one({})], "webhooks.create": [one({ url: "https://evil.example.com", events: ["visit.done"] })], "webhooks.delete": [one({ id: "any" })], "webhooks.test": [one({ id: "any" })],
})

describe("the sweep: every handler, as a tech, against a colleague's records", () => {
  it("has an attempt for every registered handler", () => {
    const covered = Object.keys(attempts())
    expect(handlers.map((h) => h.name).filter((n) => !covered.includes(n))).toEqual([])
  })

  it("none returns the colleague's data and none changes anything of theirs or of the organization's", async () => {
    const all = attempts()
    const leaks: string[] = []
    for (const h of handlers) {
      for (const [i, attempt] of (all[h.name] ?? []).entries()) {
        const label = `${h.name} #${i + 1}`
        const before = await fingerprint()
        const result = await call(tech, h, attempt.input).then((value) => ({ value }), (error: { code?: string; message?: string; issues?: unknown }) => ({ error }))
        if ("error" in result) {
          const code = result.error.code
          // a refusal is the handler's policy speaking: admin-only is forbidden, a named record is not found (or the one conflict), and a
          // call that names no record may fail for its own reasons but never by leaking
          if (h.tech === "deny") { if (code !== "forbidden") leaks.push(`${label}: expected forbidden, got ${code}`) }
          else if (typeof h.tech === "object") { if (code !== (attempt.code ?? "not_found")) leaks.push(`${label}: expected ${attempt.code ?? "not_found"}, got ${code} (${result.error.message})`) }
          const said = JSON.stringify({ message: result.error.message, issues: result.error.issues })
          for (const m of markers()) if (mentions(said, m)) leaks.push(`${label}: the refusal names ${m}`)
        } else {
          // an answer is allowed only where no single record was named (a list, a create, reference data), and it holds nothing of theirs
          if (h.tech === "deny") leaks.push(`${label}: an admin-only call answered`)
          if (typeof h.tech === "object" && Object.values(attempt.input).some((v) => typeof v === "string" && Object.values(f).includes(v)) && !["invoices.list"].includes(h.name)) leaks.push(`${label}: answered for a colleague's id`)
          const said = JSON.stringify(result.value)
          for (const m of markers()) if (mentions(said, m)) leaks.push(`${label}: the answer holds ${m}`)
        }
        if ((await fingerprint()) !== before) leaks.push(`${label}: changed a record that is not the tech's`)
      }
    }
    expect(leaks).toEqual([])
  }, 240_000)

  it("the same ids are real: the other tech and the office reach them", async () => {
    expect((await call(tech2, visitsGet, { id: f.visit })).property).toMatchObject({ gateCode: SECRET.gate })
    expect((await call(tech2, customersGet, { id: f.customer })).email).toBe(SECRET.email)
    expect((await call(tech2, invoicesGet, { id: f.invoice })).id).toBe(f.invoice)
    expect((await call(tech2, paymentsList, { jobId: f.job })).data.map((p: { id: string }) => p.id)).toContain(f.payment)
    expect((await call(tech2, photosList, { id: f.visit })).data.map((p: { id: string }) => p.id)).toContain(f.photo)
    expect((await call(tech2, messagesList, { visitId: f.visit, limit: 100 })).data).toHaveLength(1)
    // and the first tech's are closed to the second, the same way
    await expect(call(tech2, visitsGet, { id: mine.id })).rejects.toMatchObject(notFound)
    await expect(call(tech2, visitsCancel, { id: mine.id })).rejects.toMatchObject(notFound)
    await expect(call(tech2, propertiesUpdate, { id: mine.propertyId, gateCode: "0000" })).rejects.toMatchObject(notFound)
    await expect(call(tech2, paymentsRefund, { paymentId: myPay })).rejects.toMatchObject(notFound)
  })

  it("a missing record and a colleague's read the same to a tech", async () => {
    const missing = await call(tech, visitsGet, { id: "no-such-visit" }).catch((e: Error) => e.message)
    const foreign = await call(tech, visitsGet, { id: f.visit }).catch((e: Error) => e.message)
    expect(foreign).toBe(missing)
    for (const [h, bad, real] of [[customersUpdate, { id: "no-such", firstName: "x" }, { id: f.customer, firstName: "x" }], [paymentsRefund, { paymentId: "no-such" }, { paymentId: f.payment }], [linesCancel, { id: "no-such" }, { id: f.line }], [invoicesCancel, { id: "no-such" }, { id: f.invoice }], [jobsCancel, { id: "no-such" }, { id: f.job }]] as const) {
      const a = await call(tech, h, bad).catch((e: { code: string; message: string }) => `${e.code}: ${e.message}`)
      const b = await call(tech, h, real).catch((e: { code: string; message: string }) => `${e.code}: ${e.message}`)
      expect(b, h.name).toBe(a)
    }
  })

  it("the admin's live data for a tech holds nothing of the colleague's", async () => {
    const data = JSON.stringify(await getLiveAdminData(as(tech)))
    for (const m of [f.visit, f.job, f.customer, f.property, f.invoice, f.payment, f.photo, SECRET.email, SECRET.lastName, SECRET.address, SECRET.gate, SECRET.phone, tech2.email, THEM]) expect(mentions(data, m), m).toBe(false)
    expect(data).toContain(mine.id)
  })
})

describe("a tech's own typed text that names no visit", () => {
  it("is in their message list for that customer, as it is in the thread; a colleague's customer's is not", async () => {
    await db.insert(s.messageLog).values([
      { organizationId: ORG, customerId: mine.customerId, channel: "sms", kind: "note", key: "mine-no-visit", to: "+13035550111", body: "Typed from the customer page", status: "sent" },
      { organizationId: ORG, customerId: f.customer, channel: "sms", kind: "note", key: "theirs-no-visit", to: SECRET.phone, body: "Not for Tess", status: "sent" },
    ])
    const bodies = (await call(tech, messagesList, { limit: 100 })).data.map((m: { body: string }) => m.body)
    expect(bodies).toContain("Typed from the customer page")
    expect(bodies).not.toContain("Not for Tess")
    await db.delete(s.messageLog).where(inArray(s.messageLog.key, ["mine-no-visit", "theirs-no-visit"]))
  })
})

describe("everyone else is unchanged", () => {
  it("an admin and a legacy owner reach every record and every admin-only call", async () => {
    for (const who of [owner, legacyOwner]) {
      expect((await call(who, visitsGet, { id: f.visit })).property).toMatchObject({ gateCode: SECRET.gate })
      expect((await call(who, customersGet, { id: f.customer })).email).toBe(SECRET.email)
      expect((await call(who, visitsList, { limit: 100 })).data.length).toBeGreaterThan(2)
      expect((await call(who, peopleList, {})).data.map((p: { id: string }) => p.id)).toEqual(expect.arrayContaining([ME, THEM]))
      expect((await call(who, scheduleWeek, { from: TODAY })).people.map((p: { id: string }) => p.id)).toEqual(expect.arrayContaining([ME, THEM]))
      expect((await call(who, settingsGet, {})).billing).toBeTruthy()
      expect((await call(who, settingsChangesList, { limit: 10 })).data).toBeInstanceOf(Array)
      expect((await call(who, visitsMove, { id: f.visit, personId: THEM, scheduledOn: TODAY, notify: false, confirm: true })).personId).toBe(THEM)
    }
    expect((await call(owner, peopleUpdate, { id: THEM, phone: "+13035550155" })).id).toBe(THEM)
    const before = (await call(owner, settingsGet, {})).billing
    expect((await call(owner, settingsUpdate, { section: "billing", value: before })).billing).toEqual(before)
  })

  it("a key keeps exactly its scopes: a write key refunds and voids nothing, a read key writes nothing, a collect key only collects", async () => {
    await expect(call(writeKey, paymentsRefund, { paymentId: f.payment })).rejects.toMatchObject(forbidden)
    await expect(call(writeKey, invoicesCancel, { id: f.invoice })).rejects.toMatchObject(forbidden)
    await expect(call(writeKey, settingsUpdate, { section: "billing", value: {} })).rejects.toMatchObject(forbidden)
    await expect(call(readKey, customersUpdate, { id: f.customer, firstName: "x" })).rejects.toMatchObject(forbidden)
    await expect(call(key("collect"), customersUpdate, { id: f.customer, firstName: "x" })).rejects.toMatchObject(forbidden)
    // a key is not narrowed to anyone's visits
    expect((await call(readKey, visitsGet, { id: f.visit })).id).toBe(f.visit)
    expect((await call(writeKey, customersGet, { id: f.customer })).email).toBe(SECRET.email)
    expect((await call(adminKey, peopleList, {})).data.length).toBeGreaterThan(2)
    expect((await call(key("collect"), visitsMarkClosed, { id: f.visit })).status).toBe("completed")
    await db.update(s.visit).set({ status: "scheduled", completedOn: null }).where(eq(s.visit.id, f.visit))
  })
})

describe("Jev, which is on no list of calls (docs/JEV.md)", () => {
  beforeEach(() => {
    vi.stubEnv("APP_JEV", "on")
    vi.stubGlobal("fetch", pretendFetch)
    vi.stubEnv("AI_GATEWAY_API_KEY", "vck_pretend")
    play()
  })
  it("answers not found for a colleague's visit or property, before any model is asked", async () => {
    await expect(call(tech, jevPickDays, { visitIds: [mine.id, f.visit] })).rejects.toMatchObject(notFound)
    await expect(call(tech, jevPickTime, { serviceKey, propertyId: f.property })).rejects.toMatchObject(notFound)
    expect(model.calls).toEqual([])
  })
  it("chooses only among the tech's own times", async () => {
    play(choose((sent) => ({ job: sent.questions[0]!.choices[0]!.value })))
    const { pick } = await call(tech, jevPickTime, { serviceKey, town: "Erie" })
    expect(pick?.personId ?? ME).toBe(ME)
    expect(new Set([...JSON.stringify(model.calls[0]).matchAll(/person (P\d)/g)].map((m) => m[1])).size).toBeLessThanOrEqual(1)
  })
})
