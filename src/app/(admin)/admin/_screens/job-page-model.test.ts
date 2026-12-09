import { describe, expect, it } from "vitest"
import { bandOfFacts, billingOf, focusVisitOf, pageService } from "./job-page-model"
import { jobFacts } from "./job-panel-model"
import { JOBS_TODAY, jobsData } from "./jobs-fixture"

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
})
