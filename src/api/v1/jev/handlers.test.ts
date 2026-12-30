// @vitest-environment node
import { settingsUpdate } from "@/api/v1/settings/handlers"
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { and, eq, inArray, ne } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { broken, choose, fail, model, own, play, pretendFetch, raw, type Sent } from "@/lib/jev/pretend-model"

const report = vi.hoisted(() => vi.fn())
vi.mock("@/lib/sentry/report", async (original) => ({ ...(await original<typeof import("@/lib/sentry/report")>()), reportError: report }))

import { callApi } from "../../core/call"
import { apiDb, ctxFor, customerPerson, ORG, owner, tech } from "../../test-helpers"
import { handlers } from "../index"
import { scheduleFindTime } from "../schedule/find"
import { scheduleSuggest } from "../schedule/suggest"
import { jevPickDays, jevPickTime } from "./handlers"

// Jev with a pretend model (docs/JEV.md): it may only pick among what the engine answers, everything it picks is checked again, and nothing is written or sent.

const NOW = "2027-04-23T15:00:00Z"
const RYAN = "person_truck-1"
const SECRET = { firstName: "Quillon", lastName: "Zzyzxfamily", street: "777 Hidden Ln", phone: "+13035550199", email: "secret@example.com", gate: "9999-GATE", note: "Dog in the yard" }

let db: TestDb
let ids: string[]
let property: string
const ctx = (p = owner) => ctxFor(db, p, NOW)
const rows = async () => ({
  visits: await db.select().from(s.visit),
  events: (await db.select().from(s.event)).length,
  messages: (await db.select().from(s.messageLog)).length,
  queue: (await db.select().from(s.queueItem)).length,
  holds: (await db.select().from(s.slotHold)).length,
  charges: (await db.select().from(s.charge)).length,
})
const usage = async () => (await db.select().from(s.providerUsage).where(eq(s.providerUsage.product, "jev")))[0]
const logged = () => db.select().from(s.jevSuggestion)
const waitingAgain = () => db.update(s.visit).set({ status: "unscheduled", scheduledOn: null, personId: null, startTime: null, startChosenBy: null }).where(inArray(s.visit.id, ids))
const repair = () => ({ propertyId: property, serviceKey: "repair" })

beforeAll(async () => {
  db = await apiDb()
  await db.update(s.person).set({ truck: null }).where(eq(s.person.id, "person_truck-2"))
  await db.update(s.person).set({ email: tech.email, role: "tech" }).where(eq(s.person.id, RYAN))
  await db.delete(s.jobberVisit).where(eq(s.jobberVisit.isBlock, true))
  const turnOns = await db.select().from(s.visit).innerJoin(s.job, eq(s.job.id, s.visit.jobId)).where(and(eq(s.visit.organizationId, ORG), eq(s.visit.kind, "turn-on"), eq(s.job.season, 2027)))
  ids = turnOns.slice(0, 3).map((r) => r.visit.id)
  property = turnOns[0]!.visit.propertyId
  await db.update(s.visit).set({ status: "cancelled" }).where(ne(s.visit.organizationId, ""))
  await db.update(s.visit).set({ preference: null, durationMinutes: null }).where(inArray(s.visit.id, ids))
  await db.update(s.job).set({ soldOn: "2027-01-05", cancelledAt: null }).where(inArray(s.job.id, turnOns.slice(0, 3).map((r) => r.job.id)))
  await db.update(s.property).set({ address: SECRET.street, gateCode: SECRET.gate, accessNote: SECRET.note, contactPhone: SECRET.phone }).where(eq(s.property.id, property))
  await db.update(s.customer).set({ firstName: SECRET.firstName, lastName: SECRET.lastName, email: SECRET.email, phone: SECRET.phone, cardLast4: "4242" }).where(eq(s.customer.id, turnOns[0]!.visit.customerId))
})
beforeEach(async () => {
  vi.stubEnv("APP_JEV", "on")
  vi.stubGlobal("fetch", pretendFetch)
  vi.stubEnv("AI_GATEWAY_API_KEY", "vck_pretend")
  vi.stubEnv("VERCEL", "")
  vi.stubEnv("VERCEL_OIDC_TOKEN", "")
  vi.stubEnv("JEV_MONTHLY_USD", "")
  report.mockClear()
  play()
  await waitingAgain()
  await db.delete(s.providerUsage)
  await db.delete(s.jevSuggestion)
  await db.delete(s.adminAlert).where(eq(s.adminAlert.kind, "provider-limit"))
})
afterAll(() => db.close())

