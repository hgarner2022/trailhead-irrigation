import { describe, expect, it } from "vitest"
import { BILLS_OUT, billingWords, billsChip, billsOut, filterFrom, jobHeading, jobRows, jobTitle, jobsContext, moneyCell, serviceOptions, jobService, type JobRow } from "./jobs-model"
import { BILLING_OPTIONS, gridJobOf, statusOptionsOf } from "./jobs-grid-model"
import { GRID_WORDS } from "./design/job-grid-words"
import { JOBS_TODAY, jobsData } from "./jobs-fixture"
import type { AdminData, JobLine } from "@/lib/admin/types"
import { SERVICE_LIST } from "@/lib/services"
import { serviceGroups } from "./new-job-model"

const rows = jobRows(jobsData, JOBS_TODAY)
const row = (id: string) => rows.find((r) => r.id === id)!

describe("jobRows", () => {
  it("makes one row per job, a pass or a one-off, and none for an unfinished checkout", () => {
    const { soldOn: _sold, ...first } = jobsData.jobs![0]!
    void _sold
    // a pass that is not sold yet (no sold day): the checkout's card step is not finished
    const pending = { ...jobsData, jobs: [...jobsData.jobs!, { ...first, id: "job-pending", kind: "pass" as const, status: "open" as const }] }
    expect(jobRows(pending, JOBS_TODAY)).toHaveLength(rows.length)
    expect(new Set(rows.map((r) => r.id)).size).toBe(rows.length)
    expect(rows.some((r) => r.kind === "pass")).toBe(true)
    expect(rows.some((r) => r.kind === "repair")).toBe(true)
    expect(rows.some((r) => r.kind === "install")).toBe(true)
  })

  it("names the job: a pass by its number, a one-off by its work", () => {
    const pass = rows.find((r) => r.id === "job_p-office")!
    expect(pass).toMatchObject({ kind: "pass", title: "Season Pass TH-2027-0014", name: "Dana Reed", property: "12 Elm St, Erie" })
    expect(row("job-d")).toMatchObject({ title: "Sprinkler repair", kindLabel: "Sprinkler repair" })
    expect(row("job-b")).toMatchObject({ title: "Installation" })
    expect(jobHeading({ kind: "pass", passNumber: "TH-2027-0007", lines: [] }, 2027)).toBe("Season Pass TH-2027-0007 · 2027")
    expect(jobHeading({ kind: "repair", lines: [], soldOn: "2026-11-03" }, 2026)).toBe("Sprinkler repair · sold Nov 3")
  })

  it("says when and how it was sold", () => {
    expect(row("job-a").soldText).toBe("Nov 3, office")
    expect(row("job-a").soldOn).toBe("2026-11-03")
    expect(rows.find((r) => r.kind === "pass" && r.source === "checkout")!.soldText).toMatch(/^[A-Z][a-z]{2} \d{1,2}, website$/)
  })

  it("says Not sold yet while a quote is waiting (no sold day), and Needs a quote is its stage", () => {
    const { soldOn: _sold, ...first } = jobsData.jobs!.find((j) => j.id === "job-a")!
    void _sold
    const waiting = { ...jobsData, jobs: [...jobsData.jobs!, { ...first, id: "job-quote", status: "needs-a-quote" as const }] }
    expect(jobRows(waiting, JOBS_TODAY).find((r) => r.id === "job-quote")).toMatchObject({ soldText: "Not sold yet", stage: "needs-a-quote", stageLabel: "Needs a quote" })
  })

  it("counts the visits done of the visits still live", () => {
    expect(row("job-d").visitsText).toBe("1 of 1 complete")
    expect(row("job-a").visitsText).toBe("0 of 1 complete")
    expect(rows.find((r) => r.id === "job_p-office")!.visitsText).toBe("0 of 2 complete")
    expect(row("job-h").visitsText).toBe("No visits")
  })

  it("reads the stage from the facts", () => {
    expect(row("job-a")).toMatchObject({ stage: "open", stageLabel: "Open" })
    expect(row("job-b")).toMatchObject({ stage: "needs-a-quote", stageLabel: "Needs a quote" })
    expect(row("job-d").stage).toBe("done")
    expect(row("job-h")).toMatchObject({ stage: "cancelled", stageLabel: "Canceled" })
    expect(rows.some((r) => r.stage === "quoted")).toBe(false)
  })

  it("says the next visit's day, Unscheduled, or None", () => {
    expect(row("job-a").nextText).toBe("Thu, Nov 19")
    expect(row("job-b").nextText).toBe("Unscheduled")
    expect(row("job-d").nextText).toBe("None")
  })

  it("puts the invoices that are out first, the oldest due day on top", () => {
    expect(rows.slice(0, 2).map((r) => r.id)).toEqual(["job-f", "job-g"])
    expect(rows[0]!.billDue).toBe("2026-11-03")
    expect(rows[1]!.billDue).toBe("2026-11-24")
    expect(rows.slice(2).every((r) => !r.billDue)).toBe(true)
  })

  it("finds a job by name, street or pass number", () => {
    const hit = (q: string) => rows.filter((r) => r.search.toLowerCase().includes(q.toLowerCase())).map((r) => r.id)
    expect(hit("Dana")).toContain("job-a")
    expect(hit("Spruce Way")).toEqual(["job-g"])
    expect(hit("TH-2027-0014")).toEqual(["job_p-office"])
  })

  it("reads no jobs from data without any", () => {
    const none: AdminData = { ...jobsData }
    delete none.jobs
    expect(jobRows(none, JOBS_TODAY)).toEqual([])
    expect(jobsContext([], JOBS_TODAY)).toBe("No jobs yet.")
  })
})

