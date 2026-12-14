// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import type { PublicPrincipal } from "@/lib/auth/types"
import { SLOT_REFUSAL } from "@/lib/scheduling/server/book-time"
import { HOLD_MINUTES, MAX_HELD_SLOTS } from "@/lib/scheduling/server/holds"
import { holdDaysWith, problemOf } from "@/lib/pass/server/checkout"
import { callApi } from "../../core/call"
import { ApiError } from "../../core/errors"
import { makeCtx } from "../../core/context"
import { resetPublicRate } from "../../core/public-rate"
import { apiDb, jobIdOfPassId, ORG, passJobOf } from "../../test-helpers"
import { scheduleHold, scheduleOfferDays } from "../schedule/handlers"
import type { OfferOut } from "../schedule/offers"
import { passesCreate } from "./handlers"

const reachable = vi.hoisted(() => vi.fn())
vi.mock("@/lib/pass/server/create", async (original) => ({ ...(await original<typeof import("@/lib/pass/server/create")>()), emailDomainReachable: reachable }))

let db: TestDb
beforeAll(async () => {
  db = await apiDb()
  reachable.mockResolvedValue(true)
  vi.stubEnv("APP_URL", "https://site.test")
  vi.stubEnv("API_KEY_PEPPER", "test-pepper-not-a-real-secret")
  const owner = (await passJobOf(db, "p1")).customerId
  await db.update(s.customer).set({ email: "p1@example.com", stripePaymentMethodId: "pm_old" }).where(eq(s.customer.id, owner))
})
afterAll(() => db.close())
beforeEach(async () => {
  resetPublicRate()
  vi.stubEnv("APP_URL", "https://site.test")
  vi.stubEnv("SEASON_PASS_CHECKOUT", "on")
  await db.delete(s.slotHold)
})

const NOW = "2026-12-01T17:00:00Z"
const visitor = (extra: Partial<PublicPrincipal> = {}): PublicPrincipal => ({ kind: "public", id: "checkout", organizationId: ORG, scopes: ["checkout"], ...extra })
const as = (ip: string, now = NOW, extra: Partial<PublicPrincipal> = {}) => makeCtx(db, visitor(extra), { now: new Date(now), clientIp: ip })
const key = (n: string) => `pass-key-${n}-0123456789`
type Kind = "turn-on" | "blowout"
/** The open slots (day, person, start) of one visit kind, soonest first, as the days step offers them. */
// The checkout visitor is never told who is free (scheduler design 5.2): its offers carry the day and the start. These tests name the person of each start (read as the office, same
// rule) because they test one person's slot being held; `a stranger`'s tests below pass no person, the way the checkout does.
const staffView = async (kind: Kind, season: number, zones: number, now: string) => (await callApi(makeCtx(db, { kind: "api-key", id: "k-read", organizationId: ORG, scopes: ["read"] }, { now: new Date(now) }), scheduleOfferDays, { town: "Erie", kind, season, zones })).offers as OfferOut[]
const personAt = (staff: OfferOut[], day: string, start: string) => staff.find((o) => o.day === day)?.slots.find((x) => x.start === start)?.personId
const slotsOf = async (kind: Kind, season = 2027, ip = "9.9.9.9") => {
  const { offers } = await callApi(as(ip), scheduleOfferDays, { town: "Erie", kind, season, zones: 8 })
  const staff = await staffView(kind, season, 8, NOW)
  return offers.flatMap((o) => o.slots.map((x) => ({ kind, day: o.day, personId: personAt(staff, o.day, x.start) ?? "", start: x.start })))
}
const holdBody = (slot: { kind: Kind; day: string; personId: string; start: string }) => ({ kind: slot.kind, town: "Erie" as const, zones: 8, season: 2027, day: slot.day, start: slot.start, personId: slot.personId || undefined })
const hold = (ctx: ReturnType<typeof as>, k: string, slots: Parameters<typeof holdBody>[0][]) => callApi(ctx, scheduleHold, { bookingKey: key(k), purpose: "season-pass", slots: slots.map(holdBody) })
let n = 0
const create = (ctx: ReturnType<typeof as>, days: { kind: Kind; day: string; personId: string; start: string }[], email = `holds${++n}@example.com`) =>
  callApi(ctx, passesCreate, { customer: { firstName: "Dana", lastName: "Tester", email, phone: "(303) 555-0101" }, property: { address: "5 Pine St", town: "Erie", state: "CO", zip: "80516" }, zones: 8, days: days.map((d) => ({ ...d, personId: d.personId || undefined })) })
const heldRows = () => db.select().from(s.slotHold)

