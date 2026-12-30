import { describe, expect, it } from "vitest"
import { jobUnpaid, unpaidOf, type UnpaidJob, type UnpaidVisit } from "./unpaid"

// The one unpaid rule: only complete, unpaid work is unpaid.
const job = (owed: number, over: Partial<UnpaidJob> = {}): UnpaidJob => ({ id: "j", status: "open", money: { owed }, ...over })
const visit = (status: string, price: number, payments: UnpaidVisit["payments"] = []): UnpaidVisit => ({ jobId: "j", status, price, payments })

describe("jobUnpaid", () => {
  it("a job with one complete visit ($145) and one still scheduled ($95) owes $145, not $240", () => {
    expect(jobUnpaid(job(240), [visit("completed", 145), visit("scheduled", 95)])).toBe(145)
  })
  it("a Season Pass with nothing complete owes nothing", () => {
    expect(jobUnpaid(job(260), [visit("scheduled", 145), visit("unscheduled", 115)])).toBe(0)
  })
  it("every visit complete owes what is left after payments", () => {
    expect(jobUnpaid(job(95), [visit("completed", 145)])).toBe(95)
  })
  it("an invoice out owes what is to pay, past due or not; a canceled job owes nothing", () => {
    expect(jobUnpaid(job(145, { invoice: { status: "overdue" } }), [visit("completed", 145)])).toBe(145)
    expect(jobUnpaid(job(145, { status: "cancelled" }), [visit("completed", 145)])).toBe(0)
  })
  it("an invoice out does not make work still ahead unpaid", () => {
    const invoice = { status: "sent" }
    expect(jobUnpaid(job(240, { invoice }), [visit("completed", 145), visit("unscheduled", 95)])).toBe(145)
    const paid = { id: "p", amount: 45, method: "cash" as const, status: "succeeded" as const }
    expect(jobUnpaid(job(195, { invoice }), [visit("completed", 145, [paid]), visit("scheduled", 95)])).toBe(100)
  })
  it("a visit refunded in full owes nothing, and hides no other complete visit that is unpaid", () => {
    const row = (id: string, amount: number) => ({ id, visitId: "v", amount, method: "check" as const, status: "succeeded" as const })
    const refunded = visit("completed", 145, [row("p", 145), row("r", -145)])
    expect(jobUnpaid(job(145), [refunded])).toBe(0)
    expect(jobUnpaid(job(260), [refunded, visit("completed", 115)])).toBe(115)
    expect(jobUnpaid(job(260), [refunded, visit("scheduled", 115)])).toBe(0)
    expect(jobUnpaid(job(45), [visit("completed", 145, [row("p", 145), row("r", -45)])])).toBe(45)
  })
  it("never more than the job owes", () => {
    expect(jobUnpaid(job(50), [visit("completed", 145), visit("scheduled", 95)])).toBe(50)
  })
})

describe("unpaidOf", () => {
  it("is the sum over jobs", () => {
    const visits = [{ ...visit("completed", 145), jobId: "a" }, { ...visit("scheduled", 95), jobId: "b" }]
    expect(unpaidOf([job(145, { id: "a" }), job(95, { id: "b" })], visits)).toBe(145)
  })
})
