// One world, round 4 (Dec 4 2026, `docs/review/2026-12-04-round4/README.md`): the world's seasons, and every customer's tiles, list row, jobs and invoices read from the same records.
import { describe, expect, it } from "vitest"
import { WORLD_VISITS } from "@/lib/admin/fixtures/world"
import { shortDate } from "@/lib/admin/format"
import { WEEK_ANYTIME, WEEK_BLOCKS } from "@/components/blocks/scheduler-calendar-fixtures"
import { INVOICES, allRows, customerIdOf, customerPage, customerRows } from "@/app/(admin)/admin/_screens/design/walkthrough/data"
import { DONE_ON, jobView } from "@/app/(admin)/admin/_screens/design/walkthrough/jobs-data"
import { WEEK_VISITS } from "@/app/(admin)/admin/_screens/design/walkthrough/week-visits"

const md = (iso: string) => iso.slice(5)
/** Turn-on is Apr 15 to May 31, the blowout September to November (the blowout's last day is Nov 15 in the defaults and Oct 31 in the snapshot, so November is allowed). */
const inTurnOn = (iso: string) => md(iso) >= "04-15" && md(iso) <= "05-31"
const inBlowout = (iso: string) => md(iso) >= "09-01" && md(iso) <= "11-30"
const season = (service: string, iso: string) => (/turn-on/i.test(service) ? inTurnOn(iso) : /blowout/i.test(service) ? inBlowout(iso) : true)

describe("seasons across the whole world", () => {
  it("dates every spring turn-on from Apr 15 to May 31 and every fall blowout from September to November: visits, done days and invoices", () => {
    for (const v of WORLD_VISITS) if (v.scheduledOn) expect(season(v.kind, v.scheduledOn), `${v.id} ${v.kind} ${v.scheduledOn}`).toBe(true)
    for (const w of WEEK_VISITS) expect(season(w.service, w.day), `${w.id} ${w.service} ${w.day}`).toBe(true)
    for (const r of allRows()) {
      const done = DONE_ON[r.id]
      if (done) expect(season(r.service, done), `${r.id} ${r.service} done ${done}`).toBe(true)
    }
    for (const i of INVOICES) {
      expect(season(i.jobName, i.sentOn), `${i.number} ${i.jobName} sent ${i.sentOn}`).toBe(true)
      // the invoice follows the visit: never sent before the visit it bills
      const done = DONE_ON[i.jobId]
      if (done) expect(i.sentOn >= done, `${i.number} sent ${i.sentOn} before its visit ${done}`).toBe(true)
    }
  })
  it("is Hal Reed's spring turn-on done Thu Apr 16, invoiced Apr 20 and due May 4, on his job page", () => {
    const view = jobView("hal-turn-on")
    expect(view.kind).toBe("page")
    if (view.kind !== "page") return
    expect(view.data.when[0]).toEqual(["Day", "Thu, Apr 16"])
    expect(view.data.lines[0]!.name).toBe("Spring turn-on")
    expect(view.data.billing.invoices?.[0]).toMatchObject({ number: "INV-2026-0003", sent: "Apr 20", due: "May 4" })
  })
})

describe("a job's page agrees with its invoice and its list row", () => {
  it("reads the invoice's own number, sent and due days and amount, the row's service and price, and no canned invoice", () => {
    for (const i of INVOICES) {
      const row = allRows().find((r) => r.id === i.jobId)
      if (!row) continue
      const view = jobView(row.id)
      if (view.kind !== "page") continue
      const d = view.data
      const shown = d.billing.invoices?.[0]
      if (shown) expect(shown, i.number).toMatchObject({ number: i.number, sent: shortDate(i.sentOn), due: shortDate(i.dueOn), amount: `$${i.amount}` })
      expect(JSON.stringify([d.billing, d.notes, d.messages]), `${row.id} carries the canned invoice`).not.toMatch(/INV-2026-0001|invoice 1042/)
      if (i.status === "past-due") expect(d.billing.status?.text, i.number).toBe(`Past due since ${shortDate(i.dueOn)}`)
      expect(d.lines[0]!.amount, row.id).toBe(`$${row.total}`)
      expect(d.lines[0]!.name, row.id).toMatch(row.service === "Sprinkler repair" ? /Repair/ : new RegExp(row.service.split(" ")[0]!, "i"))
    }
  })
})

describe("a customer's tiles, list row and jobs are one story", () => {
  const unpaidStates = new Set(["overdue", "bill-sent", "owed"])
  it("derives the next visit, the unpaid sum, the Season Pass and the job count from the same records", () => {
    for (const c of customerRows()) {
      const p = customerPage(c.id)
      expect(p, c.name).not.toBeNull()
      if (!p) continue
      const rows = allRows().filter((r) => customerIdOf(r.name) === c.id)
      // unpaid: the list, the tile and the job rows' sum
      const sum = rows.filter((r) => r.stage === "done" && r.billingState && unpaidStates.has(r.billingState)).reduce((n, r) => n + r.total, 0)
      expect(c.unpaid, `${c.name} list unpaid`).toBe(Number((p.unpaid ?? "$0").replace(/\D/g, "")))
      expect(c.unpaid, `${c.name} unpaid against jobs`).toBe(sum)
      // next: the list reads the tile, and the tile is None only with nothing open
      expect(c.next, `${c.name} list next`).toBe(p.band.next.value)
      const open = rows.filter((r) => ["scheduled", "today", "late", "unscheduled", "active"].includes(r.stage))
      expect(p.band.next.value === "None", `${c.name} next tile against open jobs`).toBe(open.length === 0)
      // Season Pass: the tile and the jobs list say the same
      const pass = rows.filter((r) => r.service === "Season Pass" && r.stage !== "cancelled")
      expect(p.band.pass.value !== "None", `${c.name} pass tile`).toBe(pass.length > 0)
      expect(p.jobs.some((j) => /Season Pass/.test(j.name)), `${c.name} pass in jobs`).toBe(pass.length > 0)
      // jobs: one row on the page for every job of the list
      expect(p.jobs.length, `${c.name} job count`).toBe(rows.length)
    }
  })
})