describe("with the switch off, or no key", () => {
  it.each([["", "vck_pretend"], ["on", ""], ["yes", "vck_pretend"]])("APP_JEV %j with key %j asks no model, counts nothing and answers not found", async (flag, key) => {
    vi.stubEnv("APP_JEV", flag)
    vi.stubEnv("AI_GATEWAY_API_KEY", key)
    await expect(callApi(ctx(), jevPickTime, repair())).rejects.toMatchObject({ code: "not_found" })
    await expect(callApi(ctx(), jevPickDays, { visitIds: ids })).rejects.toMatchObject({ code: "not_found" })
    expect(model.calls).toEqual([])
    expect(await usage()).toBeUndefined()
    expect(await logged()).toEqual([])
  })
  it("the engine's answers are the same with it on and off, and Jev is on no public list of calls", async () => {
    const read = async () => [await callApi(ctx(), scheduleSuggest, { visitIds: ids }), await callApi(ctx(), scheduleFindTime, { ...repair(), sort: "recommended", limit: 6 })]
    const on = await read()
    vi.stubEnv("APP_JEV", "")
    expect(await read()).toEqual(on)
    expect(model.calls).toEqual([])
    expect(handlers.filter((h) => h.name.startsWith("jev."))).toEqual([])
  })
})

/** An answer that takes another time than the engine's for the one New job question. */
const another = choose((sent) => ({ job: own(sent, "job", false) }))
const same = choose((sent) => ({ job: own(sent, "job") }))

describe("New job", () => {
  it("picks one of the engine's open times and writes nothing", async () => {
    const before = await rows()
    const engine = await callApi(ctx(), scheduleFindTime, { ...repair(), sort: "recommended", limit: 12 })
    play(another)
    const { pick } = await callApi(ctx(), jevPickTime, repair())
    const row = engine.rows.find((r) => r.id === pick!.id)!
    expect(pick).toMatchObject({ day: row.day, start: row.start, end: row.end, personId: row.personId, personName: "Ryan Garner" })
    expect(row.recommended).toBe(false)
    expect(await rows()).toEqual(before)
  })
  it("drops a choice that was never offered, and no answer", async () => {
    play(choose({ job: "T99" }))
    expect(await callApi(ctx(), jevPickTime, repair())).toEqual({ pick: null })
    play(choose({}))
    expect(await callApi(ctx(), jevPickTime, repair())).toEqual({ pick: null })
  })
  it("drops a time that fails the check by the time Jev answers", async () => {
    const engine = await callApi(ctx(), scheduleFindTime, { ...repair(), sort: "recommended", limit: 12 })
    const first = engine.rows[0]!
    const [taken] = await db.select({ id: s.visit.id }).from(s.visit).where(eq(s.visit.status, "cancelled")).limit(1)
    let booking: Promise<unknown> = Promise.resolve()
    // while Jev is thinking the office books that very time
    play((sent) => {
      booking = db.update(s.visit).set({ status: "scheduled", scheduledOn: first.day, startTime: first.start, startChosenBy: "office", personId: first.personId, durationMinutes: 60 }).where(eq(s.visit.id, taken!.id)).execute()
      return { job: sent.questions[0]!.choices[0]!.value }
    })
    expect(await callApi(ctx(), jevPickTime, repair())).toEqual({ pick: null })
    await booking
    await db.update(s.visit).set({ status: "cancelled", scheduledOn: null, startTime: null, startChosenBy: null, personId: null }).where(eq(s.visit.id, taken!.id))
  })
})

