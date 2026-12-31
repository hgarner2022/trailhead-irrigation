import { describe, expect, it } from "vitest"
import type { AdminData, Client } from "@/lib/admin/types"
import { collectOf, consentOf, customerPageOf, jobTableRows, repliesOf, seasonLinksOf, telOf, type ApiInvoiceRow } from "./customer-page-model"
import { propertiesAtOf, propertyFacts, withStreets } from "./customer-properties"
import { jobRows, type JobRow } from "./jobs-model"
import { JOBS_TODAY, jobsData } from "./jobs-fixture"

// The customer page's data on real data: the pure mapping from the admin's shaped data and the API's invoices and quotes to what the reviewed page draws.

const dana = jobsData.clients.find((c) => c.id === "c-dana")!
const page = (over: Partial<Parameters<typeof customerPageOf>[0]> = {}) => customerPageOf({ client: dana, data: jobsData, today: JOBS_TODAY, invoices: [], quotes: [], createdAt: "2026-04-14T15:00:00Z", tech: false, ...over })
const invoice = (over: Partial<ApiInvoiceRow> = {}): ApiInvoiceRow => ({ id: "inv1", number: "INV-2026-0042", customerId: "c-dana", customerName: "Dana Reed", street: "1 Elm St", jobId: "job_p-office", jobName: "Repair", amount: 145, balance: 145, sentOn: "2026-11-06", dueOn: "2026-11-26", paidOn: null, status: "sent", who: null, whoId: null, remindedToday: false, ...over })

describe("customerPageOf", () => {
  it("names the customer, the way to reach them and when they came", () => {
    const d = page()
    expect(d.name).toBe("Dana Reed")
    expect(d.id).toBe("c-dana")
    expect(d.subtitle).toMatch(/^Customer since Apr 2026/)
    expect(d.contact.phone.href).toBe(telOf(dana.phone))
  })

  it("reads the Season Pass as the pass block and the band, and lists every job with its stage and money words", () => {
    const d = page()
    expect(d.area.kind).toBe("pass")
    expect(d.band.pass.value).toMatch(/^Season Pass 20\d\d$/)
    expect(d.jobs.length).toBeGreaterThan(0)
    for (const j of d.jobs) expect(["Needs a quote", "Quote sent", "Open", "Complete", "Canceled"]).toContain(j.statusLabel)
  })

  it("puts an invoice that is out in the band, the open invoice and Billing, past due first", () => {
    const d = page({ invoices: [invoice({ id: "a", status: "sent" }), invoice({ id: "b", number: "INV-2026-0041", status: "past-due", dueOn: "2026-10-01" })] })
    expect(d.openInvoice).toMatchObject({ id: "b", number: "INV-2026-0041" })
    expect(d.billing.invoices.map((i) => i.statusLabel).sort()).toEqual(["Invoice sent", "Past due"])
    expect(d.billing.tone).toBe("past-due")
    expect(d.billing.line).toBe("Past due since Oct 1")
  })

  it("a customer with only open work has no unpaid amount: Not billed yet, the next visit's time in the visit panel's words", () => {
    const d = page()
    expect(d.unpaid).toBeUndefined()
    expect(d.billing.line).toBe("Not billed yet")
    expect(d.band.unpaid.value).toBe("$0")
    expect(d.band.next.sub).toMatch(/\d( to \d+(:\d\d)?)? (am|pm)|Any time/)
  })

  it("gives a technician no invoices, no payments and no unpaid total", () => {
    const d = page({ tech: true, invoices: [invoice()] })
    expect(d.billing.invoices).toEqual([])
    expect(d.billing.payments).toEqual([])
    expect(d.unpaid).toBeUndefined()
  })

  it("carries only this customer's messages and quotes in the prototype's pills", () => {
    const messages = [
      { id: "m1", clientId: "c-dana", channel: "sms" as const, kind: "date-set" as const, body: "Hello from Trailhead Lawn & Irrigation. Hi", at: "2026-11-10T16:00:00Z", status: "sent" as const },
      { id: "m2", clientId: "someone-else", channel: "sms" as const, kind: "date-set" as const, body: "Hello from Trailhead Lawn & Irrigation. No", at: "2026-11-10T16:00:00Z", status: "sent" as const },
    ]
    const d = page({ data: { ...jobsData, messages } as AdminData, quotes: [{ id: "q1", number: "Q-2026-0007", state: "sent", serviceName: "Installation", total: 1200, createdOn: "2026-11-01" }] })
    expect(d.messages.map((m) => m.id)).toEqual(["m1"])
    expect(d.quotes).toEqual([expect.objectContaining({ id: "Q-2026-0007", amount: "$1,200", statusLabel: "Sent" })])
  })

  it("carries the customer's story as Notes and history, newest first as the API sends it", () => {
    const timeline = [{ id: "n1", at: "2026-11-10T16:00:00Z", actor: "Ryan", what: "Back gate sticks", kind: "event" as const }]
    const d = page({ client: { ...dana, timeline } })
    expect(d.notes).toEqual(timeline)
  })

  it("is New for a customer with no job, and offers no pass block", () => {
    const nora: Client = { id: "c-nora", firstName: "Nora", town: "Erie", jobberUrl: "", hasPass: false, app: true }
    const d = page({ client: nora })
    expect(d.status).toBe("new")
    expect(d.area.kind).toBe("sell")
    expect(d.jobs).toEqual([])
    expect(d.band.next.value).toBe("None")
  })
})

