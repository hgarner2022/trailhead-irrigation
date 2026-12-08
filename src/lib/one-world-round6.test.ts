// One world, round 6 (Dec 4 2026): a payment is dated on its visit's day and says the visit's method, on the customer's Billing, the job page and the month's Reports total; and the sample day has a Season Pass visit
// whose customer, jobs and tiles agree.
import { describe, expect, it } from "vitest"
import { SAMPLE_TODAY, WORLD_VISITS } from "@/lib/admin/fixtures/world"
import { customerIdOf, customerPage, allRows } from "@/app/(admin)/admin/_screens/design/walkthrough/data"
import { jobView } from "@/app/(admin)/admin/_screens/design/walkthrough/jobs-data"
import { monthPayments } from "@/app/(admin)/admin/_screens/design/walkthrough/walk-reports"
import { clientName, worldClient } from "@/lib/admin/fixtures/world"

const METHOD: Record<string, string> = { venmo: "Venmo", check: "Check", card: "Card", cash: "Cash" }

describe("a payment is dated on its visit's day and says its method", () => {
  const paid = WORLD_VISITS.filter((v) => v.payments?.length && v.status === "completed")
  it("has paid visits to look at", () => expect(paid.length).toBeGreaterThanOrEqual(2))
  it("dates every payment for a visit on or after the visit's day, with the visit's method, on the customer's page", () => {
    for (const v of paid) {
      const name = clientName(worldClient(v.clientId)!)
      const mine = customerPage(customerIdOf(name))!.billing.payments.filter((p) => p.jobId === v.jobId)
      expect(mine.length, `${v.id} has a payment row`).toBeGreaterThan(0)
      for (const p of mine) {
        expect(p.sortDay! >= v.scheduledOn!, `${v.id} paid ${p.sortDay} before its visit ${v.scheduledOn}`).toBe(true)
        expect(p.how, v.id).toBe(METHOD[v.payments![0]!.method])
      }
    }
  })
  it("shows the same day on the job page and in the month's Reports total", () => {
    for (const v of paid) {
      const view = jobView(v.jobId!)
      expect(view.kind).toBe("page")
      if (view.kind !== "page") continue
      for (const p of view.data.billing.payments ?? []) {
        expect(p.at.slice(0, 10) >= v.scheduledOn!, `${v.id} job page paid ${p.at}`).toBe(true)
        expect(p.methodLabel, v.id).toContain(METHOD[v.payments![0]!.method])
      }
      expect(monthPayments().some((m) => m.day === v.scheduledOn && m.customer === clientName(worldClient(v.clientId)!)), `${v.id} in the month total`).toBe(true)
    }
  })
})

describe("the sample day's Season Pass visit", () => {
  const pass = WORLD_VISITS.find((v) => v.isPass && v.scheduledOn === SAMPLE_TODAY)!
  it("is a visit of a Season Pass 2026 whose customer has a card on file, and every list says so", () => {
    expect(pass).toBeDefined()
    const name = clientName(worldClient(pass.clientId)!)
    const page = customerPage(customerIdOf(name))!
    expect(page.band.pass.value).toBe("Season Pass 2026")
    expect(page.band.card.value).toMatch(/4242/)
    expect(page.jobs.some((j) => j.name === "Season Pass 2026")).toBe(true)
    expect(page.area.kind).toBe("pass")
    const row = allRows().find((r) => r.id === pass.jobId)!
    expect(row.service).toBe("Season Pass")
    expect(row.season).toBe("2026")
    // the turn-on was April and the blowout is in season: the 2026 pass's dates are valid
    expect(pass.kind).toBe("blowout")
    expect(pass.scheduledOn! >= "2026-09-01" && pass.scheduledOn! <= "2026-11-30").toBe(true)
  })
})
