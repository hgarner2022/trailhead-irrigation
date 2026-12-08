import { describe, expect, it } from "vitest"
import { receiptOf, billOf } from "@/app/_flows/walkthrough/walk-data"
import { receiptOf as receiptWay } from "@/app/_flows/walkthrough/receipt-data"
import * as fx from "./account-fixtures"
import type { PortalJobType } from "@/api/v1/portal/schemas"

// Every amount a customer fixture shows is the catalogue's for her 8 zones (src/lib/services.ts, src/lib/season-pass.ts: turn-on $145, repair $145, fall blowout $95 up to 6 zones then $10 a zone, so $115), and the customer is one
// person (Hannah, Dec 3 2026: sample data that disagrees "makes me question everything").
const KIND: Record<string, "turn-on" | "repair" | "blowout" | "inspection"> = { "Spring turn-on": "turn-on", Repair: "repair", "Fall blowout": "blowout", "Mid-season inspection": "inspection" }
const jobs = Object.values(fx).filter((v): v is PortalJobType => typeof v === "object" && v !== null && "lines" in v && "visits" in v)
// Dana (12 Cottonwood Way) has her own yard, which is also 8 zones; an "Extra head" is a line the office adds, not a catalogue service
const catalogued = (name: string) => name in KIND

describe("the customer fixtures", () => {
  it("has the jobs to check", () => {
    expect(jobs.length).toBeGreaterThan(10)
    expect(fx.priceOf("turn-on")).toBe(145)
    expect(fx.priceOf("repair")).toBe(145)
    expect(fx.priceOf("blowout")).toBe(115)
  })

  it("prices every line, visit, total, payment and invoice from the catalogue", () => {
    for (const job of jobs) {
      for (const l of job.lines) if (catalogued(l.name)) expect(l.unitPrice, `${job.id} line ${l.name}`).toBe(fx.priceOf(KIND[l.name]!))
      for (const v of job.visits) if (v.price) expect(v.price, `${job.id} visit ${v.id}`).toBe(fx.priceOf(v.kind as "turn-on"))
      for (const i of job.invoices) expect(i.total, `${job.id} invoice ${i.id}`).toBe(fx.priceOf("repair"))
      const live = job.lines.filter((l) => !l.cancelledAt).reduce((n, l) => n + l.unitPrice * l.quantity, 0)
      expect(job.total, `${job.id} total`).toBe(live)
      if (!job.canceled) expect(job.money.paid + job.money.owed, `${job.id} paid + owed`).toBe(job.total)
    }
    for (const p of jobs.flatMap((j) => j.payments).filter((p) => p.id !== "pay_2")) expect([145, 115]).toContain(p.amount)
  })

  it("holds the walk's receipt and pay page to the same amounts and the invoice to its own due day", () => {
    expect(receiptOf.amount).toBe(fx.priceOf("repair"))
    expect(receiptOf.lines[0]!.unitPrice).toBe(fx.priceOf("repair"))
    expect(receiptWay("card").amount).toBe(fx.priceOf("repair"))
    expect(billOf(undefined, "none").total).toBe(fx.priceOf("repair"))
    expect(billOf(undefined, "none").dueOn).toBe(fx.invoicedJob.invoices[0]!.dueOn)
    // sent on April 8 with 14 days to pay, so due April 22, which is after the walk's April 14 and before nothing else
    expect(fx.invoicedJob.invoices[0]).toMatchObject({ sentOn: "2027-04-08", dueOn: "2027-04-22" })
    expect(fx.TODAY < fx.invoicedJob.invoices[0]!.dueOn).toBe(true)
    expect(fx.pastDueJob.invoices[0]!.dueOn < fx.TODAY).toBe(true)
  })

  it("is one person: Andrea Dalton, one phone, one email, 480 Briggs St, Erie, 8 zones, Visa ending 4242", () => {
    expect(fx.andrea).toMatchObject({ firstName: "Andrea", lastName: "Dalton", email: "andrea.dalton@example.com", phone: "+19705550123", card: { brand: "visa", last4: "4242" } })
    expect(fx.andrea.properties[0]).toMatchObject({ address: "480 Briggs St", town: "Erie", zones: 8 })
    expect(receiptOf.customerName).toBe("Andrea Dalton")
    expect(receiptWay("card").customerName).toBe("Andrea Dalton")
    for (const j of [fx.walkTurnOnJob, fx.invoicedJob, fx.repairJob, fx.passJob]) expect(j.address).toBe("480 Briggs St")
  })
})