describe("collectOf, what Collect payment takes", () => {
  const row = (over: Partial<JobRow>): JobRow => ({ id: "j1", title: "Repair", stage: "done", money: "owed", owed: 145, soldOn: "2026-11-05", ...over }) as JobRow
  it("takes the invoice that is out first, at what is left to pay", () => {
    expect(collectOf(invoice({ balance: 95 }), [row({})])).toEqual({ jobId: "job_p-office", jobName: "Repair", unpaid: 95, invoice: { id: "inv1", number: "INV-2026-0042" } })
  })
  it("else the oldest job that is complete and unpaid, never a canceled one or one with an invoice out", () => {
    const rows = [row({ id: "late", soldOn: "2026-11-09" }), row({ id: "old", title: "Spring turn-on", soldOn: "2026-11-01", owed: 115 }), row({ id: "gone", stage: "cancelled", soldOn: "2026-10-01" }), row({ id: "billed", money: "bill-sent", soldOn: "2026-10-02" })]
    expect(collectOf(undefined, rows)).toEqual({ jobId: "old", jobName: "Spring turn-on", unpaid: 115 })
  })
  it("is nothing when nothing is unpaid, and nothing for a technician", () => {
    expect(collectOf(undefined, [row({ owed: 0, money: "paid" })])).toBeUndefined()
    expect(page({ tech: true, invoices: [invoice()] }).collect).toBeUndefined()
    expect(page({ invoices: [invoice()] }).collect).toMatchObject({ invoice: { id: "inv1" } })
  })
})

describe("the customer's replies in the Messages card", () => {
  const replies = [
    { id: "in1", direction: "in" as const, body: "Gate will be unlocked.", at: "2026-11-11T18:00:00Z" },
    { id: "out1", direction: "out" as const, body: "Hello from Trailhead Lawn & Irrigation. See you Thursday.", at: "2026-11-11T17:00:00Z" },
  ]
  it("takes only the customer's own texts, as inbound rows, beside what we sent", () => {
    expect(repliesOf("c-dana", replies)).toEqual([{ id: "in1", clientId: "c-dana", channel: "sms", kind: "note", body: "Gate will be unlocked.", at: "2026-11-11T18:00:00Z", status: "delivered", direction: "in" }])
    const d = page({ replies })
    expect(d.messages.filter((m) => m.direction === "in").map((m) => m.id)).toEqual(["in1"])
    expect(d.messages.some((m) => m.id === "out1")).toBe(false)
    expect(page().messages.every((m) => m.direction !== "in")).toBe(true)
  })
})

