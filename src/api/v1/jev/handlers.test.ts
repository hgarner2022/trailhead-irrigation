// @vitest-environment node
import { settingsUpdate } from "@/api/v1/settings/handlers"
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { and, eq, inArray, ne } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { APIError, model, play, say, useTool } from "@/lib/jev/pretend-model"

vi.mock("@anthropic-ai/sdk", async () => (await import("@/lib/jev/pretend-model")).pretendSdk)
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
/* eslint-disable @typescript-eslint/no-explicit-any */
const days = (seen: any[], visit = 0) => seen[0].visits[visit].times as { time: string; day: string; engine_choice: boolean }[]
const other = (seen: any[], visit = 0) => days(seen, visit).find((t) => !t.engine_choice)!.time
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
  vi.stubEnv("ANTHROPIC_API_KEY", "sk-ant-pretend")
  vi.stubEnv("JEV_MONTHLY_USD", "")
  vi.stubEnv("JEV_MODEL", "")
  report.mockClear()
  play()
  await waitingAgain()
  await db.delete(s.providerUsage)
  await db.delete(s.jevSuggestion)
  await db.delete(s.adminAlert).where(eq(s.adminAlert.kind, "provider-limit"))
})
afterAll(() => db.close())

describe("with the switch off, or no key", () => {
  it.each([["", "sk-ant-pretend"], ["on", ""], ["yes", "sk-ant-pretend"]])("APP_JEV %j with key %j asks no model, counts nothing and answers not found", async (flag, key) => {
    vi.stubEnv("APP_JEV", flag)
    vi.stubEnv("ANTHROPIC_API_KEY", key)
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

describe("New job", () => {
  it("picks one of the engine's open times, with the reason, and writes nothing", async () => {
    const before = await rows()
    const engine = await callApi(ctx(), scheduleFindTime, { ...repair(), sort: "recommended", limit: 12 })
    play(useTool("find_times", { sort: "recommended" }), useTool("check_time", { time: "T2" }), say({ time: "T2", reason: "Less driving that day." }))
    const { pick } = await callApi(ctx(), jevPickTime, repair())
    const row = engine.rows.find((r) => r.id === pick!.id)!
    expect(pick).toMatchObject({ day: row.day, start: row.start, end: row.end, personId: row.personId, personName: "Ryan Garner", reason: "Less driving that day." })
    expect(engine.rows[1]!.id).toBe(row.id)
    expect(await rows()).toEqual(before)
  })
  it("drops a time no tool returned, and an answer of none", async () => {
    play(useTool("find_times", { sort: "soonest" }), say({ time: "T99", reason: "Best." }))
    expect(await callApi(ctx(), jevPickTime, repair())).toEqual({ pick: null })
    play(say({ time: "2027-04-24T09:00", reason: "Best." }))
    expect(await callApi(ctx(), jevPickTime, repair())).toEqual({ pick: null })
    play(useTool("find_times", { sort: "soonest" }), say({ time: null, reason: "" }))
    expect(await callApi(ctx(), jevPickTime, repair())).toEqual({ pick: null })
  })
  it("drops a time that fails the check by the time Jev answers", async () => {
    const engine = await callApi(ctx(), scheduleFindTime, { ...repair(), sort: "recommended", limit: 12 })
    const first = engine.rows[0]!
    const [taken] = await db.select({ id: s.visit.id, jobId: s.visit.jobId }).from(s.visit).where(eq(s.visit.status, "cancelled")).limit(1)
    play(useTool("find_times", { sort: "recommended" }), say({ time: "T1", reason: "Soonest." }))
    const answer = model.turns[1]!
    // while Jev is thinking the office books that very time
    model.turns[1] = ((seen: never, params: never) => {
      booking = db.update(s.visit).set({ status: "scheduled", scheduledOn: first.day, startTime: first.start, startChosenBy: "office", personId: first.personId, durationMinutes: 60 }).where(eq(s.visit.id, taken!.id)).execute()
      return answer(seen, params)
    }) as typeof answer
    let booking: Promise<unknown> = Promise.resolve()
    expect(await callApi(ctx(), jevPickTime, repair())).toEqual({ pick: null })
    await booking
    await db.update(s.visit).set({ status: "cancelled", scheduledOn: null, startTime: null, startChosenBy: null, personId: null }).where(eq(s.visit.id, taken!.id))
  })
})

describe("Unscheduled", () => {
  it("proposes a day the engine offers for a visit with none, and leaves the visit as it was", async () => {
    const before = await rows()
    play(useTool("suggest_times", { visits: ["V1"] }), say((seen: any[]) => ({ choices: [{ visit: "V1", time: other(seen), reason: "Next to the others." }] })))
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
    play(say({ choices: [{ visit: "V3", time: "T1", reason: "" }] }))
    expect(await callApi(ctx(), jevPickDays, { visitIds: ids })).toEqual({ picks: [] })
    expect(JSON.parse(String(model.calls[0]!.messages[0]!.content)).visits).toHaveLength(2)
  })
  it("drops a pick for a visit that was given a day while Jev was thinking", async () => {
    let booking: Promise<unknown> = Promise.resolve()
    play(useTool("suggest_times", { visits: ["V1"] }), (seen) => {
      booking = db.update(s.visit).set({ status: "scheduled", scheduledOn: "2027-05-11", personId: RYAN }).where(eq(s.visit.id, ids[0]!)).execute()
      return say({ choices: [{ visit: "V1", time: other(seen as any[]), reason: "" }] })(seen, {} as never)
    })
    expect(await callApi(ctx(), jevPickDays, { visitIds: ids })).toEqual({ picks: [] })
    await booking
  })
  it("never gives two visits the same time, nor one visit another's time", async () => {
    play(useTool("suggest_times", { visits: ["V1", "V2"] }), say((seen: any[]) => ({ choices: [{ visit: "V1", time: other(seen, 1), reason: "" }] })))
    expect(await callApi(ctx(), jevPickDays, { visitIds: ids })).toEqual({ picks: [] })
    play(
      useTool("suggest_times", { visits: ["V1", "V2", "V3"] }),
      say((seen: any[]) => ({ choices: [0, 1, 2].map((i) => ({ visit: `V${i + 1}`, time: days(seen, i).at(-1)!.time, reason: "" })) })),
    )
    const { picks } = await callApi(ctx(), jevPickDays, { visitIds: ids })
    const places = picks.map((p) => `${p.personId} ${p.day} ${p.start}`)
    expect(places.length).toBeGreaterThan(0)
    expect(new Set(places).size).toBe(places.length)
  })
})

describe("what leaves the building", () => {
  it("holds no name, street, phone, email, card, gate code, note or id", async () => {
    play(useTool("suggest_times", { visits: ["V1", "V2", "V3"] }), useTool("check_time", { time: "T1" }), say({ choices: [] }))
    await callApi(ctx(), jevPickDays, { visitIds: ids })
    const daysText = JSON.stringify(model.calls)
    play(useTool("find_times", { sort: "driving" }), useTool("check_time", { time: "T1" }), say({ time: "T1", reason: "" }))
    await callApi(ctx(), jevPickTime, repair())
    const sent = daysText + JSON.stringify(model.calls)
    expect(sent).toContain("added_drive_minutes")
    for (const secret of [...Object.values(SECRET), "4242", "Ryan", RYAN, ...ids, property, "sk-ant-pretend"]) expect(sent, secret).not.toContain(secret)
  })
  it("asks the named model with no retries, only at the API's own address", async () => {
    play(say({ time: null, reason: "" }))
    await callApi(ctx(), jevPickTime, repair())
    expect(model.calls[0]).toMatchObject({ model: "claude-opus-5-6" })
    expect(model.options[0]).toMatchObject({ baseURL: "https://api.anthropic.com", maxRetries: 0 })
  })
})

describe("the limits", () => {
  it("counts what a call cost, and the cap stops the next one before it is made, with one Home row", async () => {
    play(say({ time: null, reason: "" }))
    await callApi(ctx(), jevPickTime, repair())
    // 1,000 tokens in at $4 and 200 out at $20 a million: 0.8 of a cent, in hundredths of a cent
    expect(await usage()).toMatchObject({ used: 80, month: "2027-04", stopAt: 50_000 })
    vi.stubEnv("JEV_MONTHLY_USD", "0.05")
    play(say({ time: null, reason: "" }))
    expect(await callApi(ctx(), jevPickTime, repair())).toEqual({ pick: null })
    expect(await callApi(ctx(), jevPickTime, repair())).toEqual({ pick: null })
    expect(model.calls).toEqual([])
    const alerts = await db.select().from(s.adminAlert).where(eq(s.adminAlert.kind, "provider-limit"))
    expect(alerts.map((a) => [a.key, a.message])).toEqual([["jev-2027-04", "Jev is resting."]])
  })
  it("the cap is the saved setting, read on every call, and the environment's is a ceiling over it", async () => {
    const save = (monthlyUsd: number) => callApi(ctx(), settingsUpdate, { section: "jev", value: { monthlyUsd } })
    const asked = async () => {
      play(say({ time: null, reason: "" }))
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
    vi.stubEnv("JEV_MONTHLY_USD", "50")
    expect(await asked()).toBe(1)
    expect((await usage())!.stopAt).toBe(200_000)
    vi.stubEnv("JEV_MONTHLY_USD", "seven")
    expect(await asked()).toBe(1)
    expect((await usage())!.stopAt).toBe(50_000)
    await save(5)
  })
  it("another model by its name, and one with no price here counts at the dearest", async () => {
    vi.stubEnv("JEV_MODEL", "claude-next")
    play(say({ time: null, reason: "" }))
    await callApi(ctx(), jevPickTime, repair())
    expect(model.calls[0]).toMatchObject({ model: "claude-next" })
    expect((await usage())!.used).toBe(200)
  })
  it("calls made at the same moment cannot pass the cap together", async () => {
    vi.stubEnv("JEV_MONTHLY_USD", "0.15")
    play(...Array.from({ length: 6 }, () => say({ time: null, reason: "" })))
    await Promise.all(Array.from({ length: 6 }, () => callApi(ctx(), jevPickTime, repair())))
    expect((await usage())!.used).toBeLessThanOrEqual(1500)
  })
  it("a failed call stays counted at its worst, answers nothing and reports no text of ours", async () => {
    play(() => new APIError(529, "overloaded: 777 Hidden Ln"))
    expect(await callApi(ctx(), jevPickTime, repair())).toEqual({ pick: null })
    expect((await usage())!.used).toBeGreaterThan(800)
    expect(String(report.mock.calls[0]![0])).toBe("Error: jev model: 529")
  })
  it("stops after eight turns, and at 60,000 tokens read", async () => {
    play(...Array.from({ length: 20 }, () => useTool("find_times", { sort: "soonest" })))
    expect(await callApi(ctx(), jevPickTime, repair())).toEqual({ pick: null })
    expect(model.calls).toHaveLength(8)
    play(...Array.from({ length: 20 }, () => (seen: unknown[], p: Parameters<ReturnType<typeof useTool>>[1]) => ({ ...useTool("find_times", { sort: "soonest" })(seen, p), usage: { input_tokens: 25_000, output_tokens: 10 } as never })))
    expect(await callApi(ctx(), jevPickTime, repair())).toEqual({ pick: null })
    expect(model.calls).toHaveLength(2)
  })
  it.each(["refusal", "max_tokens", "schema_enforcement_failed"] as const)("uses nothing from a reply that stopped with %s", async (stop_reason) => {
    play(useTool("find_times", { sort: "soonest" }), () => ({ ...(say({ time: "T1", reason: "" })([], {} as never) as object), stop_reason }))
    expect(await callApi(ctx(), jevPickTime, repair())).toEqual({ pick: null })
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
  const look = useTool("find_times", { sort: "recommended" })
  const askTime = (time: string | null) => {
    play(look, say({ time, reason: "" }))
    return callApi(ctx(), jevPickTime, repair())
  }

  it("New job writes one row with the rule's time, and Jev's only when it is another", async () => {
    const rule = await recommended()
    const { pick } = await askTime("T2")
    expect(await logged()).toMatchObject([
      { question: "time", mode: "on", model: "claude-opus-5-6", answered: true, propertyId: property, visitId: null, serviceKey: "repair", ruleDay: rule.day, ruleStart: rule.start, rulePersonId: rule.personId, jevDay: pick!.day, jevStart: pick!.start, jevPersonId: pick!.personId },
    ])
    await db.delete(s.jevSuggestion)
    await askTime("T1")
    expect(await logged()).toMatchObject([{ answered: true, ruleDay: rule.day, ruleStart: rule.start, jevDay: null, jevStart: null, jevPersonId: null, jevAdded: null }])
  })
  it("no usable answer is answered false, with the rule's time still read", async () => {
    const rule = await recommended()
    play(() => new APIError(529, "overloaded"))
    await callApi(ctx(), jevPickTime, repair())
    await askTime("T99")
    const rows = await logged()
    expect(rows).toHaveLength(2)
    for (const row of rows) expect(row).toMatchObject({ answered: false, ruleDay: rule.day, ruleStart: rule.start, jevDay: null })
  })
  it("Unscheduled writes one row per visit asked about, all of one run", async () => {
    play(useTool("suggest_times", { visits: ["V1"] }), say((seen: any[]) => ({ choices: [{ visit: "V1", time: other(seen), reason: "" }] })))
    const { picks } = await callApi(ctx(), jevPickDays, { visitIds: ids })
    const rows = await logged()
    expect(rows.map((r) => r.visitId).sort()).toEqual([...ids].sort())
    expect(new Set(rows.map((r) => r.runId)).size).toBe(1)
    expect(rows.every((r) => r.question === "day" && r.answered && r.ruleDay && r.town)).toBe(true)
    expect(rows.find((r) => r.visitId === ids[0])).toMatchObject({ jevDay: picks[0]!.day, jevStart: picks[0]!.start })
    expect(rows.filter((r) => r.jevDay)).toHaveLength(1)
  })
  it("a choice that is dropped, and a failed run, are no usable answer", async () => {
    play(say({ choices: [{ visit: "V2", time: "T99", reason: "" }] }))
    await callApi(ctx(), jevPickDays, { visitIds: ids })
    expect((await logged()).filter((r) => !r.answered).map((r) => r.visitId)).toEqual([ids[1]])
    await db.delete(s.jevSuggestion)
    play(() => new APIError(529, "overloaded"))
    await callApi(ctx(), jevPickDays, { visitIds: ids })
    const rows = await logged()
    expect(rows).toHaveLength(3)
    expect(rows.every((r) => !r.answered && !r.jevDay && r.ruleDay)).toBe(true)
  })
  it("in shadow the model is asked and logged, the answers are no pick, and nothing else is written", async () => {
    vi.stubEnv("APP_JEV", "shadow")
    const before = await rows()
    expect(await askTime("T2")).toEqual({ pick: null })
    expect(model.calls.length).toBeGreaterThan(0)
    play(useTool("suggest_times", { visits: ["V1"] }), say((seen: any[]) => ({ choices: [{ visit: "V1", time: other(seen), reason: "" }] })))
    expect(await callApi(ctx(), jevPickDays, { visitIds: ids })).toEqual({ picks: [] })
    expect(model.calls.length).toBeGreaterThan(0)
    const written = await logged()
    expect(written).toHaveLength(4)
    expect(written.every((r) => r.mode === "shadow")).toBe(true)
    expect(written.filter((r) => r.jevDay)).toHaveLength(2)
    expect(await rows()).toEqual(before)
  })
})