describe("the Money cell, in the words of money/words.ts", () => {
  it("reads Owed with the amount for a done job nobody paid", () => {
    expect(row("job-d")).toMatchObject({ money: "owed", moneyText: "$145 unpaid", owed: 145 })
  })
  it("reads Invoice sent with its due day, and Past due once that day has gone", () => {
    expect(row("job-g")).toMatchObject({ money: "bill-sent", moneyText: "$145 · Invoice sent, due Nov 24" })
    expect(row("job-f")).toMatchObject({ money: "overdue", moneyText: "$145 · Past due since Nov 3" })
  })
  it("reads Paid", () => {
    expect(row("job-e")).toMatchObject({ money: "paid", moneyText: "$145 · Paid", owed: 0 })
  })
  it("reads the part-paid job and its canceled line: struck lines add nothing", () => {
    expect(row("job-install")).toMatchObject({ total: 1310, owed: 0, stage: "open", money: "not-yet", moneyText: "$1,310 · $500 paid" })
  })
  it("says nothing of money for a canceled job with nothing held", () => {
    expect(row("job-h")).toMatchObject({ stage: "cancelled", money: "not-yet", moneyText: "" })
  })
  it("reads $0 for an unpriced job and the price for work not yet due", () => {
    expect(row("job-b").moneyText).toBe("$0")
    expect(row("job-a")).toMatchObject({ money: "not-yet", moneyText: "$145" })
  })
  it("reads Failed with the amount", () => {
    expect(moneyCell("failed", { total: 145, owed: 145, words: "$145 unpaid" })).toBe("$145 · Failed")
  })
  it("never says Charged, Owed or request", () => {
    const all = rows.flatMap((r) => [r.moneyText, r.stageLabel, r.visitsText, r.nextText, r.soldText]).join(" ").toLowerCase()
    for (const word of ["charged", "owed", "request"]) expect(all).not.toContain(word)
    const options = [...BILLING_OPTIONS, ...statusOptionsOf(rows.map(gridJobOf)), ...serviceOptions(undefined, rows)].map((o) => o.label.toLowerCase()).join(" ")
    for (const word of ["charged", "owed", "request"]) expect(options).not.toContain(word)
  })
})

