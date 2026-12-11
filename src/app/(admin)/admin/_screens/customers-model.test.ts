import { describe, it, expect } from "vitest"
import type { Client, Pass, SoldJob, Visit, Yard } from "@/lib/admin/types"
import { JOBS_TODAY, jobsData } from "./jobs-fixture"
import { customerPageOf } from "./customer-page-model"
import { cardOf, customerRow, customerRows, customersContext, propertiesOf, propertyLines, unpaidOf, yardFromPass } from "./customers-model"

const TODAY = "2026-11-12T19:56:30Z"
const client: Client = {
  id: "c1",
  firstName: "Andrea",
  lastName: "Anderson",
  email: "andrea@example.com",
  phone: "+19705550123",
  address: "12 Briggs St",
  town: "Erie",
  jobberUrl: "",
  hasPass: true,
  lastVisitAt: "2026-10-22T18:00:00Z",
}
const pass: Pass = {
  id: "p1",
  number: "TH-2027-0001",
  season: 2027,
  clientId: "c1",
  firstName: "Andrea",
  lastName: "Anderson",
  town: "Erie",
  zones: 8,
  turnOnPreference: "earlier",
  blowoutPreference: "recommended",
  status: "active",
  visits: [
    { kind: "turn-on", window: "May", amount: 145 },
    { kind: "inspection", window: "July", amount: 145 },
    { kind: "blowout", window: "October", amount: 95 },
  ],
  stripeUrl: "",
  jobberUrl: "",
  accessNote: "Gate code 4471.",
  consent: { marketingOptIn: true, marketingChannels: ["email"], source: "checkout", recordedAt: "2026-11-12T19:00:00Z" },
}
const visit = (startAt: string, kind: Visit["kind"] = "blowout", status: Visit["status"] = "scheduled"): Visit => ({ id: startAt, clientId: "c1", clientName: "Andrea", town: "Erie", kind, status, startAt, isPass: false, jobberUrl: "" })

describe("customerRow", () => {
  it("reads the name, the property and the Season Pass chip's season of an active pass", () => {
    const row = customerRow(client, [pass], [], TODAY)
    expect(row).toMatchObject({ name: "Andrea Anderson", firstName: "Andrea", address: "12 Briggs St", town: "Erie", email: "andrea@example.com", phone: "+19705550123", property: "12 Briggs St, Erie", passSeason: 2027, passNumber: "TH-2027-0001" })
  })

  it("reads the first name alone where no last name is on record, the town alone as the property, and leaves contact out when the caller may not see it", () => {
    const row = customerRow({ id: "c2", firstName: "Ben", town: "Erie", jobberUrl: "", hasPass: false }, [], [], TODAY)
    expect(row.name).toBe("Ben")
    expect(row.property).toBe("Erie")
    expect(row).not.toHaveProperty("email")
    expect(row).not.toHaveProperty("phone")
    expect(row).not.toHaveProperty("address")
  })

  it("reads the next visit as its day in Mountain time, Today for today, and None for nothing ahead", () => {
    const row = customerRow(client, [pass], [visit("2026-10-22T18:00:00Z", "blowout", "completed"), visit("2027-05-04T05:30:00Z", "turn-on")], TODAY)
    expect(row.next).toBe("Mon, May 3")
    expect(row.nextKey).toBe("2027-05-03")
    const today = customerRow(client, [], [visit("2026-11-12T20:00:00Z", "repair")], TODAY)
    expect(today.next).toBe("Today")
    const none = customerRow({ ...client, hasPass: false }, [], [visit("2026-10-22T18:00:00Z")], TODAY)
    expect(none.next).toBe("None")
    expect(none.nextKey).toBeUndefined()
  })

  it("has no Season Pass chip for a canceled, expired or pending pass", () => {
    for (const status of ["cancelled", "lapsed", "pending"] as const) expect(customerRow(client, [{ ...pass, status }], [], TODAY).passSeason).toBeUndefined()
  })

  it("leaves the unpaid at 0 for a tech", () => {
    expect(customerRow(client, [], [], TODAY, [], [], true).unpaid).toBe(0)
  })
})

