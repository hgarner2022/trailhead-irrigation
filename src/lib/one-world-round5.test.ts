// Round 5 (Dec 4 2026): every record a Needs action row points at is in the one world, so its Open buttons land on a page that exists.
import { describe, expect, it } from "vitest"
import { homeData } from "@/app/(admin)/admin/_screens/design/walkthrough/walk-home"
import { buildWalkWorld } from "@/app/(admin)/admin/_screens/design/walkthrough/visits-data"
import { customerPage } from "@/app/(admin)/admin/_screens/design/walkthrough/data"
import { jobView, rowOf } from "@/app/(admin)/admin/_screens/design/walkthrough/jobs-data"

describe("Home's Needs action rows point at records that exist", () => {
  const world = buildWalkWorld()
  const rows = homeData({ visits: world.visits, meta: world.meta }).attention
  it("has rows", () => expect(rows.length).toBeGreaterThan(0))
  it("opens a job page for every visit, job or pass a row names", () => {
    for (const a of rows) {
      if (a.visitId) expect(rowOf(a.visitId), a.message).toBeTruthy()
      const job = a.jobId ?? a.passId
      if (job) expect(jobView(job).kind, a.message).not.toBe("none")
    }
  })
  it("opens a customer page for every customer a row names", () => {
    for (const a of rows) if (a.customerId) expect(customerPage(a.customerId), a.message).toBeTruthy()
  })
  it("drops a late visit once it is complete", () => {
    const late = rows.find((a) => a.kind === "not-closed")!
    const done = world.visits.map((v) => (v.id === late.visitId ? { ...v, done: true } : v))
    expect(homeData({ visits: done, meta: world.meta }).attention.some((a) => a.kind === "not-closed" && a.visitId === late.visitId)).toBe(false)
  })
})
