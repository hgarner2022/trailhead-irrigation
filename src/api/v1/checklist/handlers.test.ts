// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { and, eq, inArray, ne } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { CHECKLISTS } from "@/lib/checklists"
import { MAX_ITEMS, MAX_LABEL } from "@/lib/checklist/rules"

// Nothing here reaches the real store: the one module that does is mocked.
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

import { callApi } from "../../core/call"
import { apiDb, ctxFor, customerPerson, ORG, owner, readKey, tech, writeKey } from "../../test-helpers"
import { photosAdd, photosList } from "../photos/handlers"
import { servicesList, servicesUpdate } from "../services/handlers"
import { visitsMarkClosed } from "../visits/money"
import { checklistList, checklistUpdate } from "./handlers"

let db: TestDb
let customerId: string
// a turn-on of tess's, a turn-on of another person's, a blowout nobody has opened, a repair that is canceled, a repair nobody has opened
const mineId = "p1-turn-on"
let theirsId: string
let blowoutId: string
let canceledId: string
let closeId: string
const otherTech = { ...tech, id: "u-tech2", email: "tech2@example.com" }
const call = <H extends Parameters<typeof callApi>[1]>(p: Parameters<typeof ctxFor>[1], h: H, input: unknown) => callApi(ctxFor(db, p), h, input as never) as Promise<any> // eslint-disable-line @typescript-eslint/no-explicit-any
const items = (p: Parameters<typeof ctxFor>[1], visit: string) => call(p, checklistList, { id: visit }).then((r: { data: { id: string; label: string; done: boolean }[] }) => r.data)
const rows = (visit: string) => db.select().from(s.checklistItem).where(eq(s.checklistItem.visitId, visit))
let n = 0
const put = (visit: string) => {
  const key = `photos/${visit}/pic-${++n}.jpg`
  blob.files.set(key, { size: 2_000, contentType: "image/jpeg" })
  return key
}

beforeAll(async () => {
  db = await apiDb()
  const [v] = await db.select().from(s.visit).where(eq(s.visit.id, mineId))
  customerId = v!.customerId
  await db.insert(s.person).values([
    { id: "person_tech_t", organizationId: ORG, name: "Tess Tech", initials: "TT", email: tech.email, role: "tech", truck: "Truck 9" },
    { id: "person_tech_u", organizationId: ORG, name: "Uma Tech", initials: "UT", email: otherTech.email, role: "tech", truck: "Truck 8" },
  ])
  await db.update(s.visit).set({ personId: "person_tech_t", status: "scheduled" }).where(eq(s.visit.id, mineId))
  const [b] = await db.select().from(s.visit).where(and(eq(s.visit.kind, "turn-on"), ne(s.visit.id, mineId))).limit(1)
  theirsId = b!.id
  await db.update(s.visit).set({ personId: "person_tech_u", status: "scheduled" }).where(eq(s.visit.id, theirsId))
  const others = await db.select().from(s.visit).where(and(ne(s.visit.id, mineId), ne(s.visit.id, theirsId)))
  const blow = others.find((x) => x.kind === "blowout")!
  blowoutId = blow.id
  await db.update(s.visit).set({ status: "scheduled" }).where(eq(s.visit.id, blowoutId))
  const rest = others.filter((x) => x.kind !== "blowout" && x.kind !== "turn-on")
  canceledId = rest[0]!.id
  closeId = rest[1]!.id
  await db.update(s.visit).set({ status: "cancelled" }).where(eq(s.visit.id, canceledId))
  await db.update(s.visit).set({ status: "scheduled", scheduledOn: "2027-04-20" }).where(eq(s.visit.id, closeId))
})
afterAll(() => db.close())
beforeEach(() => vi.stubEnv("BLOB_READ_WRITE_TOKEN", "test-token"))

