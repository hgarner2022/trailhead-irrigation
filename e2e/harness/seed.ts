// The throwaway database's contents: the repo's own seed (organization, services, the snapshot's two people) plus a small set of believable
// fake customers with visits and one unpaid invoice (e2e/harness/data.ts). Days are counted from today in Mountain time, the business's clock.
import { eq } from "drizzle-orm"
import type { Database } from "@/db/types"
import * as s from "@/db/schema"
import { seed } from "@/db/seed"
import snapshot from "@/lib/admin/fixtures/snapshot.json"
import type { AdminData } from "@/lib/admin/types"
import { CUSTOMERS, INVOICE, dayFromToday, ORG_ID, OWNER, TECH, VISIT_IDS, workdayFromToday, type FakeCustomer } from "./data"


interface VisitSeed {
  id: string
  who: FakeCustomer
  personId: string
  on: string
  time: string
  status: "scheduled" | "completed"
  done?: boolean
  /** a repair unless said: only a spring turn-on, inspection or blowout lets the customer pick another day online */
  kind?: "repair" | "turn-on"
}

export async function seedE2e(db: Database): Promise<void> {
  const data = snapshot as AdminData
  await seed(db, data, { organizationId: ORG_ID, admins: [] })
  // The snapshot's two people sign in: Ryan as the owner, Tech Two as a tech.
  await db.update(s.person).set({ email: OWNER.email, phone: "+13035550190" }).where(eq(s.person.id, OWNER.id))
  await db.update(s.person).set({ email: TECH.email, phone: "+13035550191", role: "tech" }).where(eq(s.person.id, TECH.id))

  const services = {
    repair: { row: (await db.select().from(s.service).where(eq(s.service.key, "repair")))[0], line: "Repair" },
    "turn-on": { row: (await db.select().from(s.service).where(eq(s.service.key, "turn-on-8")))[0], line: "Spring turn-on" },
  }
  if (!services.repair.row || !services["turn-on"].row) throw new Error("the services were not seeded")

  const people = Object.values(CUSTOMERS)
  for (const c of people) {
    await db.insert(s.customer).values({ id: c.id, organizationId: ORG_ID, firstName: c.first, lastName: c.last, email: c.email, phone: c.phone })
    await db.insert(s.property).values({ id: `prop_${c.id}`, organizationId: ORG_ID, customerId: c.id, address: c.address, town: "Erie", zones: 6 })
    await db.insert(s.consent).values({ organizationId: ORG_ID, customerId: c.id, termsVersion: "2026-11", termsAcceptedAt: new Date(), marketingOptIn: false, source: "admin" })
  }

  const visits: VisitSeed[] = [
    { id: VISIT_IDS.mayaComing, who: CUSTOMERS.maya, personId: OWNER.id, on: dayFromToday(12), time: "09:00", status: "scheduled" },
    { id: "vis_e2e_maya_past", who: CUSTOMERS.maya, personId: OWNER.id, on: dayFromToday(-20), time: "10:00", status: "completed", done: true },
    { id: VISIT_IDS.danaComing, who: CUSTOMERS.dana, personId: OWNER.id, on: dayFromToday(12), time: "10:00", status: "scheduled", kind: "turn-on" },
    { id: VISIT_IDS.leoComing, who: CUSTOMERS.leo, personId: OWNER.id, on: dayFromToday(12), time: "11:00", status: "scheduled" },
    { id: "vis_e2e_priya_done", who: CUSTOMERS.priya, personId: OWNER.id, on: dayFromToday(-1), time: "09:00", status: "completed", done: true },
    { id: VISIT_IDS.chrisToday, who: CUSTOMERS.chris, personId: OWNER.id, on: dayFromToday(0), time: "13:00", status: "scheduled" },
    { id: VISIT_IDS.graceToday, who: CUSTOMERS.grace, personId: TECH.id, on: dayFromToday(0), time: "09:00", status: "scheduled" },
    { id: VISIT_IDS.henryToday, who: CUSTOMERS.henry, personId: OWNER.id, on: dayFromToday(0), time: "11:00", status: "scheduled" },
    { id: VISIT_IDS.kitToday, who: CUSTOMERS.kit, personId: OWNER.id, on: workdayFromToday(), time: "10:00", status: "scheduled" },
    { id: VISIT_IDS.nedComing, who: CUSTOMERS.ned, personId: OWNER.id, on: dayFromToday(14), time: "14:00", status: "scheduled" },
  ]
  let n = 0
  for (const v of visits) {
    n += 1
    const kind = v.kind ?? "repair"
    const { row: service, line } = services[kind]
    const jobId = `job_${v.id}`
    await db.insert(s.job).values({ id: jobId, organizationId: ORG_ID, customerId: v.who.id, propertyId: `prop_${v.who.id}`, source: "office", soldOn: dayFromToday(-30) })
    await db.insert(s.visit).values({
      id: v.id, organizationId: ORG_ID, jobId, customerId: v.who.id, propertyId: `prop_${v.who.id}`, serviceId: service!.id, kind, status: v.status,
      personId: v.personId, scheduledOn: v.on, startTime: v.time, durationMinutes: 60, stopOrder: n, completedOn: v.done ? v.on : null,
    })
    await db.insert(s.lineItem).values({ organizationId: ORG_ID, jobId, serviceId: service!.id, visitId: v.id, name: line, unitPrice: 145 })
    // A visit already done and paid: Maya's past one has its payment, Priya's is left unpaid with an invoice.
    if (v.id === "vis_e2e_maya_past") {
      await db.insert(s.charge).values({ organizationId: ORG_ID, jobId, customerId: v.who.id, visitId: v.id, paidOn: v.on, amount: 145, status: "succeeded", method: "check", reference: "1042" })
    }
  }

  const priyaJob = "job_vis_e2e_priya_done"
  await db.insert(s.invoice).values({
    id: INVOICE.id, organizationId: ORG_ID, jobId: priyaJob, customerId: CUSTOMERS.priya.id, number: INVOICE.number,
    lines: [{ name: "Repair", description: null, quantity: 1, unitPrice: 145, taxable: false, visitId: "vis_e2e_priya_done" }],
    amount: 145, tax: 0, total: INVOICE.total, sentOn: dayFromToday(-1), dueOn: dayFromToday(13),
  })
}
