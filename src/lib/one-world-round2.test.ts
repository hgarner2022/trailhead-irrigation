// One world, round 2 (Dec 3 2026, `docs/review/2026-12-03-round2/README.md`): the leftovers of round 1. Every invoice agrees with itself and with today, the Season Pass numbers are believable across the office and the customer
// walk, Home's Needs action rows open records that exist, Reports' revenue is the world's, and the standalone Schedule stories are drawn on the one world.
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { SAMPLE_TODAY } from "@/lib/admin/fixtures/world"
import snapshot from "@/lib/admin/fixtures/snapshot.json"
import { shortDate } from "@/lib/admin/format"
import { onRoute } from "@/lib/admin/people"
import type { AdminData } from "@/lib/admin/types"
import { attentionRecord } from "@/components/blocks/NeedsAttention"
import { passJob } from "@/app/(account)/account/_screens/account-fixtures"
import { standaloneWorld } from "@/app/(admin)/admin/_screens/design/schedule-standalone-world"
import { INVOICES, allRows, customerIdOf, customerPage, invoicePage, rowOf } from "@/app/(admin)/admin/_screens/design/walkthrough/data"
import { descriptionOf } from "@/app/(admin)/admin/_screens/design/walkthrough/invoice-words"
import { monthFigures, reportsData } from "@/app/(admin)/admin/_screens/design/walkthrough/walk-reports"
import { buildWalkWorld } from "@/app/(admin)/admin/_screens/design/walkthrough/visits-data"
import { worldAttention } from "@/app/(admin)/admin/_screens/field/world-attention"

describe("every invoice agrees with itself and with today", () => {
  const shorts = (iso: string) => shortDate(iso)
  it("carries its own service's description, never another service's", () => {
    for (const i of INVOICES) {
      const page = invoicePage(i.id)!
      const own = descriptionOf(i.jobName)
      if (own) expect(page.lines[0]!.description, `${i.number} ${i.jobName}`).toBe(own)
    }
    expect(invoicePage("inv-hal")!.lines[0]!.description).not.toMatch(/Compressed air/)
  })
  it("says the due day it has in every reminder, message and history line, and its number, sent and due days agree", () => {
    for (const i of INVOICES) {
      const page = invoicePage(i.id)!
      expect(page.sent, i.number).toBe(shorts(i.sentOn))
      expect(page.due, i.number).toBe(shorts(i.dueOn))
      expect(i.sentOn < i.dueOn, i.number).toBe(true)
      expect(i.sentOn <= SAMPLE_TODAY, i.number).toBe(true)
      // INV-2026-: the number's year is the year it was sent
      expect(i.number.slice(4, 8), i.number).toBe(i.sentOn.slice(0, 4))
      for (const text of [...page.messages.map((m) => m.body), ...page.notes.map((n) => n.what)]) {
        for (const m of text.matchAll(/\b(?:was due|is due|due) ([A-Z][a-z]{2} \d{1,2})\b/g)) expect(m[1], `${i.number}: ${text}`).toBe(shorts(i.dueOn))
      }
      // a reminder is sent only after the invoice went out and on or before today
      for (const r of page.reminders) {
        expect(r.sortAt > i.sentOn && r.sortAt <= SAMPLE_TODAY, `${i.number} reminder ${r.sortAt}`).toBe(true)
      }
      // a spring turn-on is never sent before the season opens on April 15
      if (i.jobName === "Spring turn-on") expect(i.sentOn.slice(5) >= "04-15", i.number).toBe(true)
    }
  })
  it("is Hal Reed's spring turn-on, sent Apr 20 and due May 4, and the customer page says the same", () => {
    const hal = INVOICES.find((i) => i.id === "inv-hal")!
    expect([hal.number, hal.sentOn, hal.dueOn]).toEqual(["INV-2026-0003", "2026-04-20", "2026-05-04"])
    const page = customerPage(customerIdOf("Hal Reed"))!
    expect(page.billing.invoices[0]).toMatchObject({ number: "INV-2026-0003", sent: "Apr 20, 2026", due: "May 4, 2026" })
  })
})

const andreaPassNumber = passJob.passNumber as string

describe("Season Pass numbers", () => {
  it("are later for the pass Andrea buys in April 2027 than every 2027 pass the office has sold by November 2026", () => {
    const sold = [...(snapshot as unknown as AdminData).passes.map((p) => p.number), ...allRows().flatMap((r) => (r.service === "Season Pass" ? [r.title.replace("Season Pass ", "")] : []))]
    const highest = Math.max(...sold.filter((n) => n.startsWith("TH-2027-")).map((n) => Number(n.slice(-4))))
    expect(Number(andreaPassNumber.slice(-4))).toBeGreaterThan(highest)
    expect(andreaPassNumber).toMatch(/^TH-2027-\d{4}$/)
      })
})

describe("Home's Needs action rows open records that exist", () => {
  it("point at a customer, a job or a visit of the lists", () => {
    const w = worldAttention(SAMPLE_TODAY)
    const visits = new Set(buildWalkWorld().visits.map((v) => v.id))
    for (const row of [...w.late, ...w.unsent, ...w.snapshot]) {
      const to = attentionRecord(row)
      expect(to, row.message).toBeDefined()
      if (to!.kind === "customer") expect(customerPage(to!.id), row.message).not.toBeNull()
      if (to!.kind === "job") expect(rowOf(to!.id), row.message).toBeDefined()
      if (to!.kind === "visit") expect(visits.has(to!.id) || visits.has(`job-${to!.id}`), row.message).toBe(true)
      // no row names a pass the Jobs list does not have
      for (const pass of row.message.match(/TH-\d{4}-\d{4}/g) ?? []) expect(allRows().some((r) => r.title.includes(pass)), row.message).toBe(true)
    }
  })
  it("reads this month's revenue from the payments of the world, not the old snapshot's November", () => {
    const month = reportsData().monthTotals.find((m) => m.year === 2026 && m.month === 11)!
    expect(month).toMatchObject(monthFigures())
    expect(month.revenue).not.toBe(3245)
  })
})

describe("the standalone Schedule stories are drawn on the one world", () => {
  it("is Thursday, November 12, Ryan and Aaron, with no dated visit at Any time", () => {
    const world = standaloneWorld()
    expect(world.today).toBe(SAMPLE_TODAY)
    expect(world.people.filter(onRoute).map((p) => p.name)).toEqual(["Ryan Garner", "Aaron Lee"])
    expect(world.visits.map((v) => v.id).sort()).toEqual(buildWalkWorld().visits.map((v) => v.id).sort())
    for (const v of world.visits) expect(v.start, v.id).not.toBeNull()
  })
})

describe("the receipt toast names the customer whose page it was", () => {
  it("is not a fixed first name", () => {
    expect(readFileSync(join(process.cwd(), "src/app/(admin)/admin/_screens/design/walkthrough/receipts.tsx"), "utf8")).not.toMatch(/Andrea gets a receipt/)
  })
})