describe("checklist.list", () => {
  it("makes the visit's copy of the service's template the first time and never again", async () => {
    const first = await items(owner, mineId)
    expect(first.map((i) => i.label)).toEqual(CHECKLISTS["turn-on"])
    expect(first.every((i) => !i.done)).toBe(true)
    expect(await rows(mineId)).toHaveLength(5)
    const second = await items(owner, mineId)
    expect(second.map((i) => i.id)).toEqual(first.map((i) => i.id))
    expect(await rows(mineId)).toHaveLength(5)
  })

  it("is quiet: no event, no message, no Home row", async () => {
    await items(owner, mineId)
    const kinds = (await db.select({ k: s.event.kind }).from(s.event).where(eq(s.event.visitId, mineId))).map((e) => e.k)
    expect(kinds.filter((k) => k.includes("checklist"))).toEqual([])
    expect(await db.select().from(s.messageLog).where(eq(s.messageLog.visitId, mineId))).toEqual([])
  })

  it("a template edited afterwards changes the next visit that opens its checklist and none that has its copy", async () => {
    const before = await items(owner, mineId)
    const turnOns = (await call(owner, servicesList, {})).data.filter((r: { kind: string }) => r.kind === "turn-on")
    for (const r of turnOns) await call(owner, servicesUpdate, { id: r.id, checklistTemplate: ["Look at the backflow", "Run every zone"] })
    expect((await items(owner, mineId)).map((i) => i.label)).toEqual(before.map((i) => i.label))
    expect((await items(owner, theirsId)).map((i) => i.label)).toEqual(["Look at the backflow", "Run every zone"])
    for (const r of turnOns) await call(owner, servicesUpdate, { id: r.id, checklistTemplate: [...CHECKLISTS["turn-on"]!] })
  })

  it("a saved empty template is no checklist, and a canceled visit gets none", async () => {
    const blowout = (await call(owner, servicesList, {})).data.find((r: { kind: string }) => r.kind === "blowout")
    await call(owner, servicesUpdate, { id: blowout.id, checklistTemplate: [] })
    expect(await items(owner, blowoutId)).toEqual([])
    expect(await items(owner, canceledId)).toEqual([])
    expect(await rows(canceledId)).toHaveLength(0)
    await call(owner, servicesUpdate, { id: blowout.id, checklistTemplate: ["Hook up the compressor", "Blow out every zone"] })
    expect((await items(owner, blowoutId)).map((i) => i.label)).toEqual(["Hook up the compressor", "Blow out every zone"])
  })

  it("refuses a customer, a customer's own link and the anonymous caller; a read key reads", async () => {
    await expect(call(customerPerson(customerId), checklistList, { id: mineId })).rejects.toMatchObject({ code: "forbidden" })
    await expect(call({ kind: "public", id: "anon", organizationId: ORG, scope: "checkout" } as never, checklistList, { id: mineId })).rejects.toMatchObject({ code: "forbidden" })
    expect((await call(readKey, checklistList, { id: mineId })).data.length).toBeGreaterThan(0)
  })

  it("shows a tech their own visit and answers not found for a colleague's", async () => {
    expect((await items(tech, mineId)).length).toBe(5)
    await expect(call(tech, checklistList, { id: theirsId })).rejects.toMatchObject({ code: "not_found" })
    await expect(call(otherTech, checklistList, { id: mineId })).rejects.toMatchObject({ code: "not_found" })
  })
})

