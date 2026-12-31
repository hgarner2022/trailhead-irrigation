import { describe, expect, it } from "vitest"
import { bandOfFacts, billingOf, focusVisitOf, lateNoticeOf, lineSubline, pageService, pastVisitsOf, propertyOfJob, propertyRowsOf, showVisitsCard, openTripOf } from "./job-page-model"
import { ANA_PROPERTY, ANA_YARD, jobPageData, withReturnVisit } from "./job-page-fixture"
import { jobFacts } from "./job-panel-model"
import { JOBS_TODAY, jobsData } from "./jobs-fixture"
import { jobRows } from "./jobs-model"

const facts = (id: string) => jobFacts(jobsData, id, JOBS_TODAY)!
const billing = (id: string) => billingOf(facts(id), undefined, true)

describe("the job page's model", () => {
  it("titles a job by its service and a Season Pass by its season", () => {
    expect(pageService(facts("job-a"))).toBe("Sprinkler repair")
    expect(pageService(facts("job_p-office"))).toMatch(/^Season Pass \d{4}$/)
  })

  it("the visit that leads is the next one ahead, else the last live one", () => {
    expect(focusVisitOf(facts("job-a").visits)?.status).toBe("scheduled")
    expect(focusVisitOf(facts("job-e").visits)?.status).toBe("completed")
    expect(focusVisitOf([])).toBeUndefined()
  })

  it("Billing reads Paid in full with the payment and its check number for a paid job", () => {
    const b = billing("job-e")
    expect(b.paidLine).toEqual({ tone: "paid", title: "Paid in full" })
    expect(b.payments).toHaveLength(1)
    expect(b.payments![0]).toMatchObject({ method: "check", methodLabel: "Check #1038", amount: "$145", canRefund: true })
  })

  it("Billing says $145 unpaid with no invoice yet for a complete job nobody has billed, and offers no refund without the right", () => {
    expect(billing("job-d").paidLine).toEqual({ tone: "unpaid", title: "$145 unpaid", text: "No invoice yet." })
    expect(billingOf(facts("job-e"), undefined, false).payments![0]!.canRefund).toBeUndefined()
  })

  it("Billing reads Past due since the due day, with the invoice as one row linked to its own page", () => {
    const b = billing("job-f")
    expect(b.paidLine?.tone).toBe("pastdue")
    expect(b.paidLine?.title).toMatch(/^Past due since /)
    expect(b.invoices![0]).toMatchObject({ number: "INV-2026-0002", status: "overdue", href: "/admin/invoices/inv-kim" })
  })

  it("Billing says nothing is due while the visit is ahead, and that nothing was billed for a canceled job", () => {
    expect(billing("job-a").paidLine).toBeUndefined()
    expect(billing("job-a").emptyLine).toBe("Nothing to bill until the visit is complete.")
    expect(billing("job-h").emptyLine).toBe("Nothing was billed.")
  })

  it("a canceled job whose deposit went back reads Refunded with its two rows, never that nothing was billed", () => {
    const canceled = facts("job-h")
    const paid = { ...facts("job-e").payments[0]!, id: "pay-dep", jobId: "job-h", amount: 297 }
    const b = billingOf({ ...canceled, held: 0, payments: [{ ...paid, id: "pay-back", amount: -297, refundsPaymentId: "pay-dep" }, paid] }, undefined, true)
    expect(b.emptyLine).toBeUndefined()
    expect(b.paidLine).toEqual({ tone: "refunded", title: "Refunded" })
    expect(b.payments).toHaveLength(2)
  })

  it("the band has four cells: When, Who, Where and the Total with its money word", () => {
    const band = bandOfFacts(facts("job-d"), focusVisitOf(facts("job-d").visits))
    expect(band.map((i) => i.label)).toEqual(["When", "Who", "Where", "Total"])
    expect(band[3]).toMatchObject({ value: "$145", sub: "$145 unpaid" })
    expect(bandOfFacts(facts("job_p-office"), focusVisitOf(facts("job_p-office").visits))[0]!.label).toBe("Next visit")
  })

  it("a Season Pass with every visit complete reads Last visit, never Next visit", () => {
    const f = facts("job_p-office")
    const visits = f.visits.map((v) => ({ ...v, status: "completed" as const }))
    expect(bandOfFacts({ ...f, visits }, focusVisitOf(visits))[0]!.label).toBe("Last visit")
  })

  it("a job with nothing complete shows no Unpaid figure in Billing, only that nothing is to bill yet", () => {
    const b = billing("job_p-office")
    expect(b.summary.map(([k]) => k)).not.toContain("Unpaid")
    expect(b.emptyLine).toBe("Nothing to bill until the visit is complete.")
  })

  it("a job with one complete visit ($145) and one still scheduled ($95) says $145 unpaid in the band and Billing, with the total still $240", () => {
    const done = jobsData.visits.find((v) => v.jobId === "job-d")!
    const later = { ...done, id: "later", status: "scheduled" as const, completedOn: undefined, price: 95, scheduledOn: "2026-12-20", startAt: "2026-12-20T16:00:00Z" }
    const data = { ...jobsData, visits: [...jobsData.visits, later], jobs: jobsData.jobs!.map((j) => (j.id === "job-d" ? { ...j, total: 240, money: { ...j.money!, total: 240, owed: 240, words: "$240 unpaid" }, visitIds: [...j.visitIds, "later"] } : j)) }
    const row = jobRows(data, JOBS_TODAY).find((r) => r.id === "job-d")!
    expect(row.owed).toBe(145)
    expect(row.total).toBe(240)
    expect(row.moneyText).toBe("$145 unpaid")
    const f = jobFacts(data, "job-d", JOBS_TODAY)!
    const b = billingOf(f, undefined, true)
    expect(b.paidLine).toMatchObject({ tone: "unpaid", title: "$145 unpaid" })
    expect(b.summary).toContainEqual(["Total", "$240"])
    expect(b.summary).toContainEqual(["Unpaid", "$145"])
    expect(bandOfFacts(f, focusVisitOf(f.visits)).find((i) => i.label === "Total")).toMatchObject({ value: "$240", sub: "$145 unpaid" })
  })

  it("draws the Visits card for a job with more than one visit and for a Season Pass with a visit, never for a one-visit job", () => {
    expect(showVisitsCard(facts("job-a"))).toBe(false)
    expect(showVisitsCard(jobFacts(withReturnVisit(jobsData, "job-a"), "job-a", JOBS_TODAY)!)).toBe(true)
    expect(showVisitsCard(facts("job_p-office"))).toBe(true)
    expect(showVisitsCard({ ...facts("job_p-office"), visits: [] })).toBe(false)
    expect(showVisitsCard({ pass: undefined, visits: [] })).toBe(false)
  })

  it("opens the visit the address names when it is this job's, else the visit that leads", () => {
    const visits = jobFacts(withReturnVisit(jobsData, "job-a"), "job-a", JOBS_TODAY)!.visits
    const lead = focusVisitOf(visits)!.id
    const other = visits.find((v) => v.id !== lead)!.id
    expect(openTripOf(visits)).toBe(lead)
    expect(openTripOf(visits, other)).toBe(other)
    expect(openTripOf(visits, "someone-else")).toBe(lead)
    expect(openTripOf([])).toBeNull()
  })

  it("finds the property id and yard on the lead visit, and falls back to the customer's only property", () => {
    const f = jobFacts(jobPageData, "job-d", JOBS_TODAY)!
    expect(propertyOfJob(f, focusVisitOf(f.visits))).toEqual({ id: ANA_PROPERTY, yard: ANA_YARD })
    expect(propertyOfJob({ visits: [], yard: undefined, client: undefined })).toEqual({})
    const only = { visits: [], yard: ANA_YARD, client: { properties: [{ id: "prop-only", town: "Erie", mustBeHome: false }] } } as unknown as Parameters<typeof propertyOfJob>[0]
    expect(propertyOfJob(only).id).toBe("prop-only")
  })

  it("the Property rows read zones, gate code, must be home and the access note, and leave out the contact details for someone who may not see them", () => {
    const labels = (rows: ReturnType<typeof propertyRowsOf>) => rows.map(([k]) => k)
    expect(labels(propertyRowsOf(ANA_YARD, true))).toEqual(["Zones", "Controller", "Gate code", "Must be home", "Access note", "Contact", "Contact phone"])
    expect(propertyRowsOf(ANA_YARD, true).find(([k]) => k === "Must be home")![1]).toBe("Yes")
    expect(labels(propertyRowsOf(ANA_YARD, false))).toEqual(["Zones", "Controller", "Must be home", "Contact"])
    expect(propertyRowsOf(undefined, true)).toEqual([])
  })

  it("Past visits are the property's other complete visits, newest first, with the service, the day, who and the note", () => {
    const past = pastVisitsOf(jobPageData, "job-d", ANA_PROPERTY, JOBS_TODAY)
    expect(past.total).toBe(1)
    expect(past.visits[0]).toMatchObject({ jobId: "job-ana-past", service: "Sprinkler repair", date: "Oct 14, 2026", who: "Ryan", note: expect.stringContaining("cracked head") })
    // the job's own visits are not past visits of itself, and an unknown property has none
    expect(pastVisitsOf(jobPageData, "job-ana-past", ANA_PROPERTY, JOBS_TODAY).visits.map((v) => v.jobId)).toEqual(["job-d"])
    expect(pastVisitsOf(jobPageData, "job-d", undefined, JOBS_TODAY)).toEqual({ visits: [], total: 0 })
  })

  it("a line's words under its name: what is included, led by the count and price when more than one, $0 when unpriced, canceled when it is", () => {
    const base = { quantity: 1, unitPrice: 145, description: "Compressor hookup and a blowout of every zone." }
    expect(lineSubline(base)).toBe("Compressor hookup and a blowout of every zone.")
    expect(lineSubline({ ...base, quantity: 12, unitPrice: 38 })).toBe("12 × $38 · Compressor hookup and a blowout of every zone.")
    expect(lineSubline({ quantity: 1, unitPrice: 0 })).toBe("$0")
    expect(lineSubline({ ...base, cancelledAt: "2026-11-10T16:00:00Z" })).toBe("canceled · Compressor hookup and a blowout of every zone.")
    expect(lineSubline({ quantity: 1, unitPrice: 145 })).toBe("")
  })
})