describe("a Season Pass hold's own flag", () => {
  it("is open to the checkout while its flag is on, even with the booking form off, and a booking hold stays closed", async () => {
    vi.stubEnv("APP_BOOKING_FORM", "")
    const [slot] = await slotsOf("turn-on")
    expect((await hold(as("1.1.1.1"), "a", [slot!])).holds).toHaveLength(1)
    await expect(callApi(as("1.1.1.1"), scheduleHold, { bookingKey: key("b"), slots: [holdBody(slot!)] })).rejects.toMatchObject({ code: "not_found", message: "Online booking is not open." })
  })

  it("is closed to the anonymous caller while the checkout flag is off, and the booking form's flag does not open it", async () => {
    vi.stubEnv("SEASON_PASS_CHECKOUT", "")
    vi.stubEnv("APP_BOOKING_FORM", "on")
    const [slot] = await slotsOf("turn-on")
    await expect(hold(as("1.1.1.1"), "a", [slot!])).rejects.toMatchObject({ code: "not_found" })
    expect(await heldRows()).toHaveLength(0)
  })

  it("is for the pass's own visits only", async () => {
    const [slot] = await slotsOf("turn-on")
    await expect(callApi(as("1.1.1.1"), scheduleHold, { bookingKey: key("a"), purpose: "season-pass", slots: [{ ...holdBody(slot!), kind: "repair" }] })).rejects.toMatchObject({ code: "invalid" })
  })
})

describe("the checkout's holds and passes.create", () => {
  it("books the held times with their exact starts and uses the holds up", async () => {
    const [turnOn] = await slotsOf("turn-on")
    const [blowout] = await slotsOf("blowout")
    const ctx = as("2.2.2.2")
    await hold(ctx, "a", [turnOn!, blowout!])
    expect(await heldRows()).toHaveLength(2)
    // a stranger is not offered a held time, and cannot take it
    expect((await slotsOf("turn-on", 2027, "8.8.8.8")).some((x) => x.day === turnOn!.day && x.start === turnOn!.start && x.personId === turnOn!.personId)).toBe(false)
    const pass = await create(ctx, [turnOn!, blowout!])
    const rows = await db.select().from(s.visit).where(eq(s.visit.jobId, pass.id))
    expect(rows.find((v) => v.kind === "turn-on")).toMatchObject({ scheduledOn: turnOn!.day, startTime: turnOn!.start, startChosenBy: "customer", personId: turnOn!.personId })
    expect(rows.find((v) => v.kind === "blowout")).toMatchObject({ scheduledOn: blowout!.day, startTime: blowout!.start, startChosenBy: "customer" })
    expect(await heldRows()).toHaveLength(0)
  })

  it("a visitor who is never told who is free holds and books a time with no person: the open slot at that start names its own", async () => {
    const [turnOn] = await slotsOf("turn-on")
    const ctx = as("2.2.2.3")
    const held = await callApi(ctx, scheduleHold, { bookingKey: key("np"), purpose: "season-pass", slots: [{ kind: "turn-on", town: "Erie", zones: 8, season: 2027, day: turnOn!.day, start: turnOn!.start }] })
    // the answer names no person either
    expect(held.holds).toEqual([{ day: turnOn!.day, start: turnOn!.start, expiresAt: held.expiresAt }])
    expect(await heldRows()).toHaveLength(1)
    const pass = await callApi(ctx, passesCreate, { customer: { firstName: "No", lastName: "Person", email: "noperson@example.com", phone: "(303) 555-0102" }, property: { address: "6 Pine St", town: "Erie", state: "CO", zip: "80516" }, zones: 8, days: [{ kind: "turn-on", day: turnOn!.day, start: turnOn!.start }] })
    const visit = (await db.select().from(s.visit).where(eq(s.visit.jobId, pass.id))).find((v) => v.kind === "turn-on")!
    expect(visit).toMatchObject({ scheduledOn: turnOn!.day, startTime: turnOn!.start, startChosenBy: "customer" })
    expect(visit.personId).toBe(turnOn!.personId)
    expect(await heldRows()).toHaveLength(0)
  })

  it("holds up to the three visit times of a pass under the per-caller limit, and a second checkout from the same address is held to the limit in all", async () => {
    const turnOn = await slotsOf("turn-on")
    const blowout = await slotsOf("blowout")
    const ctx = as("3.3.3.3")
    await hold(ctx, "a", [turnOn[0]!, turnOn[1]!, blowout[0]!])
    expect(await heldRows()).toHaveLength(3)
    expect(MAX_HELD_SLOTS).toBeGreaterThanOrEqual(3)
    await expect(hold(ctx, "b", [turnOn[2]!, turnOn[3]!])).rejects.toMatchObject({ code: "rate_limited" })
    expect(await heldRows()).toHaveLength(3)
  })

  it("refuses with the app's own sentence when another caller took the time first, makes no scheduled visit, and the customer can pick again", async () => {
    const all = await slotsOf("turn-on")
    const first = all[0]!
    // another day, so the held time's neighbours do not matter
    const second = all.find((x) => x.day !== first.day)!
    await hold(as("4.4.4.4"), "mine", [first])
    // somebody else's hold is refused outright, and a create for that time from them is too
    await expect(hold(as("5.5.5.5"), "theirs", [first])).rejects.toMatchObject({ code: "unprocessable", message: SLOT_REFUSAL })
    const ctx = as("5.5.5.5")
    await expect(create(ctx, [first])).rejects.toMatchObject({ code: "unprocessable", message: SLOT_REFUSAL })
    // the holder's hold is untouched, and the other caller picks another time
    expect(await heldRows()).toHaveLength(1)
    const pass = await create(ctx, [second])
    expect((await db.select().from(s.visit).where(eq(s.visit.jobId, pass.id))).find((v) => v.kind === "turn-on")).toMatchObject({ startTime: second.start })
  })

  it("lets the time go when the hold runs out: another caller books it", async () => {
    const [first] = await slotsOf("turn-on")
    await hold(as("6.6.6.6"), "mine", [first])
    const later = new Date(Date.parse(NOW) + (HOLD_MINUTES + 1) * 60_000).toISOString()
    const pass = await create(as("7.7.7.7", later), [first])
    expect((await db.select().from(s.visit).where(eq(s.visit.jobId, pass.id))).find((v) => v.kind === "turn-on")).toMatchObject({ scheduledOn: first!.day, startTime: first!.start })
  })

  it("books a time with no hold of its own (the hold is best effort) when it is still open", async () => {
    const [first] = await slotsOf("turn-on")
    const pass = await create(as("8.1.1.1"), [first])
    expect((await db.select().from(s.visit).where(eq(s.visit.jobId, pass.id))).find((v) => v.kind === "turn-on")).toMatchObject({ startTime: first!.start })
  })
})