describe("seasonLinksOf, Renewed from and Renewed as", () => {
  const now = jobsData.passes.find((p) => p.id === "p-office")!
  const last = { ...now, id: "p-2026", number: "TH-2026-0003", season: 2026, status: "lapsed" as const }
  const renewed = (): AdminData => ({ ...jobsData, passes: [...jobsData.passes, last], jobs: [...jobsData.jobs!, { id: "p-office", customerId: "c-dana", kind: "pass", status: "open", source: "renewal", visitIds: [], renewsJobId: "p-2026" }] })
  it("links a pass to the season it carried on from, and that season to it", () => {
    const { from, as } = seasonLinksOf([now, last], [{ id: "p-office", renewsJobId: "p-2026" }])
    expect(from("p-office")).toEqual({ season: 2026, number: "TH-2026-0003", jobId: "p-2026" })
    expect(as("p-2026")).toEqual({ season: now.season, number: "TH-2027-0014", jobId: "p-office" })
    expect(from("p-2026")).toBeUndefined()
    expect(as("p-office")).toBeUndefined()
  })
  it("names no season the customer does not hold", () => {
    expect(seasonLinksOf([now], [{ id: "p-office", renewsJobId: "someone-elses" }]).from("p-office")).toBeUndefined()
  })
  it("fills the Season Pass card's links and the earlier season's", () => {
    const d = page({ data: renewed() })
    if (d.area.kind !== "pass") throw new Error("a pass")
    expect(d.area.renewedFrom).toMatchObject({ number: "TH-2026-0003" })
    expect(d.area.earlier).toEqual([expect.objectContaining({ number: "TH-2026-0003", renewedAs: expect.objectContaining({ number: "TH-2027-0014" }) })])
  })
})

describe("one Season Pass per home", () => {
  const now = jobsData.passes.find((p) => p.id === "p-office")!
  const properties = [{ id: "p1", town: "Erie" as const, address: "1 Elm St", mustBeHome: false }, { id: "p2", town: "Lafayette" as const, address: "311 S Public Rd", mustBeHome: false }]
  const client = { ...dana, address: "1 Elm St", properties }
  const first = { ...now, propertyId: "p1" }
  const rental = { ...now, id: "p-rental", number: "TH-2027-0099", propertyId: "p2" }
  const withPasses = (...mine: typeof first[]) => page({ client, data: { ...jobsData, passes: [...jobsData.passes.filter((p) => p.clientId !== "c-dana"), ...mine] } })
  it("draws both current passes, the first home's first, each with its street, and neither as an earlier season", () => {
    const d = withPasses(rental, first)
    if (d.area.kind !== "pass") throw new Error("a pass")
    expect([d.area, ...d.area.others!].map((h) => [h.jobId, h.pass.at])).toEqual([["p-office", "1 Elm St, Erie"], ["p-rental", "311 S Public Rd, Lafayette"]])
    expect(d.area.earlier).toEqual([])
    expect(d.pills.map((p) => p.label)).toEqual(["Season Pass 2027"])
    expect(d.band.pass.sub).toBe(`${now.number}, TH-2027-0099, active`)
    expect(d.sellPass).toBeUndefined()
  })
  it("offers a pass for the home that has none, and says no street while only one home has had one", () => {
    const d = withPasses(first)
    if (d.area.kind !== "pass") throw new Error("a pass")
    expect(d.area.pass.at).toBeUndefined()
    expect(d.area.others).toBeUndefined()
    expect(d.sellPass).toBe(true)
  })
  it("a customer who moved: the canceled pass at the old house is under Earlier seasons with its street", () => {
    const d = withPasses({ ...first, status: "cancelled" }, rental)
    if (d.area.kind !== "pass") throw new Error("a pass")
    expect(d.area.jobId).toBe("p-rental")
    expect(d.area.others).toBeUndefined()
    expect(d.area.earlier).toEqual([expect.objectContaining({ jobId: "p-office", at: "1 Elm St, Erie" })])
  })
})