describe("Unscheduled", () => {
  const otherFor = (name: string) => choose((sent) => ({ [name]: own(sent, name, false) }))

  it("proposes a day the engine offers for a visit with none, and leaves the visit as it was", async () => {
    const before = await rows()
    play(otherFor("V1"))
    const { picks } = await callApi(ctx(), jevPickDays, { visitIds: ids })
    const offered = (await callApi(ctx(), scheduleSuggest, { visitIds: ids })).visits[0]!
    expect(picks).toHaveLength(1)
    expect(picks[0]!.visitId).toBe(ids[0])
    expect(offered.days.filter((d) => !d.best).map((d) => `${d.day} ${d.start} ${d.personId}`)).toContain(`${picks[0]!.day} ${picks[0]!.start} ${picks[0]!.personId}`)
    expect(await rows()).toEqual(before)
  })
  it("never looks at a visit that has a day: with only such visits no model is asked", async () => {
    await db.update(s.visit).set({ status: "scheduled", scheduledOn: "2027-04-27", startTime: "10:00", startChosenBy: "office", personId: RYAN }).where(eq(s.visit.id, ids[0]!))
    expect(await callApi(ctx(), jevPickDays, { visitIds: [ids[0]!] })).toEqual({ picks: [] })
    expect(model.calls).toEqual([])
    // asked with others, it is not among what Jev reads
    play(choose({ V3: "T1" }))
    expect(await callApi(ctx(), jevPickDays, { visitIds: ids })).toEqual({ picks: [] })
    expect(model.calls[0]!.questions).toHaveLength(2)
  })
  it("drops a pick for a visit that was given a day while Jev was thinking", async () => {
    let booking: Promise<unknown> = Promise.resolve()
    play((sent) => {
      booking = db.update(s.visit).set({ status: "scheduled", scheduledOn: "2027-05-11", personId: RYAN }).where(eq(s.visit.id, ids[0]!)).execute()
      return { V1: own(sent, "V1", false) }
    })
    expect(await callApi(ctx(), jevPickDays, { visitIds: ids })).toEqual({ picks: [] })
    await booking
  })
  it("never gives two visits the same time, nor one visit another's time", async () => {
    play(choose((sent) => ({ V1: own(sent, "V2", false) })))
    expect(await callApi(ctx(), jevPickDays, { visitIds: ids })).toEqual({ picks: [] })
    play(choose((sent) => Object.fromEntries(sent.questions.map((q) => [q.name, q.choices.at(-1)!.value]))))
    const { picks } = await callApi(ctx(), jevPickDays, { visitIds: ids })
    const places = picks.map((p) => `${p.personId} ${p.day} ${p.start}`)
    expect(places.length).toBeGreaterThan(0)
    expect(new Set(places).size).toBe(places.length)
  })
})

describe("what leaves the building", () => {
  it("holds no name, street, phone, email, card, gate code, note or id", async () => {
    play(choose({}))
    await callApi(ctx(), jevPickDays, { visitIds: ids })
    const daysText = JSON.stringify(model.calls)
    play(choose({}))
    await callApi(ctx(), jevPickTime, repair())
    const sent = daysText + JSON.stringify(model.calls)
    expect(sent).toContain("minutes of driving")
    for (const secret of [...Object.values(SECRET), "4242", "Ryan", RYAN, ...ids, property, "vck_pretend"]) expect(sent, secret).not.toContain(secret)
  })
  it("asks TypeSafe's Jev at the Gateway, keeping nothing there", async () => {
    play(same)
    await callApi(ctx(), jevPickTime, repair())
    expect(model.calls[0]).toMatchObject({ model: "typesafe-ai/jev", providerOptions: { gateway: { zeroDataRetention: true } } })
    expect(model.requests[0]).toMatchObject({ url: "https://ai-gateway.vercel.sh/v1/decisions", headers: { authorization: "Bearer vck_pretend" } })
  })
})

describe("the limits", () => {
  it("counts what a call cost, and the cap stops the next one before it is made, with one Home row", async () => {
    model.tokens = 0
    play(same)
    model.tokens = 100_000
    await callApi(ctx(), jevPickTime, repair())
    // 100,000 tokens at $0.042 a million is 0.42 of a cent, in hundredths of a cent, rounded up
    expect(await usage()).toMatchObject({ used: 42, month: "2027-04", stopAt: 50_000 })
    vi.stubEnv("JEV_MONTHLY_USD", "0.0001")
    play(same)
    await db.delete(s.providerUsage)
    expect(await callApi(ctx(), jevPickTime, repair())).toEqual({ pick: null })
    expect(await callApi(ctx(), jevPickTime, repair())).toEqual({ pick: null })
    expect(model.calls).toEqual([])
  })
  it("the cap is the saved setting, read on every call, and the environment's is a ceiling over it", async () => {
    const save = (monthlyUsd: number) => callApi(ctx(), settingsUpdate, { section: "jev", value: { monthlyUsd } })
    const asked = async () => {
      play(same)
      await callApi(ctx(), jevPickTime, repair())
      return model.calls.length
    }
    await save(0)
    expect(await asked()).toBe(0)
    await save(20)
    expect(await asked()).toBe(1)
    expect((await usage())!.stopAt).toBe(200_000)
    vi.stubEnv("JEV_MONTHLY_USD", "7")
    expect(await asked()).toBe(1)
    expect((await usage())!.stopAt).toBe(70_000)
    vi.stubEnv("JEV_MONTHLY_USD", "seven")
    expect(await asked()).toBe(1)
    expect((await usage())!.stopAt).toBe(50_000)
    await save(5)
  })
  it("calls made at the same moment cannot pass the cap together", async () => {
    vi.stubEnv("JEV_MONTHLY_USD", "0.0003")
    play(...Array.from({ length: 6 }, () => same))
    await Promise.all(Array.from({ length: 6 }, () => callApi(ctx(), jevPickTime, repair())))
    expect((await usage())?.used ?? 0).toBeLessThanOrEqual(3)
  })
  it.each([402, 429, 500])("a refusal (%i) stays counted at its worst, answers nothing and reports no text of ours", async (status) => {
    play(fail(status))
    expect(await callApi(ctx(), jevPickTime, repair())).toEqual({ pick: null })
    expect((await usage())!.used).toBeGreaterThan(0)
    expect(String(report.mock.calls[0]![0])).toBe(`Error: jev model: ${status}`)
  })
})

