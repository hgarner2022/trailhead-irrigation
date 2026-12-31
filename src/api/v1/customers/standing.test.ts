// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { eventWords } from "@/lib/events/words"
import { messageChannel } from "@/lib/messaging/queue"
import { callApi } from "../../core/call"
import { apiDb, ctxFor, eventsOf, owner, readKey, writeKey } from "../../test-helpers"
import { jobsCancel } from "../jobs/cancel"
import { visitsCreate } from "../visits/office"
import { customersCreate, customersGet } from "./handlers"
import { customersArchive, customersSetContactBy, customersSetDoNotService, customersUnarchive } from "./standing"

let db: TestDb
let id: string
beforeAll(async () => {
  db = await apiDb()
  id = (await callApi(ctxFor(db, writeKey), customersCreate, { firstName: "Gus", lastName: "Archer", email: "gus@example.com", phone: "303-555-0177", property: { address: "9 Fir St", town: "Erie" } })).id
})
afterAll(() => db.close())

const office = () => ctxFor(db, owner)
const row = async () => (await db.select().from(s.customer).where(eq(s.customer.id, id)))[0]!
const story = async () => (await eventsOf(db, { kind: "customer.edited", aboutId: id })).map((e) => eventWords({ kind: e.kind, detail: e.detail as Record<string, unknown>, who: e.who }).what)

describe("archive", () => {
  it("a new customer is not archived, not marked and has no stored way to be reached", async () => {
    expect(await callApi(office(), customersGet, { id })).toMatchObject({ archivedAt: null, doNotService: null, contactBy: null })
  })

  it("archives, once, and says so on the story; nothing is deleted", async () => {
    const out = await callApi(office(), customersArchive, { id })
    expect(out.archivedAt).toBe("2027-04-20T15:00:00.000Z")
    await callApi(office(), customersArchive, { id })
    expect((await story()).filter((w) => w === "Archived")).toHaveLength(1)
    expect(await callApi(office(), customersGet, { id })).toMatchObject({ firstName: "Gus", properties: [{ address: "9 Fir St" }] })
  })

  it("unarchives, once", async () => {
    expect((await callApi(office(), customersUnarchive, { id })).archivedAt).toBeNull()
    await callApi(office(), customersUnarchive, { id })
    expect((await story()).filter((w) => w === "Back on the Customers list")).toHaveLength(1)
  })

  it("is refused while a job is open, naming it, and allowed once the job is canceled", async () => {
    const made = await callApi(office(), visitsCreate, { customerId: id, serviceKey: "repair" })
    await expect(callApi(office(), customersArchive, { id })).rejects.toMatchObject({ code: "conflict", message: "Open jobs: Sprinkler repair. Finish or cancel them first." })
    expect((await row()).archivedAt).toBeNull()
    await callApi(office(), jobsCancel, { id: made.jobId })
    expect((await callApi(office(), customersArchive, { id })).archivedAt).not.toBeNull()
  })

  it("new work brings an archived customer back and says so", async () => {
    expect((await row()).archivedAt).not.toBeNull()
    const made = await callApi(office(), visitsCreate, { customerId: id, serviceKey: "repair" })
    expect((await row()).archivedAt).toBeNull()
    expect(await story()).toContain("Active again")
    await callApi(office(), jobsCancel, { id: made.jobId })
  })

  // a tech's refusal is held by `tech-scope.test.ts` (all four are admin-only calls)
  it("needs the write scope: a read key is refused", async () => {
    for (const handler of [customersArchive, customersUnarchive]) await expect(callApi(ctxFor(db, readKey), handler, { id })).rejects.toMatchObject({ code: "forbidden" })
  })
})

describe("do not service", () => {
  it("marks with a reason only staff read, changes the reason, and clears; the same answer twice writes nothing", async () => {
    expect((await callApi(office(), customersSetDoNotService, { id, on: true, reason: " Two unpaid invoices " })).doNotService).toEqual({ reason: "Two unpaid invoices" })
    await callApi(office(), customersSetDoNotService, { id, on: true, reason: "Two unpaid invoices" })
    expect((await callApi(office(), customersSetDoNotService, { id, on: true })).doNotService).toEqual({ reason: null })
    expect((await callApi(office(), customersSetDoNotService, { id, on: false })).doNotService).toBeNull()
    await callApi(office(), customersSetDoNotService, { id, on: false })
    expect((await story()).filter((w) => w.includes("Do not service")).sort()).toEqual(["Cleared Do not service", "Marked Do not service", "Marked Do not service: Two unpaid invoices"])
  })

  it("blocks nothing: a job is still made for a marked customer", async () => {
    await callApi(office(), customersSetDoNotService, { id, on: true })
    const made = await callApi(office(), visitsCreate, { customerId: id, serviceKey: "repair" })
    expect(made.jobId).toBeTruthy()
    await callApi(office(), jobsCancel, { id: made.jobId })
    await callApi(office(), customersSetDoNotService, { id, on: false })
  })
})

describe("contact by", () => {
  const channel = async (kind: string) => messageChannel(db, await row(), kind)

  it("with nothing stored a text kind goes by text, as before", async () => {
    expect(await channel("day-before")).toBe("sms")
    expect(await channel("on-the-way")).toBe("sms")
    expect(await channel("receipt")).toBe("email")
  })

  it("email: a kind with an email form goes by email; On my way still goes by text", async () => {
    expect((await callApi(office(), customersSetContactBy, { id, contactBy: "email" })).contactBy).toBe("email")
    expect(await channel("day-before")).toBe("email")
    expect(await channel("date-moved")).toBe("email")
    expect(await channel("on-the-way")).toBe("sms")
    expect(await channel("receipt")).toBe("email")
    expect(await story()).toContain("Customer details changed: contact by")
  })

  it("email with no email on file cannot be kept: the customer is still reached, by text", async () => {
    const before = await row()
    expect(await messageChannel(db, { ...before, email: null }, "day-before")).toBe("sms")
  })

  it("text and both: as before", async () => {
    for (const contactBy of ["text", "both"] as const) {
      await callApi(office(), customersSetContactBy, { id, contactBy })
      expect(await channel("day-before")).toBe("sms")
      expect(await channel("receipt")).toBe("email")
    }
  })

  it("a reply of STOP still stops every text, whatever is stored", async () => {
    await db.insert(s.consent).values({ organizationId: (await row()).organizationId, customerId: id, source: "reply", note: "STOP", marketingOptIn: false, marketingChannels: [], recordedAt: new Date("2027-04-20T16:00:00Z") })
    expect(await channel("day-before")).toBe("email")
    expect(await channel("on-the-way")).toBeNull()
  })
})