describe("component fixtures keep the rule too", () => {
  it("gives every visit of the calendar fixtures that has a day a start time", () => {
    expect(WEEK_ANYTIME).toHaveLength(0)
    for (const b of WEEK_BLOCKS) expect(b.start, b.id).not.toBeNull()
  })
})

describe("a job's messages name its own service", () => {
  it("never bills a blowout, a turn-on or lights as 'your repair'", () => {
    for (const r of allRows()) {
      if (r.service === "Sprinkler repair") continue
      const v = jobView(r.id)
      if (v.kind !== "page") continue
      expect(JSON.stringify([v.data.messages, v.data.notes]), r.id).not.toMatch(/your repair/)
    }
  })
})

describe("one yard, one pass", () => {
  it("gives Dale Whitaker six zones on his Property card, his pass and his job pages, and his finished pass reads paid", () => {
    const page = customerPage("dale")!
    expect(page.property.find(([k]) => k === "Zones")?.[1]).toBe("6")
    const v = jobView("dale-pass-2026")
    expect(v.kind).toBe("trips")
    if (v.kind !== "trips") return
    const sum = (k: string) => v.data.billing.summary.find(([key]) => key === k)?.[1]
    expect([sum("Season total"), sum("Paid so far")]).toEqual(["$240", "$240"])
    // his customer page says the same money and the same days as the pass page
    expect(page.billing.total).toBe("$240")
    expect(page.billing.payments.map((p) => [p.sortDay, p.amount])).toEqual([["2026-10-12", "$95"], ["2026-04-28", "$145"]])
    expect(v.data.billing.payments?.map((p) => [p.at.slice(0, 10), p.amount])).toEqual([["2026-10-12", "$95"], ["2026-04-28", "$145"]])
  })
  it("makes every Season Pass of the team app's day a Season Pass of the office's lists, and nothing else", () => {
    const passes = new Set(WORLD_VISITS.filter((v) => v.isPass).map((v) => v.jobId))
    for (const r of allRows()) if (r.id.startsWith("job-f") || r.id.startsWith("job-r") || r.id.startsWith("job-w")) expect(r.service === "Season Pass", r.id).toBe(passes.has(r.id))
  })
})

describe("a job's messages say its own day", () => {
  it("carries no canned 'Wed, Nov 18' or 'Thu, Nov 12' unless that is the job's day", () => {
    for (const r of allRows()) {
      const v = jobView(r.id)
      if (v.kind !== "page") continue
      const day = String(v.data.when.find(([k]) => k === "Day")?.[1] ?? "")
      if (v.data.notice && /^[A-Z][a-z]{2}, [A-Z][a-z]{2} \d+$/.test(day)) expect(v.data.notice, `${r.id} notice against ${day}`).not.toMatch(/Tue, Nov 10/)
      if (!/\d/.test(day)) continue // a canceled or unscheduled job names the day it had, or none
      const text = JSON.stringify([v.data.messages, v.data.notes])
      for (const canned of ["Wed, Nov 18", "Thu, Nov 12"]) if (!day.includes(canned.replace(",", "").replace(/^(\w+) /, "$1 ")) && !day.includes(canned)) expect(text, `${r.id} says ${canned} for ${day}`).not.toContain(canned)
    }
  })
})

describe("a paid job's page says how it was paid, when and by whom", () => {
  it("reads the row's method, the day it was done and its own customer's Venmo handle", () => {
    for (const r of allRows()) {
      if (r.stage !== "done" || r.billingState !== "paid") continue
      const v = jobView(r.id)
      if (v.kind !== "page") continue
      const text = JSON.stringify([v.data.pills, v.data.billing, v.data.notes])
      const method = /check/i.test(r.billing) ? "Check" : /card/i.test(r.billing) ? "Card|Visa" : /venmo/i.test(r.billing) ? "Venmo" : ""
      if (method && !/@andrea-d/.test(text)) expect(text, `${r.id} ${r.billing}`).toMatch(new RegExp(method, "i"))
      if (r.name !== "Andrea Dalton") expect(text, `${r.id} Andrea's handle`).not.toContain("@andrea-d")
      const done = DONE_ON[r.id]
      if (done && done !== "2026-11-12") expect(text, `${r.id} paid on Nov 12 for a job done ${done}`).not.toContain("2026-11-12T17:")
      if (!/venmo/i.test(r.billing)) expect(text, `${r.id} ${r.billing} shows a Venmo payment`).not.toMatch(/Venmo/)
    }
  })
})
