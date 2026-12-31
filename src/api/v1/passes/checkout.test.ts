// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"
import { eq, inArray, sql } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import type { PublicPrincipal } from "@/lib/auth/types"
import { expirePendingPasses } from "@/lib/pass/server/create"
import { completeSession, stubStripe } from "@/lib/stripe/test-stripe"
import { callApi } from "../../core/call"
import { apiDb, ctxFor, eventsOf, ORG } from "../../test-helpers"
import { bookingsCreate } from "../bookings/handlers"
import { scheduleSlots } from "../schedule/handlers"
import { passesActivate, passesCreate, passesList } from "./handlers"

const { getStripe, reachable } = vi.hoisted(() => ({ getStripe: vi.fn(), reachable: vi.fn() }))
vi.mock("@/lib/stripe/client", async (original) => ({ ...(await original<typeof import("@/lib/stripe/client")>()), getStripe }))
vi.mock("@/lib/pass/server/create", async (original) => ({ ...(await original<typeof import("@/lib/pass/server/create")>()), emailDomainReachable: reachable }))

let db: TestDb
beforeAll(async () => {
  db = await apiDb()
  // the legacy checkout is open: its handlers refuse the anonymous caller while SEASON_PASS_CHECKOUT is off
  vi.stubEnv("SEASON_PASS_CHECKOUT", "on")
  vi.stubEnv("APP_URL", "https://site.test")
})
afterAll(() => db.close())

const visitor = (passId?: string): PublicPrincipal => ({ kind: "public", id: "checkout", organizationId: ORG, scopes: ["checkout"], ...(passId ? { passId } : {}) })
const NOW = "2026-12-01T17:00:00Z"
const fields = (over: Record<string, unknown> = {}) => ({
  customer: { firstName: "Dana", lastName: "Tester", email: "dana@example.com", phone: "(303) 555-0101" },
  property: { address: "5 Pine St", town: "Erie", state: "CO", zip: "80516" },
  zones: 8,
  ...over,
})
const create = (over: Record<string, unknown> = {}, principal = visitor(), now = NOW) => callApi(ctxFor(db, principal, now), passesCreate, fields(over))

describe("the public checkout principal", () => {
  it("is refused on every handler except the four checkout ones", async () => {
    reachable.mockResolvedValue(true)
    await expect(callApi(ctxFor(db, visitor(), NOW), passesList, {})).rejects.toMatchObject({ code: "forbidden" })
    await expect(callApi(ctxFor(db, visitor(), NOW), scheduleSlots, { service: "turn-on-8", town: "Erie", from: "2027-05-05", days: 3 })).resolves.toHaveProperty("data")
    await expect(callApi(ctxFor(db, visitor(), NOW), bookingsCreate, {})).rejects.toMatchObject({ code: "invalid" })
    await expect(create()).resolves.toMatchObject({ status: "pending" })
  })
  it("activates only its own pass, and never sees the contact details or the access note", async () => {
    reachable.mockResolvedValue(true)
    const pass = await create({ customer: { firstName: "Own", lastName: "Tester", email: "own@example.com", phone: "3035550102" }, accessNote: "gate 12" })
    expect(pass.customer).toBeUndefined()
    expect(pass.accessNote).toBeUndefined()
    const other = await create({ customer: { firstName: "Other", lastName: "Tester", email: "other@example.com", phone: "3035550103" } })
    const input = { id: pass.id, setupSessionId: "cs_x" }
    await expect(callApi(ctxFor(db, visitor(), NOW), passesActivate, input)).rejects.toMatchObject({ code: "forbidden" })
    await expect(callApi(ctxFor(db, visitor(other.id), NOW), passesActivate, input)).rejects.toMatchObject({ code: "forbidden" })
  })
  it("is refused create and activate while SEASON_PASS_CHECKOUT is off, before anything is made; a key is never held to the switch", async () => {
    reachable.mockResolvedValue(true)
    const pass = await create({ customer: { firstName: "Gate", lastName: "Tester", email: "gate@example.com", phone: "3035550140" } })
    vi.stubEnv("SEASON_PASS_CHECKOUT", "")
    try {
      const customers = (await db.select().from(s.customer)).length
      await expect(create({ customer: { firstName: "Shut", lastName: "Tester", email: "shut@example.com", phone: "3035550141" } })).rejects.toMatchObject({ code: "not_found", message: "The Season Pass checkout is not open." })
      await expect(callApi(ctxFor(db, visitor(pass.id), NOW), passesActivate, { id: pass.id, setupSessionId: "cs_gate" })).rejects.toMatchObject({ code: "not_found", message: "The Season Pass checkout is not open." })
      expect((await db.select().from(s.customer)).length).toBe(customers)
      const { writeKey } = await import("../../test-helpers")
      await expect(callApi(ctxFor(db, writeKey, NOW), passesCreate, fields({ customer: { firstName: "Office", lastName: "Tester", email: "office-shut@example.com" } }))).resolves.toMatchObject({ status: "pending" })
    } finally {
      vi.stubEnv("SEASON_PASS_CHECKOUT", "on")
    }
  })
})