describe("the renewal checkout", () => {
  const RENEWED = "2027-11-02T17:00:00Z"
  const renewCtx = (ip: string) => as(ip, RENEWED, { renewPassId: "p1" })
  const renewSlots = async (kind: Kind) => {
    const { offers } = await callApi(as("9.9.9.9", RENEWED), scheduleOfferDays, { town: "Erie", kind, season: 2028, zones: 6 })
    const staff = await staffView(kind, 2028, 6, RENEWED)
    return offers.flatMap((o) => o.slots.map((x) => ({ kind, day: o.day, personId: personAt(staff, o.day, x.start) ?? "", start: x.start })))
  }
  const renew = (ctx: ReturnType<typeof renewCtx>, days: { kind: Kind; day: string; personId: string; start: string }[]) =>
    callApi(ctx, passesCreate, { renewOf: "p1", customer: { firstName: "Andrea", lastName: "Anderson", email: "p1@example.com", phone: "3035550101" }, property: { address: "5 Pine St", town: "Erie", state: "CO", zip: "80516" }, zones: 6, days, consent: { termsAccepted: true as const, marketingOptIn: false, marketingChannels: [] } })

  it("consumes the hold and books the exact time; a taken time is refused before the season is sold", async () => {
    const [a, b] = await renewSlots("turn-on")
    await callApi(renewCtx("1.2.3.4"), scheduleHold, { bookingKey: key("renew"), purpose: "season-pass", slots: [{ ...holdBody(a!), zones: 6, season: 2028 }] })
    await expect(renew(renewCtx("4.3.2.1"), [a!])).rejects.toMatchObject({ code: "unprocessable", message: SLOT_REFUSAL })
    const jobs = (await db.select().from(s.job).where(eq(s.job.renewsJobId, await jobIdOfPassId(db, "p1")))).length
    expect(jobs).toBe(0)
    const pass = await renew(renewCtx("1.2.3.4"), [a!])
    expect(pass.visits.find((v) => v.kind === "turn-on")).toMatchObject({ status: "scheduled", scheduledOn: a!.day, startTime: a!.start })
    expect(await heldRows()).toHaveLength(0)
    expect(b).toBeDefined()
  })
})

describe("the checkout's server side", () => {
  it("holdDaysWith holds the tapped times best effort, and answers false (never throws) for a refusal or nothing to hold", async () => {
    const [slot] = await slotsOf("turn-on")
    const deps = (ip: string) => ({ ctx: async () => as(ip), stripe: () => { throw new Error("no stripe") } })
    expect(await holdDaysWith(deps("1.9.9.9"), { key: key("x"), town: "Erie", zones: 8, season: 2027, days: [{ kind: "turn-on", day: slot!.day, personId: slot!.personId, start: slot!.start }] })).toBe(true)
    expect(await heldRows()).toHaveLength(1)
    // taken: another caller's hold on it
    expect(await holdDaysWith(deps("1.9.9.8"), { key: key("y"), town: "Erie", zones: 8, season: 2027, days: [{ kind: "turn-on", day: slot!.day, personId: slot!.personId, start: slot!.start }] })).toBe(false)
    expect(await holdDaysWith(deps("1.9.9.9"), { key: key("x"), town: "Erie", zones: 8, season: 2027, days: [] })).toBe(false)
    vi.stubEnv("SEASON_PASS_CHECKOUT", "")
    expect(await holdDaysWith(deps("1.9.9.7"), { key: key("z"), town: "Erie", zones: 8, season: 2027, days: [{ kind: "turn-on", day: slot!.day, personId: slot!.personId, start: slot!.start }] })).toBe(false)
  })

  it("words a time that was taken as its own problem, with the app's existing sentence", () => {
    expect(problemOf(new ApiError("unprocessable", SLOT_REFUSAL))).toEqual({ problem: "slot-taken", message: SLOT_REFUSAL })
    expect(problemOf(new ApiError("unprocessable", "Some other refusal")).problem).toBe("invalid")
  })
})
