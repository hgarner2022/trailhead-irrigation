import { describe, expect, it } from "vitest"
import type { AdminData, Visit } from "@/lib/admin/types"
import { visitFacts } from "./visit-panel-model"
import { visitFooter } from "./visit-collect-model"

// A check recorded from the job's page is a payment on the job as a whole; the visit carries a slice of it, `<payment>@<visit>`, for its words and sums.
// Refund must name the payment itself, with what is left of it (docs/audit/2026-12-29-office-bug-hunt.md, finding 1).
const TODAY = "2026-11-12T19:56:30Z"
const visit = (id: string, payments: unknown[]): Visit => ({ id, clientId: "c", clientName: "Dana Reed", town: "Erie", kind: "repair", status: "completed", isPass: false, jobberUrl: "", jobId: "j1", completedOn: "2026-11-10", scheduledOn: "2026-11-10", price: 145, payments }) as unknown as Visit
const pay = (id: string, amount: number, over: Record<string, unknown> = {}) => ({ id, jobId: "j1", visitId: null, amount, method: "check", status: "succeeded", createdAt: "2026-11-10T18:00:00Z", ...over })
const world = (visits: Visit[], payments: unknown[]) =>
  ({
    clients: [], passes: [], messages: [], visits,
    jobs: [{ id: "j1", customerId: "c", kind: "repair", status: "open", source: "office", visitIds: visits.map((v) => v.id), lines: visits.map((v) => ({ id: `l-${v.id}`, name: "Repair", quantity: 1, unitPrice: 145, taxable: false, visitId: v.id })), payments }],
  }) as unknown as AdminData
const refundOf = (data: AdminData) => visitFooter(visitFacts(data, "a", TODAY)!, "all").refund

describe("the visit's Refund", () => {
  it("names the job's own payment, never the visit's slice of it, and the whole of what is left", () => {
    const whole = pay("p1", 290)
    const data = world([visit("a", [pay("p1@a", 145, { visitId: "a" })]), visit("b", [pay("p1@b", 145, { visitId: "b" })])], [whole])
    expect(refundOf(data)).toEqual({ paymentId: "p1", left: 290, method: "check" })
  })
  it("is gone once that payment came back", () => {
    const back = pay("r1", -145, { refundsPaymentId: "p1" })
    const data = world([visit("a", [pay("p1@a", 145, { visitId: "a" }), pay("r1@a", -145, { visitId: "a", refundsPaymentId: "p1@a" })])], [pay("p1", 145), back])
    expect(refundOf(data)).toBeUndefined()
  })
  it("a payment on the visit itself is refunded as before", () => {
    const own = pay("p2", 145, { visitId: "a" })
    expect(refundOf(world([visit("a", [own])], [own]))).toEqual({ paymentId: "p2", left: 145, method: "check" })
  })
})

describe("Undo complete", () => {
  const canUndo = (payments: unknown[], ofJob = payments) => visitFooter(visitFacts(world([visit("a", payments), visit("b", [])], ofJob), "a", TODAY)!, "all").canUndo
  it("is offered on a visit with no money of its own, whatever was paid for another visit", () => {
    expect(canUndo([], [pay("p", 95, { visitId: "b" })])).toBe(true)
  })
  it("is not offered once the visit's own money is in, or a charge on the job is going through", () => {
    expect(canUndo([pay("p", 145, { visitId: "a" })])).toBe(false)
    expect(canUndo([pay("p@a", 145, { visitId: "a" })], [pay("p", 145)])).toBe(false)
    expect(canUndo([], [pay("p", 145, { status: "pending" })])).toBe(false)
    expect(canUndo([pay("p", 145, { visitId: "a", status: "failed" })])).toBe(true)
  })
})