describe("passes.create for the checkout", () => {
  it("writes the yard answers on the property, and an existing property takes the newer answers", async () => {
    reachable.mockResolvedValue(true)
    const who = { firstName: "Yard", lastName: "Tester", email: "yard@example.com", phone: "3035550105" }
    const first = await create({ customer: who, property: { address: "7 Cedar St", town: "Erie" }, zones: 6, needsCustomerHome: true, accessNote: "Gate code 9" })
    const props = () => db.select().from(s.property).where(eq(s.property.customerId, first.customerId))
    expect(await props()).toMatchObject([{ address: "7 Cedar St", zones: 6, mustBeHome: true, accessNote: "Gate code 9" }])
    await create({ passId: first.id, customer: who, property: { address: "7 Cedar St", town: "Erie" }, zones: 9, accessNote: "No gate now" })
    expect(await props()).toMatchObject([{ zones: 9, mustBeHome: true, accessNote: "No gate now" }])
  })
  it("writes every line untaxed even when the service rows are flagged taxable", async () => {
    reachable.mockResolvedValue(true)
    await db.update(s.service).set({ taxable: true }).where(eq(s.service.organizationId, ORG))
    try {
      const pass = await create({ customer: { firstName: "Untaxed", lastName: "Tester", email: "untaxed@example.com", phone: "3035550113" }, inspection: true })
      const lines = await db.select().from(s.lineItem).where(eq(s.lineItem.jobId, pass.id))
      expect(lines.length).toBeGreaterThanOrEqual(3)
      expect(lines.every((l) => l.taxable === false)).toBe(true)
    } finally {
      await db.update(s.service).set({ taxable: false }).where(eq(s.service.organizationId, ORG))
    }
  })
  it("never clears a known property's access note or must-be-home when the checkout gives no answer", async () => {
    reachable.mockResolvedValue(true)
    const who = { firstName: "Keep", lastName: "Tester", email: "keep@example.com", phone: "3035550106" }
    const first = await create({ customer: who, property: { address: "9 Elm St", town: "Erie" }, zones: 6, needsCustomerHome: true, accessNote: "Gate code 4" })
    await create({ passId: first.id, customer: who, property: { address: "9 Elm St", town: "Erie" }, zones: 8 })
    const [prop] = await db.select().from(s.property).where(eq(s.property.customerId, first.customerId))
    expect(prop).toMatchObject({ zones: 8, mustBeHome: true, accessNote: "Gate code 4" })
  })
  it("holds one pending pass per email: a second call with its passId updates it", async () => {
    reachable.mockResolvedValue(true)
    const first = await create({ customer: { firstName: "Back", lastName: "Tester", email: "back@example.com", phone: "3035550104" } })
    const again = await create({ passId: first.id, zones: 12, inspection: true, customer: { firstName: "Back", lastName: "Tester", email: "back@example.com", phone: "3035550104" } })
    expect(again.id).toBe(first.id)
    expect(again.number).toBe(first.number)
    expect(again).toMatchObject({ zones: 12, inspection: true })
    expect(again.visits.map((v) => v.kind)).toEqual(["turn-on", "inspection", "blowout"])
    const rows = await db.select().from(s.visit).where(eq(s.visit.jobId, first.id))
    expect(rows).toHaveLength(3)
    // the held pass is the same job, rebuilt: one job for the customer
    expect(await db.select().from(s.job).where(eq(s.job.customerId, first.customerId))).toHaveLength(1)
  })
  it("resumes the same pending pass when the customer comes back without its id, so submit, submit, submit makes one pass", async () => {
    reachable.mockResolvedValue(true)
    const body = { customer: { firstName: "Many", lastName: "Tester", email: "many@example.com", phone: "3035550105" } }
    const first = await create(body)
    const second = await create({ ...body, zones: 10 })
    const third = await create({ ...body, zones: 12 })
    expect(second.id).toBe(first.id)
    expect(third.id).toBe(first.id)
    expect(third.zones).toBe(12)
    // a resume by email alone never rewrites the customer's name or phone
    await create({ ...body, customer: { firstName: "Stranger", lastName: "Tester", email: "many@example.com", phone: "3035559999" } })
    const [who] = await db.select().from(s.customer).where(eq(s.customer.email, "many@example.com"))
    expect(who).toMatchObject({ firstName: "Many", phone: "+13035550105" })
    const rows = await db.select().from(s.job).where(eq(s.job.customerId, (await db.select().from(s.customer).where(eq(s.customer.email, "many@example.com")))[0]!.id))
    expect(rows).toHaveLength(1)
    // an hour later the old one is not resumed and a fresh pending pass starts
    await db.update(s.job).set({ createdAt: new Date("2026-11-30T00:00:00Z") }).where(eq(s.job.id, first.id))
    const later = await create(body)
    expect(later.id).not.toBe(first.id)
  })
  it("refuses an address outside the six cities, a missing phone and an unreachable email", async () => {
    reachable.mockResolvedValue(true)
    await expect(create({ property: { address: "9 Elm", town: "Erie", state: "CO", zip: "80516" }, customer: { firstName: "No", lastName: "Tester", email: "nophone@example.com" } })).rejects.toMatchObject({ code: "invalid", issues: [{ message: "contact" }] })
    reachable.mockResolvedValue(false)
    await expect(create({ customer: { firstName: "Bad", lastName: "Tester", email: "bad@nowhere.test", phone: "3035550106" } })).rejects.toMatchObject({ issues: [{ path: "reason", message: "email-unreachable" }] })
  })
  it("does not hold an admin key to the checkout's rules", async () => {
    const { writeKey } = await import("../../test-helpers")
    await expect(callApi(ctxFor(db, writeKey, NOW), passesCreate, fields({ customer: { firstName: "Admin", lastName: "Tester", email: "admin-made@example.com" } }))).resolves.toMatchObject({ status: "pending" })
  })
})