describe("the hard cases (nothing wrong is ever shown)", () => {
  const offRyan = async (days: number, hours?: { startTime: string; endTime: string }, except = -1) => {
    const rows = Array.from({ length: days }, (_, i) => i)
      .filter((i) => i !== except)
      .map((i) => new Date(Date.parse("2027-04-23T12:00:00Z") + i * 86_400_000).toISOString().slice(0, 10))
      .map((day) => ({ organizationId: ORG, personId: RYAN, fromDay: day, toDay: day, createdBy: "test", ...hours }))
    await db.insert(s.timeOff).values(rows)
  }
  const timeOffGone = () => db.delete(s.timeOff).where(eq(s.timeOff.createdBy, "test"))

  it("every one of the choices Jev could make is one of the engine's own open times and passes the check", async () => {
    const engine = await callApi(ctx(), scheduleFindTime, { ...repair(), sort: "recommended", limit: 12 })
    play(same)
    await callApi(ctx(), jevPickTime, repair())
    const values = model.calls[0]!.questions[0]!.choices.map((c) => c.value)
    expect(values.length).toBeGreaterThan(1)
    for (const value of values) {
      await db.delete(s.providerUsage)
      play(choose({ job: value }))
      const { pick } = await callApi(ctx(), jevPickTime, repair())
      const row = engine.rows.find((r) => r.id === pick!.id)!
      expect(row).toMatchObject({ day: pick!.day, start: pick!.start, personId: pick!.personId, forced: false })
    }
  })
  it("with every day taken off nothing is open and no model is asked", async () => {
    await offRyan(200)
    try {
      expect(await callApi(ctx(), jevPickTime, repair())).toEqual({ pick: null })
      expect(await callApi(ctx(), jevPickDays, { visitIds: ids })).toEqual({ picks: [] })
      expect(model.calls).toEqual([])
      expect(await usage()).toBeUndefined()
    } finally {
      await timeOffGone()
    }
  })
  it("never offers Jev a time inside time off", async () => {
    await offRyan(200, { startTime: "09:00", endTime: "13:00" })
    try {
      play(same)
      await callApi(ctx(), jevPickTime, repair())
      for (const c of model.calls[0]!.questions[0]!.choices) expect(c.description).not.toMatch(/, (09|10|11|12):\d\d to /)
    } finally {
      await timeOffGone()
    }
  })
  it.each([
    ["the network is down", broken("TypeError")],
    ["the Gateway is too slow", broken("TimeoutError")],
    ["the answer is not JSON", raw("<html>Bad gateway</html>")],
    ["the answer has another shape", raw('{"result":"T1"}')],
    ["the choice is not text", raw('{"answers":[{"type":"choice","name":"job","choice":4}],"usage":{"input_tokens":5}}')],
    ["the answer is for another question", raw('{"answers":[{"type":"choice","name":"other","choice":"T1"}],"usage":{"input_tokens":5}}')],
    ["the answer is a score, not a choice", raw('{"answers":[{"type":"score","name":"job","score":2}],"usage":{"input_tokens":5}}')],
    ["there are no credits", fail(402)],
  ])("when %s there is no pick, nothing is written and no words of ours are reported", async (_name, reply) => {
    const before = await rows()
    play(reply)
    expect(await callApi(ctx(), jevPickTime, repair())).toEqual({ pick: null })
    play(reply)
    expect(await callApi(ctx(), jevPickDays, { visitIds: ids })).toEqual({ picks: [] })
    expect(await rows()).toEqual(before)
    expect(JSON.stringify(report.mock.calls.map((c) => String(c[0])))).not.toContain("Hidden")
  })
})

