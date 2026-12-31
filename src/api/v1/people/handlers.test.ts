// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { eq } from "drizzle-orm"
import type { TestDb } from "@/db/test-db"
import { callApi } from "../../core/call"
import * as s from "@/db/schema"
import { adminKey, apiDb, ctxFor, ORG, readKey, tech, writeKey } from "../../test-helpers"
import { peopleCreate, peopleDeactivate, peopleList, peopleUpdate, personByAnyId, resolvePersonId } from "./handlers"

let db: TestDb
beforeAll(async () => {
  db = await apiDb()
})
afterAll(() => db.close())

const capacity = { "turn-on": 6, inspection: 5, blowout: 10, repair: 4, other: 2 }

describe("people", () => {
  it("lists owners first, then by name: Ryan with his truck and working days, the seeded admin, the second truck", async () => {
    const out = await callApi(ctxFor(db, readKey), peopleList, {})
    // The test organization has two owners: the seeded sign-in (owner@example.com) and Ryan, merged from Truck 1.
    expect(out.data.map((p) => [p.name, p.role])).toEqual([["Owner", "admin"], ["Ryan Garner", "admin"], ["Tech Two", "tech"]])
    expect(out.data[1]).toMatchObject({ name: "Ryan Garner", initials: "RG", truck: "Truck 1", role: "admin", email: null, canSignIn: false, jobberUserId: "jobber-user-1", workingDays: ["mon", "tue", "wed", "thu", "fri"], hasCalendarFeed: false, active: true })
    expect(out.data[0]).toMatchObject({ email: "owner@example.com", canSignIn: true, truck: null })
    expect(out.data[2]!.workingDays).toContain("sat")
  })
  it("filters by active", async () => {
    const active = await callApi(ctxFor(db, readKey), peopleList, { active: "true" })
    expect(active.data.every((p) => p.active)).toBe(true)
    expect((await callApi(ctxFor(db, readKey), peopleList, { active: "false" })).data).toEqual([])
  })
  it("needs the admin scope to change anyone", async () => {
    const ryan = (await callApi(ctxFor(db, readKey), peopleList, {})).data.find((p) => p.name === "Ryan Garner")!
    await expect(callApi(ctxFor(db, writeKey), peopleCreate, { name: "Sam Tech" })).rejects.toMatchObject({ code: "forbidden" })
    await expect(callApi(ctxFor(db, writeKey), peopleUpdate, { id: ryan.id, name: "X" })).rejects.toMatchObject({ code: "forbidden" })
    await expect(callApi(ctxFor(db, writeKey), peopleDeactivate, { id: ryan.id })).rejects.toMatchObject({ code: "forbidden" })
  })
  it("creates a tech with a sign-in email and no truck, and deactivates them", async () => {
    const made = await callApi(ctxFor(db, adminKey), peopleCreate, { name: "Sam Tech", email: "sam@example.com", role: "tech", workingDays: ["mon"], capacityByKind: capacity })
    expect(made).toMatchObject({ name: "Sam Tech", initials: "ST", email: "sam@example.com", role: "tech", truck: null, canSignIn: true, active: true, workingDays: ["mon"], capacityByKind: capacity, seasonStart: null, seasonEnd: null })
    const off = await callApi(ctxFor(db, adminKey), peopleDeactivate, { id: made.id })
    expect(off).toMatchObject({ active: false, canSignIn: false })
    expect((await callApi(ctxFor(db, readKey), peopleList, { active: "false" })).data.map((p) => p.id)).toEqual([made.id])
  })
  it("adding someone who was removed, by their email, brings their own row back as it is typed now", async () => {
    const first = await callApi(ctxFor(db, adminKey), peopleCreate, { name: "Kim Vale", email: "kim@example.com", truck: "Kim Vale", phone: "303-555-0177" })
    await callApi(ctxFor(db, adminKey), peopleDeactivate, { id: first.id })
    const back = await callApi(ctxFor(db, adminKey), peopleCreate, { name: "Kim Vale-Ortiz", email: "Kim@example.com" })
    expect(back).toMatchObject({ id: first.id, name: "Kim Vale-Ortiz", active: true, canSignIn: true, truck: null, phone: null })
    await expect(callApi(ctxFor(db, adminKey), peopleCreate, { name: "Another", email: "kim@example.com" })).rejects.toMatchObject({ code: "conflict" })
    await callApi(ctxFor(db, adminKey), peopleDeactivate, { id: first.id })
    await callApi(ctxFor(db, adminKey), peopleUpdate, { id: first.id, email: null })
  })
  it("fills in the defaults: role tech, Monday to Friday, the schema's capacity, initials from a one-word name", async () => {
    const made = await callApi(ctxFor(db, adminKey), peopleCreate, { name: "Cher" })
    expect(made).toMatchObject({ role: "tech", initials: "CH", email: null, phone: null, canSignIn: false, workingDays: ["mon", "tue", "wed", "thu", "fri"], capacityByKind: { "turn-on": 8, inspection: 8, blowout: 10, repair: 4, other: 2 } })
    const given = await callApi(ctxFor(db, adminKey), peopleCreate, { name: "Jo Ann Smith", initials: "JAS", seasonStart: "2027-04-01", seasonEnd: "2027-11-15" })
    expect(given).toMatchObject({ initials: "JAS", seasonStart: "2027-04-01", seasonEnd: "2027-11-15" })
  })
  it("stores an email lowercased and refuses a second person with the same email in any case", async () => {
    const made = await callApi(ctxFor(db, adminKey), peopleCreate, { name: "Pat Lee", email: "  Pat.Lee@Example.com " })
    expect(made.email).toBe("pat.lee@example.com")
    await expect(callApi(ctxFor(db, adminKey), peopleCreate, { name: "Other Pat", email: "PAT.LEE@example.com" })).rejects.toMatchObject({ code: "conflict", message: "That email already belongs to Pat Lee" })
    const other = await callApi(ctxFor(db, adminKey), peopleCreate, { name: "Other Pat" })
    await expect(callApi(ctxFor(db, adminKey), peopleUpdate, { id: other.id, email: "pat.lee@EXAMPLE.com" })).rejects.toMatchObject({ code: "conflict", message: "That email already belongs to Pat Lee" })
    // Keeping your own email, in another case, is not a conflict.
    expect((await callApi(ctxFor(db, adminKey), peopleUpdate, { id: made.id, email: "PAT.LEE@example.com", phone: "303-555-0101" })).email).toBe("pat.lee@example.com")
    // null clears the email, and with it the sign-in.
    expect(await callApi(ctxFor(db, adminKey), peopleUpdate, { id: made.id, email: null })).toMatchObject({ email: null, canSignIn: false, phone: "303-555-0101" })
  })
  it("updates a person and reports a calendar feed only as present", async () => {
    const ryan = (await callApi(ctxFor(db, readKey), peopleList, {})).data.find((p) => p.name === "Ryan Garner")!
    const fed = await callApi(ctxFor(db, adminKey), peopleUpdate, { id: ryan.id, calendarFeedUrl: "webcal://calendar.example.com/ryan.ics", truck: "Truck 1 (the white one)" })
    // A partial update changes only what it names: the role, days and capacity stay.
    expect(fed).toMatchObject({ hasCalendarFeed: true, truck: "Truck 1 (the white one)", role: "admin", workingDays: ryan.workingDays, capacityByKind: ryan.capacityByKind })
    expect(JSON.stringify(fed)).not.toContain("calendar.example.com")
    // a link the server must not fetch is refused with the words a bad value has always had, and the saved one stands
    for (const bad of ["https://localhost/a.ics", "https://10.0.0.5/a.ics", "https://[::1]/a.ics", "https://db.internal/a.ics", "https://calendar.example.com:8443/a.ics", "https://u:p@calendar.example.com/a.ics"]) {
      const error = await callApi(ctxFor(db, adminKey), peopleUpdate, { id: ryan.id, calendarFeedUrl: bad }).catch((e) => e)
      expect(error).toMatchObject({ code: "invalid" })
      expect(JSON.stringify(error.issues)).toContain("That value is not valid")
      expect(JSON.stringify(error.issues)).not.toContain(bad)
    }
    expect(await callApi(ctxFor(db, adminKey), peopleUpdate, { id: ryan.id, calendarFeedUrl: null, truck: "Truck 1" })).toMatchObject({ hasCalendarFeed: false, truck: "Truck 1" })
    await expect(callApi(ctxFor(db, adminKey), peopleUpdate, { id: "missing", name: "x" })).rejects.toMatchObject({ code: "not_found" })
  })
  it("stores the hours, reads null as 09:00 to 17:00 elsewhere, and refuses a day that ends before it starts", async () => {
    const made = await callApi(ctxFor(db, adminKey), peopleCreate, { name: "Hours Tech", hoursStart: "07:00", hoursEnd: "15:30" })
    expect(made).toMatchObject({ hoursStart: "07:00", hoursEnd: "15:30" })
    const later = await callApi(ctxFor(db, adminKey), peopleUpdate, { id: made.id, hoursStart: "08:00" })
    expect(later).toMatchObject({ hoursStart: "08:00", hoursEnd: "15:30" })
    // The other end is read as it stands: a start at 16:00 is after the 15:30 end.
    await expect(callApi(ctxFor(db, adminKey), peopleUpdate, { id: made.id, hoursStart: "16:00" })).rejects.toMatchObject({ code: "unprocessable" })
    await expect(callApi(ctxFor(db, adminKey), peopleUpdate, { id: made.id, hoursEnd: "08:00" })).rejects.toMatchObject({ code: "unprocessable" })
    await expect(callApi(ctxFor(db, adminKey), peopleUpdate, { id: made.id, hoursEnd: "5pm" })).rejects.toMatchObject({ code: "invalid" })
    // null clears one back to its default: a 07:00 start with the default 17:00 end is fine, a 18:00 start against it is not.
    expect(await callApi(ctxFor(db, adminKey), peopleUpdate, { id: made.id, hoursStart: null, hoursEnd: null })).toMatchObject({ hoursStart: null, hoursEnd: null })
    await expect(callApi(ctxFor(db, adminKey), peopleUpdate, { id: made.id, hoursStart: "18:00" })).rejects.toMatchObject({ code: "unprocessable" })
    const plain = await callApi(ctxFor(db, adminKey), peopleCreate, { name: "Default Hours" })
    expect(plain).toMatchObject({ hoursStart: null, hoursEnd: null })
    await expect(callApi(ctxFor(db, adminKey), peopleCreate, { name: "Night Owl", hoursStart: "18:00" })).rejects.toMatchObject({ code: "unprocessable" })
  })
  it("lets an admin step down while another admin stays, and refuses to demote the only one", async () => {
    const [first, second] = (await callApi(ctxFor(db, readKey), peopleList, { active: "true" })).data.filter((p) => p.role === "admin")
    expect((await callApi(ctxFor(db, adminKey), peopleUpdate, { id: second!.id, role: "tech" })).role).toBe("tech")
    await expect(callApi(ctxFor(db, adminKey), peopleUpdate, { id: first!.id, role: "tech" })).rejects.toMatchObject({ code: "unprocessable", message: "Keep at least one admin." })
    // Naming the role they already have is not a demotion; neither is a change that leaves the role alone.
    expect((await callApi(ctxFor(db, adminKey), peopleUpdate, { id: first!.id, role: "owner", phone: "303-555-0100" })).role).toBe("admin")
    expect((await callApi(ctxFor(db, adminKey), peopleUpdate, { id: first!.id, name: first!.name })).role).toBe("admin")
    expect((await callApi(ctxFor(db, adminKey), peopleUpdate, { id: second!.id, role: "owner" })).role).toBe("admin")
  })
  it("keeps at least one admin", async () => {
    const owners = (await callApi(ctxFor(db, readKey), peopleList, { active: "true" })).data.filter((p) => p.role === "admin")
    expect(owners).toHaveLength(2)
    // one of the two has no email yet: they cannot sign in, so the other cannot leave
    const signs = owners.find((p) => p.email)!
    const quiet = owners.find((p) => !p.email)!
    await expect(callApi(ctxFor(db, adminKey), peopleDeactivate, { id: signs.id })).rejects.toMatchObject({ code: "unprocessable", message: "Keep at least one admin." })
    await callApi(ctxFor(db, adminKey), peopleUpdate, { id: quiet.id, email: "second.admin@example.com" })
    expect((await callApi(ctxFor(db, adminKey), peopleDeactivate, { id: owners[0]!.id })).active).toBe(false)
    await expect(callApi(ctxFor(db, adminKey), peopleDeactivate, { id: owners[1]!.id })).rejects.toMatchObject({ code: "unprocessable", message: "Keep at least one admin." })
    await expect(callApi(ctxFor(db, adminKey), peopleDeactivate, { id: "missing" })).rejects.toMatchObject({ code: "not_found" })
  })
  it("rejects bad input", async () => {
    await expect(callApi(ctxFor(db, adminKey), peopleCreate, { name: "" })).rejects.toMatchObject({ code: "invalid" })
    await expect(callApi(ctxFor(db, adminKey), peopleCreate, { name: "T", role: "boss" })).rejects.toMatchObject({ code: "invalid" })
    await expect(callApi(ctxFor(db, adminKey), peopleCreate, { name: "T", email: "not-an-email" })).rejects.toMatchObject({ code: "invalid" })
    await expect(callApi(ctxFor(db, adminKey), peopleCreate, { name: "T", workingDays: [] })).rejects.toMatchObject({ code: "invalid" })
    await expect(callApi(ctxFor(db, adminKey), peopleCreate, { name: "T", seasonStart: "April 1" })).rejects.toMatchObject({ code: "invalid" })
  })
  it("takes a start point: saved as written, its point forgotten and looked up again on the geocode task, cleared with null, logged in words", async () => {
    const made = await callApi(ctxFor(db, adminKey), peopleCreate, { name: "Start Tech", startAddress: "  12 Main St, Longmont, CO 80501 " })
    expect(made).toMatchObject({ startAddress: "12 Main St, Longmont, CO 80501", startPointFound: false })
    const queued = await db.select().from(s.queueItem)
    expect(queued.filter((q) => q.kind === "geocode" && (q.payload as { personId?: string }).personId === made.id)).toHaveLength(1)
    // the lookup answered
    await db.update(s.person).set({ startLat: 40.17, startLng: -105.1 }).where(eq(s.person.id, made.id))
    expect((await callApi(ctxFor(db, adminKey), peopleUpdate, { id: made.id, name: "Start Tech" })).startPointFound).toBe(true)
    // a new address forgets the point at once (Erie until the lookup answers) and queues a second lookup
    const moved = await callApi(ctxFor(db, adminKey), peopleUpdate, { id: made.id, startAddress: "5 Oak Ave, Erie, CO" })
    expect(moved).toMatchObject({ startAddress: "5 Oak Ave, Erie, CO", startPointFound: false })
    const again = (await db.select().from(s.queueItem)).filter((q) => q.kind === "geocode" && (q.payload as { personId?: string }).personId === made.id)
    expect(again.map((q) => (q.payload as { address: string }).address)).toEqual(["12 Main St, Longmont, CO 80501", "5 Oak Ave, Erie, CO"])
    expect(await callApi(ctxFor(db, adminKey), peopleUpdate, { id: made.id, startAddress: null })).toMatchObject({ startAddress: null, startPointFound: false })
    await expect(callApi(ctxFor(db, adminKey), peopleUpdate, { id: made.id, startAddress: "" })).rejects.toMatchObject({ code: "invalid" })
    await expect(callApi(ctxFor(db, adminKey), peopleUpdate, { id: made.id, startAddress: "x".repeat(201) })).rejects.toMatchObject({ code: "invalid" })
    const log = (await db.select().from(s.settingsChange)).filter((r) => r.field === "Start Tech start point")
    expect(log.map((r) => [r.fromValue, r.toValue])).toEqual([["12 Main St, Longmont, CO 80501", "5 Oak Ave, Erie, CO"], ["5 Oak Ave, Erie, CO", "None"]])
  })
  it("never gives a tech a start address, their own included; a key with read scope reads it", async () => {
    await db.insert(s.person).values({ id: "person_tess_start", organizationId: ORG, name: "Tess Start", initials: "TS", email: tech.email, role: "tech", truck: "Truck 7", startAddress: "9 Secret Rd, Erie, CO", startLat: 40.05, startLng: -105.05 })
    const mine = await callApi(ctxFor(db, tech), peopleList, {})
    expect(mine.data.map((p) => p.id)).toEqual(["person_tess_start"])
    expect(mine.data[0]).not.toHaveProperty("startAddress")
    expect(mine.data[0]).not.toHaveProperty("startPointFound")
    expect(JSON.stringify(mine)).not.toContain("Secret Rd")
    const office = await callApi(ctxFor(db, readKey), peopleList, {})
    expect(office.data.find((p) => p.id === "person_tess_start")).toMatchObject({ startAddress: "9 Secret Rd, Erie, CO", startPointFound: true })
    await expect(callApi(ctxFor(db, tech), peopleUpdate, { id: "person_tess_start", startAddress: "1 Other St" })).rejects.toMatchObject({ code: "forbidden" })
  })
  it("understands an old truck id for one season: the person's id, or that id with the person_ prefix", async () => {
    const ctx = { db, organizationId: ORG }
    expect(await resolvePersonId(ctx, "person_truck-1")).toBe("person_truck-1")
    expect(await resolvePersonId(ctx, "truck-1")).toBe("person_truck-1")
    expect((await personByAnyId(ctx, "truck-2"))?.name).toBe("Tech Two")
    await expect(resolvePersonId(ctx, "truck-9")).rejects.toMatchObject({ code: "not_found" })
    // another organization's person is not found, whichever way the id is written
    expect(await personByAnyId({ db, organizationId: "other-org" }, "truck-1")).toBeUndefined()
    expect(await personByAnyId({ db, organizationId: "other-org" }, "person_truck-1")).toBeUndefined()
  })
})