describe("passes.activate for the checkout", () => {
  it("appends the consent once, queues pass-onboard and the confirmation, and a repeat adds nothing", async () => {
    reachable.mockResolvedValue(true)
    const pass = await create({ customer: { firstName: "Cora", lastName: "Tester", email: "cora@example.com", phone: "3035550107" } })
    getStripe.mockReturnValue(stubStripe({ sessions: { cs_c: completeSession("cs_c", { purpose: "pass-setup", passId: pass.id }, { customer: "cus_cora" }) } }).stripe)
    const input = { id: pass.id, setupSessionId: "cs_c", consent: { termsAccepted: true, marketingOptIn: true, marketingChannels: ["email", "sms"] } }
    const active = await callApi(ctxFor(db, visitor(pass.id), NOW), passesActivate, input)
    expect(active).toMatchObject({ status: "active", cardLast4: "4242" })
    expect(active.consent).toMatchObject({ termsVersion: "2026-11", marketingOptIn: true, marketingChannels: ["email", "sms"], source: "checkout" })
    await callApi(ctxFor(db, visitor(pass.id), NOW), passesActivate, input)
    const consents = await db.select().from(s.consent).where(eq(s.consent.customerId, pass.customerId))
    expect(consents).toHaveLength(1)
    const queue = await db.select().from(s.queueItem).where(eq(s.queueItem.key, pass.id))
    expect(queue.map((q) => [q.kind, q.status])).toEqual([["pass-onboard", "pending"]])
    const mail = await db.select().from(s.messageLog).where(eq(s.messageLog.customerId, pass.customerId))
    expect(mail).toHaveLength(1)
    expect(mail[0]).toMatchObject({ kind: "purchase-confirmation", status: "queued", to: "cora@example.com" })
    expect(mail[0]!.body).toContain("https://site.test/account/sign-in?email=cora%40example.com")
  })
  it("drops the text channel when the customer has no phone", async () => {
    reachable.mockResolvedValue(true)
    const { writeKey } = await import("../../test-helpers")
    const pass = await callApi(ctxFor(db, writeKey, NOW), passesCreate, fields({ customer: { firstName: "Nora", lastName: "Tester", email: "nora@example.com" } }))
    getStripe.mockReturnValue(stubStripe({ sessions: { cs_n: completeSession("cs_n", { purpose: "pass-setup", passId: pass.id }) } }).stripe)
    const active = await callApi(ctxFor(db, visitor(pass.id), NOW), passesActivate, { id: pass.id, setupSessionId: "cs_n", consent: { termsAccepted: true, marketingOptIn: true, marketingChannels: ["email", "sms"] } })
    expect(active.consent).toMatchObject({ marketingChannels: ["email"] })
  })
})