describe("Active: On my way was pressed for a visit of today", () => {
  // job-a's visit put on today, with On my way pressed at `startedAt`
  const withStart = (startedAt?: string): AdminData => ({ ...jobsData, visits: jobsData.visits.map((v) => (v.jobId === "job-a" ? { ...v, scheduledOn: "2026-11-12", startAt: "2026-11-12T16:00:00Z", ...(startedAt ? { startedAt } : {}) } : v)) })
  const jobA = (data: AdminData) => jobRows(data, JOBS_TODAY).find((r) => r.id === "job-a")!
  it("reads Active in place of Today, with the Active pill, and Today again without the start", () => {
    const active = jobA(withStart("2026-11-12T16:12:00Z"))
    expect(active).toMatchObject({ work: "active", nextText: "Today" })
    expect(gridJobOf(active).stage).toBe("active")
    expect(GRID_WORDS[gridJobOf(active).stage]).toBe("Active")
    expect(jobA(withStart()).work).toBe("today")
  })
  it("is not Active for a start left from another day", () => {
    expect(jobA(withStart("2026-11-10T16:00:00Z")).work).toBe("today")
  })
})

describe("filters and the header line", () => {
  it("offers the Billing words, and the Status words in the design's order with the quote's two only when a job is in one", () => {
    expect(BILLING_OPTIONS.map((o) => o.label)).toEqual(["Unpaid", "Invoice sent", "Past due", "Paid", "Refunded", "Failed"])
    expect(statusOptionsOf([]).map((o) => o.label)).toEqual(["Today", "Active", "Unscheduled", "Scheduled", "Late", "Complete", "Canceled"])
    expect(statusOptionsOf(rows.map(gridJobOf)).map((o) => o.label)).toEqual([...statusOptionsOf([]).map((o) => o.label), GRID_WORDS["needs-a-quote"]])
  })
  it("counts the invoices out as the two bill states and offers them as the chip's filter", () => {
    expect(BILLS_OUT).toEqual(["bill-sent", "overdue"])
    expect(billsOut(rows)).toBe(2)
    expect(billsChip(2)).toBe("2 invoices out")
    expect(billsChip(1)).toBe("1 invoice out")
    expect(filterFrom("billing", "bill-sent,overdue", BILLING_OPTIONS)).toEqual([{ column: "billing", values: ["bill-sent", "overdue"] }])
    expect(filterFrom("billing", "nonsense", BILLING_OPTIONS)).toEqual([])
    expect(filterFrom("billing", undefined, BILLING_OPTIONS)).toEqual([])
  })
  it("writes the header line from the season's jobs, what is unpaid and what needs a quote", () => {
    const line = jobsContext(rows, JOBS_TODAY)
    expect(line).toMatch(/^\d+ jobs this season\./)
    // this season is this calendar year and after: the one-offs sold this November and the passes sold for next year
    expect(line).toContain(`${rows.length} jobs this season.`)
    expect(jobsContext(rows, "2027-02-01T12:00:00Z")).toContain(`${rows.filter((r) => r.season >= 2027).length} jobs this season.`)
    expect(line).toContain("1 unpaid.")
    expect(line).toContain("1 needs a quote.")
    const lone: JobRow[] = [rows.find((r) => r.id === "job-e")!]
    expect(jobsContext(lone, JOBS_TODAY)).toBe("1 job this season.")
  })
})

