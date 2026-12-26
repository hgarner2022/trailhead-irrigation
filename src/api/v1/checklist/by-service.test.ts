// @vitest-environment node
// A visit's checklist is the one saved on the exact service it was sold as, read from the visit's own line (Dec 26 2026): `visit.service_id` is written by nothing, and by kind a
// "Water efficiency and drip" visit read the consultation's list and a "Larger sprinkler repair" the repair's.
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { and, eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { CHECKLISTS } from "@/lib/checklists"
import { callApi } from "../../core/call"
import { apiDb, ctxFor, linesOfJob, ORG, owner } from "../../test-helpers"
import { servicesList, servicesUpdate } from "../services/handlers"
import { visitsCreate } from "../visits/office"
import { checklistList } from "./handlers"

let db: TestDb
beforeAll(async () => { db = await apiDb() })
afterAll(() => db.close())

const office = () => ctxFor(db, owner)
let n = 0
const sell = (serviceKey: string, zones?: number) => callApi(office(), visitsCreate, {
  newCustomer: { firstName: "Cora", lastName: "Checklist", email: `cora${++n}@example.com`, phone: "303-555-0144", property: { address: `${n} Checklist Ct`, town: "Erie", ...(zones ? { zones } : {}) } },
  serviceKey, confirm: true,
} as never)
const labels = async (visitId: string) => (await callApi(office(), checklistList, { id: visitId })).data.map((i) => i.label)
const serviceRow = async (key: string) => (await db.select().from(s.service).where(and(eq(s.service.organizationId, ORG), eq(s.service.key, key))))[0]!
const save = async (key: string, checklistTemplate: string[]) => callApi(office(), servicesUpdate, { id: (await serviceRow(key)).id, checklistTemplate })

describe("the checklist of the service the visit was sold as", () => {
  it("nothing writes visit.service_id: the service is on the visit's line", async () => {
    const visit = await sell("water-efficiency")
    const [row] = await db.select().from(s.visit).where(eq(s.visit.id, visit.id))
    expect(row).toMatchObject({ kind: "consult", serviceId: null })
    expect(await linesOfJob(db, visit.jobId)).toMatchObject([{ visitId: visit.id, serviceKey: "water-efficiency" }])
  })

  it("a water efficiency visit gets the list saved on Water efficiency and drip, and a consultation keeps its own", async () => {
    await save("water-efficiency", ["Walk the beds", "Measure the drip zones", "Talk through the upgrades"])
    await save("consult", ["Walk the yard", "Answer questions"])
    expect(await labels((await sell("water-efficiency")).id)).toEqual(["Walk the beds", "Measure the drip zones", "Talk through the upgrades"])
    expect(await labels((await sell("consult")).id)).toEqual(["Walk the yard", "Answer questions"])
  })

  it("a larger repair gets its own list, saved or not, and a repair the repair's", async () => {
    // never saved: the larger repair's default is no checklist, where by kind it read the repair's five steps
    expect((await serviceRow("repair-large")).checklistTemplate).toBeNull()
    expect(await labels((await sell("repair-large")).id)).toEqual([])
    await save("repair-large", ["Dig up the line", "Replace the valve", "Backfill and test"])
    expect(await labels((await sell("repair-large")).id)).toEqual(["Dig up the line", "Replace the valve", "Backfill and test"])
    expect(await labels((await sell("repair")).id)).toEqual(CHECKLISTS.repair)
  })

  it("a zone-banded turn-on gets its band's list: the shared one, and its own row's when the bands differ", async () => {
    const twelve = await sell("turn-on-12", 10)
    expect(await linesOfJob(db, twelve.jobId)).toMatchObject([{ serviceKey: "turn-on-12" }])
    expect(await labels(twelve.id)).toEqual(CHECKLISTS["turn-on"])
    // Settings writes every band the same list; a band saved alone (an API key) is still the list of that band's visits and of no other band's
    const bands = (await callApi(office(), servicesList, {})).data.filter((r) => r.kind === "turn-on")
    expect(bands.length).toBeGreaterThan(1)
    await save("turn-on-12", ["Only the twelve-zone band"])
    expect(await labels((await sell("turn-on-12", 10)).id)).toEqual(["Only the twelve-zone band"])
    expect(await labels((await sell("turn-on-8", 6)).id)).toEqual(CHECKLISTS["turn-on"])
    for (const band of bands) await callApi(office(), servicesUpdate, { id: band.id, checklistTemplate: ["Open the backflow", "Run every zone"] })
    expect(await labels((await sell("turn-on-16", 14)).id)).toEqual(["Open the backflow", "Run every zone"])
  })

  it("a visit that has its copy keeps it when its service's list changes", async () => {
    const visit = await sell("water-efficiency")
    const before = await labels(visit.id)
    await save("water-efficiency", ["A new list"])
    expect(await labels(visit.id)).toEqual(before)
    expect(await labels((await sell("water-efficiency")).id)).toEqual(["A new list"])
  })

  it("an old visit no line names a service for still reads the service of its kind", async () => {
    const sold = await sell("repair-large")
    const copy = { organizationId: ORG, jobId: sold.jobId, customerId: sold.customerId, propertyId: (await db.select().from(s.visit).where(eq(s.visit.id, sold.id)))[0]!.propertyId, status: "scheduled" as const }
    // no line at all
    const [bare] = await db.insert(s.visit).values({ ...copy, kind: "repair" }).returning()
    expect(await labels(bare!.id)).toEqual(CHECKLISTS.repair)
    // a line with no service (typed by the office), and a line naming a service of another kind
    const [typed] = await db.insert(s.visit).values({ ...copy, kind: "repair" }).returning()
    await db.insert(s.lineItem).values([
      { organizationId: ORG, jobId: sold.jobId, visitId: typed!.id, name: "Repair", unitPrice: 145 },
      { organizationId: ORG, jobId: sold.jobId, visitId: typed!.id, name: "Blowout", unitPrice: 95, serviceId: (await serviceRow("blowout")).id },
    ])
    expect(await labels(typed!.id)).toEqual(CHECKLISTS.repair)
  })

  it("a live line decides before a canceled one, and visit.service_id, were it ever set, before both", async () => {
    const sold = await sell("repair")
    const [row] = await db.select().from(s.visit).where(eq(s.visit.id, sold.id))
    const copy = { organizationId: ORG, jobId: sold.jobId, customerId: row!.customerId, propertyId: row!.propertyId, status: "scheduled" as const, kind: "repair" as const }
    const large = await serviceRow("repair-large")
    await callApi(office(), servicesUpdate, { id: large.id, checklistTemplate: ["Larger repair list"] })
    const [two] = await db.insert(s.visit).values(copy).returning()
    await db.insert(s.lineItem).values([
      { organizationId: ORG, jobId: sold.jobId, visitId: two!.id, name: "Repair", unitPrice: 145, serviceId: (await serviceRow("repair")).id, cancelledAt: new Date("2027-04-01T12:00:00Z"), createdAt: new Date("2027-03-01T12:00:00Z") },
      { organizationId: ORG, jobId: sold.jobId, visitId: two!.id, name: "Larger repair", unitPrice: 0, serviceId: large.id, createdAt: new Date("2027-04-01T12:00:00Z") },
    ])
    expect(await labels(two!.id)).toEqual(["Larger repair list"])
    const [own] = await db.insert(s.visit).values({ ...copy, serviceId: large.id }).returning()
    await db.insert(s.lineItem).values({ organizationId: ORG, jobId: sold.jobId, visitId: own!.id, name: "Repair", unitPrice: 145, serviceId: (await serviceRow("repair")).id })
    expect(await labels(own!.id)).toEqual(["Larger repair list"])
  })
})