describe("checklist.update", () => {
  it("ticks with who and when, unticks and clears both", async () => {
    const [first] = await items(owner, mineId)
    const ticked = await call(tech, checklistUpdate, { id: first!.id, done: true })
    expect(ticked).toMatchObject({ id: first!.id, done: true, doneBy: "Tess", doneAt: "2027-04-20T15:00:00.000Z" })
    const [row] = await db.select().from(s.checklistItem).where(eq(s.checklistItem.id, first!.id))
    expect(row).toMatchObject({ done: true, doneBy: "person_tech_t" })
    const again = await call(tech, checklistUpdate, { id: first!.id, done: true })
    expect(again.doneAt).toBe(ticked.doneAt)
    const open = await call(tech, checklistUpdate, { id: first!.id, done: false })
    expect(open).toMatchObject({ done: false, doneBy: null, doneAt: null })
    // a key ticks too, with nobody's name
    expect(await call(writeKey, checklistUpdate, { id: first!.id, done: true })).toMatchObject({ done: true, doneBy: null })
    await call(tech, checklistUpdate, { id: first!.id, done: false })
  })

  it("writes, clears and limits a note", async () => {
    const [first] = await items(owner, mineId)
    expect((await call(owner, checklistUpdate, { id: first!.id, note: "Valve box 3 is cracked" })).note).toBe("Valve box 3 is cracked")
    expect((await call(owner, checklistUpdate, { id: first!.id, note: "   " })).note).toBeNull()
    await call(owner, checklistUpdate, { id: first!.id, note: "x" })
    expect((await call(owner, checklistUpdate, { id: first!.id, note: null })).note).toBeNull()
    await expect(call(owner, checklistUpdate, { id: first!.id, note: "x".repeat(501) })).rejects.toMatchObject({ code: "invalid" })
    expect((await call(owner, checklistUpdate, { id: first!.id, note: "x".repeat(500) })).note).toHaveLength(500)
    await call(owner, checklistUpdate, { id: first!.id, note: null })
  })

  it("is refused on a canceled visit, to a customer, to a read key and for another person's visit", async () => {
    const [first] = await items(owner, mineId)
    await expect(call(customerPerson(customerId), checklistUpdate, { id: first!.id, done: true })).rejects.toMatchObject({ code: "forbidden" })
    await expect(call(readKey, checklistUpdate, { id: first!.id, done: true })).rejects.toMatchObject({ code: "forbidden" })
    await expect(call(otherTech, checklistUpdate, { id: first!.id, done: true })).rejects.toMatchObject({ code: "not_found" })
    await expect(call(owner, checklistUpdate, { id: "no-such-item", done: true })).rejects.toMatchObject({ code: "not_found" })
    // the visit is canceled after it had a copy: nothing on it changes
    await db.update(s.visit).set({ status: "cancelled" }).where(eq(s.visit.id, blowoutId))
    const [b] = await rows(blowoutId)
    await expect(call(owner, checklistUpdate, { id: b!.id, done: true })).rejects.toMatchObject({ code: "unprocessable" })
    await db.update(s.visit).set({ status: "scheduled" }).where(eq(s.visit.id, blowoutId))
  })

  it("is quiet: no event and no message", async () => {
    const [first] = await items(owner, mineId)
    await call(owner, checklistUpdate, { id: first!.id, done: true })
    const kinds = (await db.select({ k: s.event.kind }).from(s.event).where(eq(s.event.visitId, mineId))).map((e) => e.k)
    expect(kinds.filter((k) => k.includes("checklist"))).toEqual([])
    await call(owner, checklistUpdate, { id: first!.id, done: false })
  })
})

describe("Mark complete", () => {
  it("freezes the visit's copy, once", async () => {
    expect(await rows(closeId)).toHaveLength(0)
    await call(owner, visitsMarkClosed, { id: closeId })
    const svc = (await db.select().from(s.visit).where(eq(s.visit.id, closeId)))[0]!
    const expected = CHECKLISTS[svc.kind] ?? []
    expect((await rows(closeId)).map((r) => r.label).sort()).toEqual([...expected].sort())
    const ids = (await rows(closeId)).map((r) => r.id).sort()
    await call(owner, visitsMarkClosed, { id: closeId })
    expect((await rows(closeId)).map((r) => r.id).sort()).toEqual(ids)
  })
})