describe("the Job filter lists every service", () => {
  const groups = serviceGroups(SERVICE_LIST as never)
  const line = (name: string, over: Partial<JobLine> = {}): JobLine => ({ id: name, name, quantity: 1, unitPrice: 100, taxable: false, ...over })
  const other = rows.filter((r) => r.service === "other")

  it("lists Season Pass, then every active service by its catalogue name without the band, then Other only when a job needs it", () => {
    const names = serviceOptions(undefined, []).map((o) => o.label)
    expect(names[0]).toBe("Season Pass")
    expect(names).toContain("Spring turn-on & system check")
    expect(names.slice(1, 5)).toEqual(["Sprinkler repair", "Spring turn-on & system check", "Fall blowout & winterization", "Mid-season inspection"])
    expect(names.filter((n) => /zones/.test(n))).toEqual([])
    expect(new Set(names).size).toBe(names.length)
    expect(names).not.toContain("Other")
    expect(serviceOptions(undefined, [{ service: "other" }]).map((o) => o.label).at(-1)).toBe("Other")
    expect(serviceOptions(undefined, []).map((o) => o.value)).toEqual(["pass", ...groups.map((g) => g.id)])
  })

  it("leaves out a service that is not active", () => {
    const services = (SERVICE_LIST as never as { key: string; active?: boolean }[]).map((s) => (s.key === "lights" ? { ...s, active: false } : s))
    expect(serviceOptions(services as never, []).map((o) => o.label)).not.toContain("Christmas lights")
  })

  it("matches a repair job to the sprinkler repair service, by its line or by the kind it already has", () => {
    expect(jobService({ kind: "repair", lines: [line("Sprinkler repair")] }, groups)).toBe("repair")
    expect(jobService({ kind: "repair", lines: [] }, groups)).toBe("repair")
    expect(jobService({ kind: "repair", lines: [line("Larger sprinkler repair")] }, groups)).toBe("repair-large")
  })

  it("matches a turn-on of any band to the one turn-on service", () => {
    expect(jobService({ kind: "other", lines: [line("Spring turn-on")] }, groups)).toBe("turn-on")
    expect(jobService({ kind: "other", lines: [line("Spring turn-on & system check, up to 12 zones")] }, groups)).toBe("turn-on")
    expect(jobService({ kind: "other", lines: [line("Spring turn-on & system check, up to 16 zones")] }, groups)).toBe("turn-on")
  })

  it("matches a pass to Season Pass whatever its lines say", () => {
    expect(jobService({ kind: "pass", lines: [line("Spring turn-on")] }, groups)).toBe("pass")
    expect(rows.filter((r) => r.kind === "pass").every((r) => r.service === "pass")).toBe(true)
  })

  it("reads the first line that is not canceled, and calls a custom line Other", () => {
    expect(jobService({ kind: "other", lines: [line("Sprinkler repair", { cancelledAt: "2026-11-10T16:00:00Z" }), line("Core aeration")] }, groups)).toBe("aeration")
    expect(jobService({ kind: "other", lines: [line("Rotors, 12")] }, groups)).toBe("other")
    expect(jobService({ kind: "other", lines: [] }, groups)).toBe("other")
  })
  it("follows a service renamed in Settings through the row the line was sold from, and a canceled job keeps its name", () => {
    const renamed = serviceGroups(SERVICE_LIST.map((s) => ({ ...s, id: `svc_${s.key}`, ...(s.key === "aeration" ? { name: "Lawn aeration" } : {}) })))
    expect(jobService({ kind: "other", lines: [line("Core aeration", { serviceId: "svc_aeration" })] }, renamed)).toBe("aeration")
    const gone = [line("Christmas lights", { cancelledAt: "2026-12-29T16:00:00Z" })]
    expect(jobTitle({ kind: "other", lines: gone })).toBe("Christmas lights")
  })

  it("puts a row on its service and keeps the value the address uses stable", () => {
    expect(row("job-d").service).toBe("repair")
    expect(row("job-b").service).toBe("install")
    const options = serviceOptions(undefined, rows)
    expect(filterFrom("service", "repair,pass,bogus", options)).toEqual([{ column: "service", values: ["repair", "pass"] }])
    expect(other.length === 0 || options.some((o) => o.value === "other")).toBe(true)
  })
})