describe("who may ask", () => {
  it("a tech asks only about their own records, and a customer never", async () => {
    await expect(callApi(ctx(tech), jevPickDays, { visitIds: ids })).rejects.toMatchObject({ code: "not_found" })
    await expect(callApi(ctx(tech), jevPickTime, repair())).rejects.toMatchObject({ code: "not_found" })
    const [row] = await db.select().from(s.visit).where(eq(s.visit.id, ids[0]!))
    await expect(callApi(ctx(customerPerson(row!.customerId)), jevPickDays, { visitIds: [ids[0]!] })).rejects.toMatchObject({ code: "forbidden" })
    expect(model.calls).toEqual([])
  })
})


describe("the log", () => {
  const recommended = async () => (await callApi(ctx(), scheduleFindTime, { ...repair(), sort: "recommended", limit: 12 })).rows.find((r) => r.recommended)!
  const askTime = (reply: typeof same) => {
    play(reply)
    return callApi(ctx(), jevPickTime, repair())
  }

  it("New job writes one row with the rule's time, and Jev's only when it is another", async () => {
    const rule = await recommended()
    const { pick } = await askTime(another)
    expect(await logged()).toMatchObject([
      { question: "time", mode: "on", model: "typesafe-ai/jev", answered: true, propertyId: property, visitId: null, serviceKey: "repair", ruleDay: rule.day, ruleStart: rule.start, rulePersonId: rule.personId, jevDay: pick!.day, jevStart: pick!.start, jevPersonId: pick!.personId },
    ])
    await db.delete(s.jevSuggestion)
    await askTime(same)
    expect(await logged()).toMatchObject([{ answered: true, ruleDay: rule.day, ruleStart: rule.start, jevDay: null, jevStart: null, jevPersonId: null, jevAdded: null }])
  })
  it("no usable answer is answered false, with the rule's time still read", async () => {
    const rule = await recommended()
    await askTime(fail(500))
    await askTime(choose({ job: "T99" }))
    const rows = await logged()
    expect(rows).toHaveLength(2)
    for (const row of rows) expect(row).toMatchObject({ answered: false, ruleDay: rule.day, ruleStart: rule.start, jevDay: null })
  })
  it("Unscheduled writes one row per visit asked about, all of one run", async () => {
    play(choose((sent) => ({ V1: own(sent, "V1", false), V2: own(sent, "V2"), V3: own(sent, "V3") })))
    const { picks } = await callApi(ctx(), jevPickDays, { visitIds: ids })
    const rows = await logged()
    expect(rows.map((r) => r.visitId).sort()).toEqual([...ids].sort())
    expect(new Set(rows.map((r) => r.runId)).size).toBe(1)
    expect(rows.every((r) => r.question === "day" && r.answered && r.ruleDay && r.town)).toBe(true)
    expect(rows.find((r) => r.visitId === ids[0])).toMatchObject({ jevDay: picks[0]!.day, jevStart: picks[0]!.start })
    expect(rows.filter((r) => r.jevDay)).toHaveLength(1)
  })
  it("a choice that is dropped, and a failed run, are no usable answer", async () => {
    play(choose((sent) => ({ V1: own(sent, "V1"), V2: "T99", V3: own(sent, "V3") })))
    await callApi(ctx(), jevPickDays, { visitIds: ids })
    expect((await logged()).filter((r) => !r.answered).map((r) => r.visitId)).toEqual([ids[1]])
    await db.delete(s.jevSuggestion)
    play(fail(500))
    await callApi(ctx(), jevPickDays, { visitIds: ids })
    const rows = await logged()
    expect(rows).toHaveLength(3)
    expect(rows.every((r) => !r.answered && !r.jevDay && r.ruleDay)).toBe(true)
  })
  it("in shadow the model is asked and logged, the answers are no pick, and nothing else is written", async () => {
    vi.stubEnv("APP_JEV", "shadow")
    const before = await rows()
    expect(await askTime(another)).toEqual({ pick: null })
    expect(model.calls.length).toBeGreaterThan(0)
    play(choose((sent: Sent) => ({ V1: own(sent, "V1", false) })))
    expect(await callApi(ctx(), jevPickDays, { visitIds: ids })).toEqual({ picks: [] })
    expect(model.calls.length).toBeGreaterThan(0)
    const written = await logged()
    expect(written).toHaveLength(4)
    expect(written.every((r) => r.mode === "shadow")).toBe(true)
    expect(written.filter((r) => r.jevDay)).toHaveLength(2)
    expect(await rows()).toEqual(before)
  })
})
