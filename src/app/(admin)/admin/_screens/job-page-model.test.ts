import { describe, expect, it } from "vitest"
import { bandOfFacts, billingOf, focusVisitOf, pageService } from "./job-page-model"
import { jobFacts } from "./job-panel-model"
import { JOBS_TODAY, jobsData } from "./jobs-fixture"
import { jobRows } from "./jobs-model"

const facts = (id: string) => jobFacts(jobsData, id, JOBS_TODAY)!
const billing = (id: string) => billingOf(facts(id), undefined, true)

describe("the job page's model", () => {
  it("titles a job by its service and a Season Pass by its season", () => {
    expect(pageService(facts("job-a"))).toBe("Repair")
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

  it("the band has four cells: When, Who, Where and the Total with its money word", () => {
    const band = bandOfFacts(facts("job-d"), focusVisitOf(facts("job-d").visits))
    expect(band.map((i) => i.label)).toEqual(["When", "Who", "Where", "Total"])
    expect(band[3]).toMatchObject({ value: "$145", sub: "$145 unpaid" })
    expect(bandOfFacts(facts("job_p-office"), focusVisitOf(facts("job_p-office").visits))[0]!.label).toBe("Next visit")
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
})