describe("lateNoticeOf, the prototype's Late banner", () => {
  const base = jobsData.visits.find((v) => v.jobId === "job-a")!
  it("says the day of a visit that passed and was never marked complete", () => {
    expect(lateNoticeOf({ ...base, status: "scheduled", scheduledOn: "2026-11-10" }, "2026-11-12")).toBe("This visit was Tue, Nov 10 and was never marked complete.")
  })
  it("says nothing for a visit today or ahead, a complete, canceled or skipped one, or no visit", () => {
    expect(lateNoticeOf({ ...base, status: "scheduled", scheduledOn: "2026-11-12" }, "2026-11-12")).toBeUndefined()
    expect(lateNoticeOf({ ...base, status: "completed", scheduledOn: "2026-11-10", completedOn: "2026-11-10" }, "2026-11-12")).toBeUndefined()
    expect(lateNoticeOf({ ...base, status: "cancelled", scheduledOn: "2026-11-10" }, "2026-11-12")).toBeUndefined()
    expect(lateNoticeOf({ ...base, status: "scheduled", scheduledOn: "2026-11-10", skipped: true }, "2026-11-12")).toBeUndefined()
    expect(lateNoticeOf({ ...base, status: "unscheduled", scheduledOn: undefined, startAt: undefined }, "2026-11-12")).toBeUndefined()
    expect(lateNoticeOf(undefined, "2026-11-12")).toBeUndefined()
  })
})