describe("a customer's properties", () => {
  const properties = [{ id: "p1", town: "Erie" as const, address: "1 Elm St", mustBeHome: false }, { id: "p2", town: "Lafayette" as const, address: "311 S Public Rd", mustBeHome: false }]
  const client = { ...dana, address: "1 Elm St", properties }
  it("counts the visits complete at each, and no others", () => {
    const visits = [{ propertyId: "p1", status: "completed" }, { propertyId: "p1", status: "scheduled" }, { propertyId: "p2", status: "completed" }, { propertyId: "p1", status: "completed" }] as AdminData["visits"]
    expect(propertiesAtOf(properties, visits).map((p) => p.complete)).toEqual([2, 1])
  })
  it("each job says its street only when there are two, and the line under the name counts them", () => {
    const rows = [{ id: "a" }, { id: "b" }] as ReturnType<typeof withStreets>
    const jobs = [{ id: "a", propertyId: "p2" }, { id: "b", propertyId: "p1" }]
    expect(withStreets(rows, jobs, client).map((r) => r.at)).toEqual(["311 S Public Rd", "1 Elm St"])
    expect(withStreets(rows, jobs, { ...client, properties: properties.slice(0, 1) })).toEqual(rows)
    expect(page({ client }).subtitle).toMatch(/ · 2 properties$/)
    expect(page({ client: { ...client, properties: properties.slice(0, 1) } }).subtitle).toMatch(/ · 1 Elm St, Erie$/)
  })
})

describe("propertyFacts", () => {
  it("lists what is set, with Must be home always, and nothing the caller may not see", () => {
    expect(propertyFacts({ zones: 8, mustBeHome: false })).toEqual([["Zones", "8"], ["Must be home", "No"]])
    expect(propertyFacts({ zones: 8, controller: "Rachio 3", gateCode: "4471", mustBeHome: true, accessNote: "Dog", contactPhone: "+19705550123" })).toEqual([
      ["Zones", "8"], ["Controller", "Rachio 3"], ["Gate code", "4471"], ["Must be home", "Yes"], ["Access note", "Dog"], ["Contact phone", "(970) 555-0123"],
    ])
    expect(propertyFacts(undefined)).toEqual([])
  })
})

describe("consentOf", () => {
  const first = { termsAcceptedAt: "2026-11-02T15:10:00Z", termsVersion: "2026-11", marketingOptIn: true, marketingChannels: ["email" as const, "sms" as const], source: "checkout" as const, recordedAt: "2026-11-02T15:10:00Z" }
  const optOut = { marketingOptIn: false, marketingChannels: [], source: "admin" as const, recordedAt: "2026-11-09T18:00:00Z" }
  it("lists every record newest first and reads the marketing channels from the newest", () => {
    const c = consentOf({ consent: optOut, consentHistory: [optOut, first], phone: "+19705550123" })
    expect(c.history.map((h) => [h.on, h.source, h.what])).toEqual([["Nov 9", "Office", "Marketing: no."], ["Nov 2", "Website", "Terms 2026-11 accepted Nov 2. Marketing: email and text."]])
    expect(c.email.on).toBe(false)
    expect(c.agreed).toMatch(/terms 2026-11/)
    expect(consentOf({ consent: first, phone: undefined }).email.on).toBe(true)
    expect(consentOf({}).history).toEqual([])
  })
})

describe("a pass job's note on the customer page", () => {
  const rows = jobRows(jobsData, JOBS_TODAY).filter((r) => r.kind === "pass" && r.stage === "open")
  it("says it is charged after each visit only when there is a card to charge", () => {
    expect(rows.length).toBeGreaterThan(0)
    expect(jobTableRows(rows, jobsData.visits, JOBS_TODAY, true).every((j) => j.note === "Charged after each visit")).toBe(true)
    expect(jobTableRows(rows, jobsData.visits, JOBS_TODAY).some((j) => j.note)).toBe(false)
  })
})
