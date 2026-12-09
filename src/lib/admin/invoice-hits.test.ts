import { describe, expect, it } from "vitest"
import { invoiceHits } from "./invoice-hits"

const row = (id: string, status: "paid" | "past-due") => ({ id, number: `INV-2027-000${id}`, jobId: `j${id}`, customerName: "Dana Cho", jobName: "Fall blowout", amount: 1115, status })

describe("invoiceHits", () => {
  it("titles a hit with the number, words its state and opens the invoice's page", () => {
    expect(invoiceHits([row("1", "paid")])).toEqual([{ kind: "invoice", id: "1", title: "INV-2027-0001", detail: "Dana Cho, Fall blowout, $1,115 · Paid", href: "/admin/invoices/1" }])
    expect(invoiceHits([row("2", "past-due")])[0]!.detail).toMatch(/· Past due$/)
  })
  it("keeps the first three", () => {
    expect(invoiceHits([row("1", "paid"), row("2", "paid"), row("3", "paid"), row("4", "paid")])).toHaveLength(3)
  })
})