describe("a customer's status is the rule the customer's page reads", () => {
  const nora: Client = { id: "c9", firstName: "Nora", lastName: "Ortiz", town: "Erie", jobberUrl: "", hasPass: false }
  const repair = (over: Partial<SoldJob> = {}): SoldJob => ({ id: "j-repair", customerId: "c9", kind: "repair", status: "open", source: "office", soldOn: "2026-11-18", visitIds: ["v-repair"], ...over })
  const repairVisit = (over: Partial<Visit> = {}): Visit => ({ id: "v-repair", clientId: "c9", clientName: "Nora Ortiz", town: "Erie", kind: "repair", status: "scheduled", startAt: "2026-11-20T15:00:00Z", scheduledOn: "2026-11-20", isPass: false, jobberUrl: "", jobId: "j-repair", ...over })
  const data = (clients: Client[], over: Partial<Parameters<typeof customerRows>[0]> = {}) => ({ clients, passes: [] as Pass[], visits: [] as Visit[], jobs: [] as SoldJob[], services: undefined, ...over })

  it("is Active with a visit ahead, an active pass or an open job", () => {
    expect(customerRows(data([nora], { visits: [repairVisit()], jobs: [repair()] }), TODAY)[0]!.status).toBe("active")
    expect(customerRows(data([client], { passes: [pass] }), TODAY)[0]!.status).toBe("active")
  })

  it("is New with no job yet, and Past customer when the last job is older than 24 months with nothing ahead", () => {
    expect(customerRows(data([nora]), TODAY)[0]!.status).toBe("new")
    const old = repairVisit({ status: "completed", startAt: "2023-05-01T15:00:00Z", scheduledOn: "2023-05-01" })
    expect(customerRows(data([nora], { visits: [old], jobs: [repair({ status: "done", soldOn: "2023-05-01" })] }), TODAY)[0]!.status).toBe("past")
  })

  it("agrees with the customer page, status, next visit and unpaid, for every customer of the jobs fixture", () => {
    const rows = customerRows(jobsData, JOBS_TODAY)
    expect(rows.length).toBeGreaterThan(3)
    for (const row of rows) {
      const page = customerPageOf({ client: jobsData.clients.find((c) => c.id === row.id)!, data: jobsData, today: JOBS_TODAY, invoices: [], quotes: [], createdAt: "2026-04-14T15:00:00Z", tech: false })
      expect(row.status, row.name).toBe(page.status)
      expect(row.next === "None", row.name).toBe(page.band.next.value === "None")
    }
  })

  it("customerRows hands each customer their own jobs, visits and passes", () => {
    const rows = customerRows(data([nora, client], { passes: [pass], visits: [repairVisit()], jobs: [repair()] }), TODAY)
    expect(rows.map((r) => [r.id, r.next, r.passSeason])).toEqual([["c9", "Fri, Nov 20", undefined], ["c1", "None", 2027]])
  })
})

describe("unpaidOf: nothing is unpaid until work is complete", () => {
  type V = { jobId: string; status: Visit["status"]; price: number; payments?: { id: string; amount: number; method: string; status: string }[] }
  const job = (id: string, status: SoldJob["status"], owed: number, over: Partial<SoldJob> = {}) => ({ id, status, money: { paid: 0, total: owed, owed, words: "" }, ...over }) as unknown as SoldJob
  const visit = (jobId: string, status: Visit["status"], price: number, payments: V["payments"] = []): V => ({ jobId, status, price, payments })

  it("open work only owes nothing", () => {
    expect(unpaidOf([job("a", "open", 145), job("b", "open", 280)], [visit("a", "scheduled", 145), visit("b", "unscheduled", 280)] as never)).toBe(0)
  })
  it("a complete visit that is not paid is unpaid", () => {
    expect(unpaidOf([job("a", "done", 145)], [visit("a", "completed", 145)] as never)).toBe(145)
  })
  it("an invoice out is what is still to pay, sent or past due", () => {
    const invoice = { id: "i", status: "sent" } as never
    expect(unpaidOf([job("a", "done", 145, { invoice })], [visit("a", "completed", 145)] as never)).toBe(145)
    expect(unpaidOf([job("a", "done", 95, { invoice: { id: "i", status: "overdue" } as never })], [visit("a", "completed", 95)] as never)).toBe(95)
  })
  it("a part payment is taken off", () => {
    expect(unpaidOf([job("a", "done", 95)], [visit("a", "completed", 145)] as never)).toBe(95)
  })
  it("a refund puts the money back to owed, as the words say", () => {
    expect(unpaidOf([job("a", "done", 145)], [visit("a", "completed", 145, [{ id: "p", amount: 145, method: "check", status: "succeeded" }, { id: "r", amount: -145, method: "check", status: "succeeded" }])] as never)).toBe(145)
  })
  it("a Season Pass with one visit complete and unpaid owes that visit only", () => {
    const pass = job("p", "open", 280)
    const visits = [visit("p", "completed", 115), visit("p", "scheduled", 165)] as never
    expect(unpaidOf([pass], visits)).toBe(115)
    // the same pass with its complete visit paid owes nothing, and one with every visit still ahead owes nothing
    expect(unpaidOf([pass], [visit("p", "completed", 115, [{ id: "x", amount: 115, method: "card_on_file", status: "succeeded" }]), visit("p", "scheduled", 165)] as never)).toBe(0)
    expect(unpaidOf([pass], [visit("p", "scheduled", 115), visit("p", "scheduled", 165)] as never)).toBe(0)
  })
  it("leaves out canceled jobs and nothing at all is nothing", () => {
    expect(unpaidOf([job("a", "cancelled", 145)], [visit("a", "completed", 145)] as never)).toBe(0)
    expect(unpaidOf([])).toBe(0)
  })
})