describe("photos for an item", () => {
  it("carries the item's id, shows on the item and refuses an item of another visit", async () => {
    const [first] = await items(owner, mineId)
    const photo = await call(tech, photosAdd, { id: mineId, blobKey: put(mineId), checklistItemId: first!.id })
    expect(photo.checklistItemId).toBe(first!.id)
    expect((await call(owner, photosList, { id: mineId })).data.find((p: { id: string }) => p.id === photo.id).checklistItemId).toBe(first!.id)
    expect((await call(owner, checklistList, { id: mineId })).data.find((i: { id: string }) => i.id === first!.id).photos).toEqual([{ id: photo.id }])
    const [foreign] = await items(owner, theirsId)
    await expect(call(tech, photosAdd, { id: mineId, blobKey: put(mineId), checklistItemId: foreign!.id })).rejects.toMatchObject({ code: "invalid" })
    await expect(call(tech, photosAdd, { id: mineId, blobKey: put(mineId), checklistItemId: "no-such" })).rejects.toMatchObject({ code: "invalid" })
    // an ordinary photo has none
    expect((await call(tech, photosAdd, { id: mineId, blobKey: put(mineId) })).checklistItemId).toBeNull()
  })

  it("never tells a customer which item a photo is for, and a customer cannot attach one", async () => {
    const [first] = await items(owner, mineId)
    await expect(call(customerPerson(customerId), photosAdd, { id: mineId, blobKey: put(mineId), checklistItemId: first!.id })).rejects.toMatchObject({ code: "forbidden" })
    const mine = await db.select().from(s.photo).where(and(eq(s.photo.visitId, mineId), eq(s.photo.checklistItemId, first!.id)))
    await db.update(s.photo).set({ shownToCustomer: true }).where(inArray(s.photo.id, mine.map((p) => p.id)))
    await db.update(s.visit).set({ status: "completed" }).where(eq(s.visit.id, mineId))
    const seen = (await call(customerPerson(customerId), photosList, { id: mineId })).data
    expect(seen.length).toBeGreaterThan(0)
    expect(seen.every((p: { checklistItemId: unknown }) => p.checklistItemId === null)).toBe(true)
    await db.update(s.visit).set({ status: "scheduled" }).where(eq(s.visit.id, mineId))
  })
})

describe("services.update checklistTemplate", () => {
  it("cleans the list, logs one line in the service's name, and reads back as the saved list", async () => {
    const repair = (await call(owner, servicesList, {})).data.find((r: { key: string }) => r.key === "repair")
    expect(repair.checklist).toEqual(CHECKLISTS.repair)
    const saved = await call(owner, servicesUpdate, { id: repair.id, checklistTemplate: ["  Run every zone ", "", "Run every zone", "Find the problem"] })
    expect(saved.checklist).toEqual(["Run every zone", "Find the problem"])
    const [row] = await db.select().from(s.service).where(eq(s.service.id, repair.id))
    expect(row!.checklistTemplate).toEqual(["Run every zone", "Find the problem"])
    const log = (await db.select().from(s.settingsChange).where(eq(s.settingsChange.field, `${repair.name} checklist`)))
    expect(log).toHaveLength(1)
    expect(log[0]).toMatchObject({ fromValue: "5 items", toValue: "2 items", byEmail: owner.email })
    // the same list again, and the default as it stands, log nothing
    await call(owner, servicesUpdate, { id: repair.id, checklistTemplate: ["Run every zone", "Find the problem"] })
    expect(await db.select().from(s.settingsChange).where(eq(s.settingsChange.field, `${repair.name} checklist`))).toHaveLength(1)
  })

  it("refuses too many items and a long label, and is the admin's", async () => {
    const repair = (await call(owner, servicesList, {})).data.find((r: { key: string }) => r.key === "repair")
    await expect(call(owner, servicesUpdate, { id: repair.id, checklistTemplate: Array.from({ length: MAX_ITEMS + 1 }, (_, i) => `Step ${i}`) })).rejects.toMatchObject({ code: "unprocessable" })
    await expect(call(owner, servicesUpdate, { id: repair.id, checklistTemplate: ["x".repeat(MAX_LABEL + 1)] })).rejects.toMatchObject({ code: "unprocessable" })
    await expect(call(tech, servicesUpdate, { id: repair.id, checklistTemplate: ["x"] })).rejects.toMatchObject({ code: "forbidden" })
  })
})