describe("where the work stands, who has it and the Billing word", () => {
  it("reads Late, Today, Scheduled and Unscheduled from the visits ahead, and the stage's own word otherwise", () => {
    expect(row("job-a")).toMatchObject({ stage: "open", work: "scheduled", nextText: "Thu, Nov 19" })
    expect(row("job-b")).toMatchObject({ work: "needs-a-quote" })
    expect(row("job-d").work).toBe("done")
    expect(row("job-h").work).toBe("cancelled")
    expect(rows.filter((r) => r.stage === "open").every((r) => ["today", "late", "scheduled", "unscheduled"].includes(r.work))).toBe(true)
  })

  it("says Today for a visit today, and a passed day (Late) as the next day", () => {
    const visits = jobsData.visits.map((v) => (v.jobId === "job-a" ? { ...v, scheduledOn: "2026-11-12" } : v))
    expect(jobRows({ ...jobsData, visits }, JOBS_TODAY).find((r) => r.id === "job-a")).toMatchObject({ work: "today", nextText: "Today" })
    const late = jobsData.visits.map((v) => (v.jobId === "job-a" ? { ...v, scheduledOn: "2026-11-09" } : v))
    expect(jobRows({ ...jobsData, visits: late }, JOBS_TODAY).find((r) => r.id === "job-a")).toMatchObject({ work: "late", nextText: "Mon, Nov 9" })
  })

  it("names the person on the next visit, No one yet when nobody has it", () => {
    expect(rows.every((r) => r.who.length > 0)).toBe(true)
    expect(row("job-b").who).toBe("No one yet")
  })

  it("says the money word alone: how it was paid, the invoice's due day, the unpaid amount", () => {
    expect(row("job-e").billing).toBe("Paid, check")
    expect(row("job-g").billing).toBe("Invoice sent, due Nov 24")
    expect(row("job-f").billing).toBe("Past due since Nov 3")
    expect(row("job-d").billing).toBe("$145 unpaid")
    expect(row("job-a").billing).toBe("")
    expect(row("job-h").billing).toBe("")
    expect(row("job-install").billing).toBe("$500 paid")
    expect(billingWords("failed", { total: 145, owed: 145, words: "", paid: 0 }, undefined, [])).toBe("Failed")
    expect(billingWords("refunded", { total: 145, owed: 145, words: "$145 unpaid", paid: 0 }, undefined, [])).toBe("Refunded")
    expect(billingWords("paid", { total: 145, owed: 0, words: "Paid", paid: 145 }, undefined, [{ amount: 100, method: "check", status: "succeeded" }, { amount: 45, method: "cash", status: "succeeded" }])).toBe("Paid")
  })
})

describe("Refunded: every payment came back (Hannah, Nov 19 2026: never Unpaid)", () => {
  const refund = (amount: number) => ({ id: `ref-${amount}`, jobId: "job-e", visitId: "office-paid", amount: -amount, method: "check", status: "succeeded" as const, paidOn: "2026-11-12", refundsPaymentId: "pay-joe" })
  const withRefund = (amount: number): AdminData => ({ ...jobsData, jobs: jobsData.jobs!.map((j) => (j.id === "job-e" ? { ...j, payments: [...(j.payments ?? []), refund(amount)], money: undefined } : j)) })
  it("a job whose payment was refunded in full reads Refunded, in the Billing cell and the filter; a part refund stays Paid", () => {
    const full = jobRows(withRefund(145), JOBS_TODAY).find((r) => r.id === "job-e")!
    expect(full).toMatchObject({ money: "refunded", billing: "Refunded" })
    expect(gridJobOf(full).billingState).toBe("refunded")
    const part = jobRows(withRefund(45), JOBS_TODAY).find((r) => r.id === "job-e")!
    expect(part.money).not.toBe("refunded")
    expect(gridJobOf(part).billingState).not.toBe("refunded")
  })
})

describe("gridJobOf: the prototype's row from a job", () => {
  it("carries the job, the customer and the street, the status, billing and the next day", () => {
    const g = gridJobOf(row("job-f"))
    expect(g).toMatchObject({ id: "job-f", title: "Sprinkler repair", billingState: "overdue", billing: "Past due since Nov 3", stage: row("job-f").work })
    expect(g.search).toContain(row("job-f").name)
    expect(gridJobOf(row("job-a")).billingState).toBeNull()
    expect(gridJobOf(row("job-b")).nextSort).toBe("9999")
    expect(gridJobOf(row("job-a")).nextSort).toBe(row("job-a").nextDay)
  })
})