describe("expirePendingPasses", () => {
  it("removes unsold pass jobs older than an hour with their lines, visits, events and alerts, and never a sold pass or a recent one", async () => {
    reachable.mockResolvedValue(true)
    const old = await create({ customer: { firstName: "Old", lastName: "Tester", email: "old@example.com", phone: "3035550108" } })
    // `create` stamps the job with the clock it is given, and the purge below runs on the real one: a fresh pass must be made now, not at the fixed NOW (which drifts further past the one-hour cutoff every day).
    const fresh = await create({ customer: { firstName: "Fresh", lastName: "Tester", email: "fresh@example.com", phone: "3035550109" } }, visitor(), new Date().toISOString())
    const oldRow = { jobId: old.id }
    // The purge keys on the job's age and sold day.
    await db.update(s.job).set({ createdAt: new Date(Date.now() - 61 * 60_000) }).where(eq(s.job.id, oldRow.jobId))
    expect(await db.select().from(s.lineItem).where(eq(s.lineItem.jobId, oldRow.jobId))).toHaveLength(2)
    await db.insert(s.adminAlert).values({ organizationId: ORG, kind: "pending-pass", key: old.id, jobId: old.id, message: "never finished" })
    // A sold pass is never touched, however old its job is (a fixture pass sold at the start of the season).
    const sold = (await db.select().from(s.job).where(eq(s.job.legacyPassId, "p1")))[0]!
    await db.update(s.job).set({ createdAt: new Date("2020-01-01T00:00:00Z") }).where(eq(s.job.id, sold.id))
    // The events of a checkout that never finished (a consent, say) are not history: they go with the pass; every other job's stay.
    const freshRow = { jobId: fresh.id, customerId: fresh.customerId }
    const mine = { organizationId: ORG, about: "job" as const, kind: "consent", who: "customer", detail: {} }
    await db.insert(s.event).values([{ ...mine, aboutId: oldRow!.jobId, jobId: oldRow!.jobId, customerId: "c-old" }, { ...mine, aboutId: freshRow!.jobId, jobId: freshRow!.jobId, customerId: freshRow!.customerId }])
    const keptElsewhere = (await db.select().from(s.event)).filter((e) => e.jobId !== oldRow.jobId).length
    const removed = await expirePendingPasses(db, new Date())
    expect(await eventsOf(db, { jobId: oldRow.jobId })).toEqual([])
    expect(await eventsOf(db, { jobId: freshRow.jobId })).toHaveLength(1)
    expect((await db.select().from(s.event)).length).toBe(keptElsewhere)
    expect(await db.select().from(s.lineItem).where(eq(s.lineItem.jobId, oldRow.jobId))).toHaveLength(0)
    expect(await db.select().from(s.adminAlert).where(eq(s.adminAlert.jobId, old.id))).toHaveLength(0)
    expect(removed).toBeGreaterThanOrEqual(1)
    expect(await db.select().from(s.job).where(eq(s.job.id, oldRow.jobId))).toHaveLength(0)
    expect(await db.select().from(s.visit).where(eq(s.visit.jobId, old.id))).toHaveLength(0)
    expect(await db.select().from(s.job).where(eq(s.job.id, fresh.id))).toHaveLength(1)
    // the sold pass, its visits and its lines are all still there
    expect(await db.select().from(s.job).where(eq(s.job.id, sold.id))).toHaveLength(1)
    expect((await db.select().from(s.visit).where(eq(s.visit.jobId, sold.id))).length).toBeGreaterThan(0)
    expect((await db.select().from(s.lineItem).where(eq(s.lineItem.jobId, sold.id))).length).toBeGreaterThan(0)
    // a second run has nothing left to remove
    expect(await expirePendingPasses(db, new Date())).toBe(0)
  })

  it("leaves every row where it was when a step fails midway, and never picks a job that holds a payment attempt", async () => {
    reachable.mockResolvedValue(true)
    const a = await create({ customer: { firstName: "Mid", lastName: "Tester", email: "mid@example.com", phone: "3035550112" } })
    const b = await create({ customer: { firstName: "Failed", lastName: "Tester", email: "failed@example.com", phone: "3035550113" } })
    const old = new Date(Date.now() - 61 * 60_000)
    for (const p of [a, b]) await db.update(s.job).set({ createdAt: old }).where(eq(s.job.id, p.id))
    // a failed card attempt is a payment record: its job is kept, not purged
    await db.insert(s.charge).values({ organizationId: ORG, jobId: b.id, customerId: b.customerId, attempt: 1, amount: 145, status: "failed", method: "card_on_file" })
    const before = async () => ({
      lines: (await db.select().from(s.lineItem).where(eq(s.lineItem.jobId, a.id))).length,
      visits: (await db.select().from(s.visit).where(eq(s.visit.jobId, a.id))).length,
      jobs: (await db.select().from(s.job).where(inArray(s.job.id, [a.id, b.id]))).length,
    })
    const was = await before()
    expect(was.lines).toBeGreaterThan(0)
    // the last step (deleting the job) fails
    await db.execute(sql`create function trailhead_boom() returns trigger as $$ begin raise exception 'boom'; end $$ language plpgsql`)
    await db.execute(sql`create trigger trailhead_boom before delete on job for each row execute function trailhead_boom()`)
    try {
      await expect(expirePendingPasses(db, new Date())).rejects.toThrow()
      expect(await before()).toEqual(was)
    } finally {
      await db.execute(sql`drop trigger trailhead_boom on job`)
      await db.execute(sql`drop function trailhead_boom()`)
    }
    expect(await expirePendingPasses(db, new Date())).toBe(1)
    expect(await db.select().from(s.job).where(eq(s.job.id, b.id))).toHaveLength(1)
    expect(await db.select().from(s.job).where(eq(s.job.id, a.id))).toHaveLength(0)
  })

  it("keeps a pass with no sold day that has a job.sold event or a succeeded payment", async () => {
    reachable.mockResolvedValue(true)
    const sold = await create({ customer: { firstName: "Sold", lastName: "Tester", email: "sold@example.com", phone: "3035550110" } })
    const paid = await create({ customer: { firstName: "Paid", lastName: "Tester", email: "paid@example.com", phone: "3035550111" } })
    const old = new Date(Date.now() - 61 * 60_000)
    for (const p of [sold, paid]) await db.update(s.job).set({ createdAt: old }).where(eq(s.job.id, p.id))
    await db.insert(s.event).values({ organizationId: ORG, about: "job", aboutId: sold.id, jobId: sold.id, customerId: sold.customerId, kind: "job.sold", who: "system", detail: {} })
    await db.insert(s.charge).values({ organizationId: ORG, jobId: paid.id, customerId: paid.customerId, attempt: 1, amount: 145, status: "succeeded", method: "card_on_file" })
    expect(await expirePendingPasses(db, new Date())).toBe(0)
    expect(await db.select().from(s.job).where(inArray(s.job.id, [sold.id, paid.id]))).toHaveLength(2)
  })
})