describe("customersContext", () => {
  it("counts customers and those with a pass", () => {
    const rows = customerRows({ clients: [client, { ...client, id: "c2", firstName: "Ben", hasPass: false }], passes: [pass], visits: [{ ...visit("2027-04-20T15:00:00Z", "repair"), clientId: "c2" }], jobs: [], services: undefined }, TODAY)
    expect(customersContext(rows)).toBe("2 customers, 1 with a pass.")
    expect(customersContext([])).toBe("No customers yet.")
  })
})

describe("propertyLines", () => {
  const full: Yard = {
    zones: 8, controller: "Rachio 3 in the garage", backflowLocation: "north side", gateCode: "4471", mustBeHome: true, accessNote: "Dog loose, close the gate",
    contactName: "Dana", contactPhone: "+19705550123", notes: "Clay soil by the fence",
  }
  it("says each fact that is set, in the order the crew reads them", () => {
    expect(propertyLines(full, { canSeeContact: true })).toEqual([
      "8 zones", "Rachio 3 in the garage", "Backflow north side", "Gate code 4471", "Must be home", "Dog loose, close the gate", "Contact Dana, (970) 555-0123", "Property notes Clay soil by the fence",
    ])
  })
  it("skips what is not set and says Must be home only when it is true", () => {
    expect(propertyLines({ zones: 6, mustBeHome: false }, { canSeeContact: true })).toEqual(["6 zones"])
    expect(propertyLines({ mustBeHome: false }, { canSeeContact: true })).toEqual([])
    expect(propertyLines(undefined, { canSeeContact: true })).toEqual([])
  })
  it("keeps the gate code and the on-site phone from a tech", () => {
    const lines = propertyLines(full, { canSeeContact: false })
    expect(lines).not.toContain("Gate code 4471")
    expect(lines).not.toContain("Dog loose, close the gate")
    expect(lines.join("|")).not.toMatch(/555/)
    expect(lines).toContain("Contact Dana")
  })
})

describe("propertiesOf", () => {
  it("builds the one property from the pass when the customer carries none (the fixtures)", () => {
    expect(yardFromPass(pass)).toEqual({ zones: 8, mustBeHome: false, accessNote: "Gate code 4471." })
    expect(propertiesOf(client, [pass])).toEqual([{ id: "property-c1", town: "Erie", address: "12 Briggs St", zones: 8, mustBeHome: false, accessNote: "Gate code 4471." }])
    expect(propertiesOf({ ...client, id: "c9" }, [pass])).toEqual([])
  })
  it("uses the customer's own properties when the API sent them", () => {
    const own = [{ id: "pr1", town: "Erie" as const, mustBeHome: false }]
    expect(propertiesOf({ ...client, properties: own }, [pass])).toBe(own)
  })
})

describe("the customer's Card line", () => {
  it("reads the customer's card, else the newest pass's (the fixtures)", () => {
    const own = { last4: "1111", brand: "visa" }
    expect(cardOf({ ...client, card: own }, [{ ...pass, cardLast4: "2222" }])).toBe(own)
    expect(cardOf(client, [{ ...pass, cardLast4: "2222", cardExpires: "2028-08" }])).toEqual({ last4: "2222", expires: "2028-08" })
    expect(cardOf(client, [pass])).toBeUndefined()
  })
  it("never lets a pass speak for a customer the API sent with no card", () => {
    expect(cardOf({ ...client, properties: [] }, [{ ...pass, cardLast4: "2222" }])).toBeUndefined()
  })
})
