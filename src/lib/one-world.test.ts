// One world (Dec 3 2026, `docs/plans/2026-12-03-holistic-audit.md` section 1): the office admin walkthrough (A) and the team phone app (C) are one sample world. This test fails when they stop agreeing: the day, the staff,
// today's visits, the customers, the exact start times, the lengths from the catalogue, the weekdays of every written date, and the Reports figures against the lists.
// (B, the customer walkthrough, has its own fixed story in April 2027 and is not part of it.)
import { readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { AARON_ID, ANDREA, HANNAH_ID, RYAN_ID, SAMPLE_TODAY, STAFF, WORLD_CLIENTS, WORLD_VISITS, worldClient } from "@/lib/admin/fixtures/world"
import { dayOf } from "@/lib/admin/calendar"
import { TIME_ZONE } from "@/lib/admin/format"
import { onRoute } from "@/lib/admin/people"
import { serviceFor, type ServiceKind } from "@/lib/services"
import { RYAN_STOPS, STOPS, TEAM_STOPS, TODAY as FIELD_TODAY, NOW as FIELD_NOW } from "@/app/(admin)/admin/_screens/field/field-fixture"
import { WALK_PEOPLE, WALK_SCHEDULE_TODAY, buildWalkWorld } from "@/app/(admin)/admin/_screens/design/walkthrough/visits-data"
import { WEEK_TODAY, WEEK_VISITS } from "@/app/(admin)/admin/_screens/design/walkthrough/week-visits"
import { INVOICES, allRows, contactOf, customerIdOf, customerPage, customerRows } from "@/app/(admin)/admin/_screens/design/walkthrough/data"
import { reportsData, reportsFigures } from "@/app/(admin)/admin/_screens/design/walkthrough/walk-reports"
import { worldCustomer } from "@/app/(admin)/admin/_screens/design/walkthrough/world-customers"
import { NOW as JOB_NOW } from "@/app/(admin)/admin/_screens/design/job-fixtures"
import { TODAY as INVOICE_TODAY } from "@/app/(admin)/admin/_screens/design/invoice-fixtures"
import { QUOTES_NOW } from "@/app/(admin)/admin/_screens/design/quotes/quote-model"
import { REQUESTS_NOW } from "@/app/(admin)/admin/_screens/design/requests/request-model"
import { HOME_NOW } from "@/app/(admin)/admin/_screens/design/walkthrough/walk-home"
import { PASS_TURN_ON } from "@/app/(admin)/admin/_screens/design/walkthrough/jobs-data"
import { jobTiles, tileModels } from "@/app/(admin)/admin/_screens/home-model"
import { WALK_TODAY } from "@/app/(admin)/admin/_screens/design/walkthrough/walk-new-job"

const kindOf = (service: string): ServiceKind => (service === "Fall blowout" ? "blowout" : "repair")

describe("one today", () => {
  it("is Thursday, November 12, 2026 in the office, the team app and every office constant", () => {
    expect(SAMPLE_TODAY).toBe("2026-11-12")
    expect(new Date(`${SAMPLE_TODAY}T12:00:00Z`).getUTCDay()).toBe(4)
    expect(FIELD_TODAY).toBe(SAMPLE_TODAY)
    expect(dayOf(FIELD_NOW, TIME_ZONE)).toBe(SAMPLE_TODAY)
    expect(WALK_SCHEDULE_TODAY).toBe(SAMPLE_TODAY)
    expect(WEEK_TODAY).toBe(SAMPLE_TODAY)
    expect(dayOf(WALK_TODAY, TIME_ZONE)).toBe(SAMPLE_TODAY)
    for (const instant of [JOB_NOW.toISOString(), QUOTES_NOW, REQUESTS_NOW, HOME_NOW]) expect(dayOf(instant, TIME_ZONE)).toBe(SAMPLE_TODAY)
    expect(INVOICE_TODAY).toBe(SAMPLE_TODAY)
  })
})

describe("one staff", () => {
  const names = STAFF.map((p) => p.name)
  it("is Ryan Garner and Aaron Lee, who take visits, and Hannah Garner, who does not and is on no schedule", () => {
    expect(names).toEqual(["Ryan Garner", "Aaron Lee", "Hannah Garner"])
    expect(STAFF.filter(onRoute).map((p) => p.id)).toEqual([RYAN_ID, AARON_ID])
    expect(STAFF.find((p) => p.id === HANNAH_ID)!.truck).toBeUndefined()
    for (const p of STAFF) {
      expect(p.email).toMatch(/@example\.com$/)
      expect(p.phone).toMatch(/^\(970\) 555-01\d\d$/)
    }
  })
  it("is the same people in the office's Settings and calendar and in the team app", () => {
    expect(WALK_PEOPLE.map((p) => [p.id, p.name, p.role, onRoute(p)])).toEqual(STAFF.map((p) => [p.id, p.name, p.role, onRoute(p)]))
    const world = buildWalkWorld()
    expect(world.people.filter(onRoute).map((p) => p.name)).toEqual(["Ryan Garner", "Aaron Lee"])
    for (const s of [...STOPS, ...RYAN_STOPS]) expect(names).toContain(s.visit?.personName)
    for (const v of WORLD_VISITS) expect(["Ryan Garner", "Aaron Lee"]).toContain(v.personName)
    for (const r of allRows()) expect([...names, "No one yet"]).toContain(r.who)
    for (const b of world.visits) expect(b.personId).not.toBe(HANNAH_ID)
  })
})

describe("one day", () => {
  const office = () => {
    const world = buildWalkWorld()
    return world.visits
      .filter((b) => b.day === SAMPLE_TODAY)
      .map((b) => {
        const row = allRows().find((r) => r.id === b.id)!
        return { customer: row.name, address: row.property, start: b.start, minutes: b.minutes, who: world.people.find((p) => p.id === b.personId)!.name, price: row.service === "Season Pass" ? row.total - PASS_TURN_ON : row.total }
      })
  }
  const phone = () => [...STOPS, ...RYAN_STOPS].filter((s) => s.day === SAMPLE_TODAY).map((s) => ({ customer: s.customer, address: `${s.street}, ${s.town}`, start: s.opens, minutes: s.ends! - s.opens!, who: s.visit!.personName!, price: s.price }))
  const byKey = <T extends { who: string; start: number | null }>(xs: T[]) => [...xs].sort((a, b) => a.who.localeCompare(b.who) || (a.start ?? 0) - (b.start ?? 0))

  it("lists the same visits in the office and in the team app: customer, address, start, length, who and price", () => {
    expect(office()).toHaveLength(10)
    expect(byKey(office())).toEqual(byKey(phone()))
  })
  it("is the same customers in the office's Customers and Jobs lists as the team app's day, at the same streets", () => {
    const rows = customerRows()
    for (const p of phone()) {
      const id = customerIdOf(p.customer)
      const row = rows.find((r) => r.id === id)
      expect(row, p.customer).toBeDefined()
      expect(`${row!.street}`).toBe(p.address)
      expect(allRows().some((j) => customerIdOf(j.name) === id), p.customer).toBe(true)
    }
  })
  it("shows a customer's own page the visit of today: Christopher Hayes has his unpaid blowout, not 'None' and $0", () => {
    const page = customerPage(customerIdOf("Christopher Hayes"))!
    expect(page.jobs.some((j) => j.open === false && /Fall blowout/.test(j.name))).toBe(true)
    expect(page.unpaid).toBe("$95")
    const amy = customerPage(customerIdOf("Amy Dawson"))!
    expect(amy.jobs.some((j) => /Fall blowout/.test(j.name))).toBe(true)
  })
})

describe("exact times and the catalogue's lengths", () => {
  it("gives every visit that has a day a start time, in the office and in the team app", () => {
    for (const b of buildWalkWorld().visits) expect(b.start, b.id).not.toBeNull()
    for (const w of WEEK_VISITS) expect(Number.isInteger(w.start), w.id).toBe(true)
    for (const v of WORLD_VISITS) expect(v.scheduledOn && v.startTime, v.id).toBeTruthy()
  })
  it("takes every length from the catalogue for the service and the yard, never a default", () => {
    for (const v of WORLD_VISITS) expect(v.minutes, v.id).toBe(serviceFor(v.kind, v.property?.zones ?? 6)!.slotMinutes)
    for (const w of WEEK_VISITS) {
      const zones = w.clientId ? WORLD_VISITS.find((v) => v.clientId === w.clientId)!.property?.zones ?? 6 : Number(worldCustomer(customerIdOf(w.name))?.yard?.[0] ?? 6)
      expect(w.minutes, w.id).toBe(serviceFor(kindOf(w.service), zones)!.slotMinutes)
    }
    for (const j of buildWalkWorld().unscheduled) expect(j.minutes, j.id).toBe(serviceFor(j.kind as ServiceKind, 6)?.slotMinutes ?? j.minutes)
  })
  it("prices every visit at the catalogue's rule for the service and the yard", () => {
    for (const v of WORLD_VISITS) {
      const s = serviceFor(v.kind, v.property?.zones ?? 6)!
      expect(v.price, v.id).toBe(s.price! + Math.max(0, (v.property?.zones ?? 6) - (s.includedZones ?? 0)) * (s.extraZonePrice ?? 0))
    }
    // a Season Pass is the turn-on and the blowout at its zone count: Dale Whitaker's six zones are $145 and $95
    const dale = allRows().filter((r) => r.name === "Dale Whitaker" && r.service === "Season Pass")
    expect(dale.map((r) => r.total)).toEqual([240, 240])
    for (const r of allRows().filter((x) => x.service === "Fall blowout")) expect([95, 105, 115], `${r.id} ${r.total}`).toContain(r.total)
  })
  it("double-books nobody on the sample day", () => {
    const blocks = buildWalkWorld().visits.filter((b) => b.day === SAMPLE_TODAY)
    for (const a of blocks) for (const b of blocks) if (a.id < b.id && a.personId === b.personId) expect(a.start! + a.minutes <= b.start! || b.start! + b.minutes <= a.start!, `${a.id} ${b.id}`).toBe(true)
  })
})

describe("one set of customers", () => {
  it("gives no two customers the same phone or the same address", () => {
    const seenPhone = new Map<string, string>()
    const seenStreet = new Map<string, string>()
    for (const c of customerRows()) {
      const phone = contactOf(c.name).text
      // the customer's own page says the same number and street the list does
      const page = customerPage(c.id)!
      expect(page.contact.phone.text, `${c.name}'s page`).toBe(phone)
      expect(`${page.address[0]}, ${page.address[1].replace(", CO", "")}`, `${c.name}'s page`).toBe(c.street)
      expect(seenPhone.get(phone), `${c.name} and ${seenPhone.get(phone)} share ${phone}`).toBeUndefined()
      seenPhone.set(phone, c.name)
      expect(seenStreet.get(c.street), `${c.name} and ${seenStreet.get(c.street)} share ${c.street}`).toBeUndefined()
      seenStreet.set(c.street, c.name)
    }
    const clientPhones = new Set<string>()
    for (const c of WORLD_CLIENTS) {
      expect(clientPhones.has(c.phone ?? ""), c.id).toBe(false)
      clientPhones.add(c.phone ?? "")
    }
  })
  it("is Andrea Dalton everywhere: 480 Briggs St, Erie, eight zones, (970) 555-0123, Visa 4242, a paid repair on Nov 3 and no Season Pass", () => {
    const c = worldClient("c100")!
    expect([c.address, c.town, c.phone, c.email, c.card?.last4]).toEqual([ANDREA.street, ANDREA.town, ANDREA.phone, ANDREA.email, "4242"])
    expect(customerRows().find((r) => r.name === "Andrea Dalton")!.street).toBe("480 Briggs St, Erie")
    expect(contactOf("Andrea Dalton").text).toBe("(970) 555-0123")
    expect(worldCustomer("andrea")!.yard![0]).toBe("8")
    const jobs = allRows().filter((r) => r.name === "Andrea Dalton")
    expect(jobs.map((j) => [j.service, j.stage, j.billing, j.total])).toEqual([["Sprinkler repair", "done", "Paid, card", 145]])
    expect(allRows().some((r) => r.name === "Andrea Dalton" && r.service === "Season Pass")).toBe(false)
    expect(INVOICES.filter((i) => i.customer === "Andrea Dalton")).toHaveLength(0)
    const page = customerPage("andrea")!
    expect(page.band.pass.value).toBe("None")
    expect(page.address.join(" ")).toContain("480 Briggs St")
  })
})

describe("every written weekday matches its date", () => {
  const WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
  const WDF = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
  const MS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
  const MF = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
  const re = /\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)(?:,| ) ?(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec|January|February|March|April|June|July|August|September|October|November|December) (\d{1,2})\b(?:, (20\d\d))?/g
  const root = join(process.cwd(), "src")
  const files = (dir: string): string[] =>
    readdirSync(dir).flatMap((n) => {
      const p = join(dir, n)
      if (statSync(p).isDirectory()) return files(p)
      return /\.(ts|tsx)$/.test(n) && !/\.(test|stories)\.tsx?$/.test(n) ? [p] : []
    })
  const scanned = [
    ...files(join(root, "app/(admin)/admin/_screens/design")),
    ...files(join(root, "app/(admin)/admin/_screens/field")),
    join(root, "lib/admin/fixtures/world.ts"),
    join(root, "emails/editable.ts"),
  ]
  it("agrees with the calendar in the fixtures of the office and the team app (the year is the one written, else 2026 or 2027)", () => {
    const wrong: string[] = []
    for (const file of scanned) {
      for (const line of readFileSync(file, "utf8").split("\n")) {
        for (const m of line.matchAll(re)) {
          const [text, wd, month, day, year] = m
          const full = wd.length > 3
          const mi = (month!.length > 3 ? MF : MS).indexOf(month!)
          const years = year ? [Number(year)] : [2026, 2027]
          const ok = years.some((y) => (full ? WDF : WD)[new Date(Date.UTC(y, mi, Number(day), 12)).getUTCDay()] === wd)
          if (!ok) wrong.push(`${file.replace(root, "")}: ${text}`)
        }
      }
    }
    expect(wrong).toEqual([])
  })
})

describe("Reports reads the lists", () => {
  it("shows the invoices past due, the quotes waiting, the unscheduled and late jobs and the passes the lists show", () => {
    const data = reportsData()
    const f = reportsFigures()
    const tiles = Object.fromEntries([...tileModels(data, "2026-11-12T19:56:30Z"), ...jobTiles(data, "2026-11-12T19:56:30Z")].map((t) => [t.label.replace(/,.*$/, ""), t]))
    expect(tiles["Invoices past due"]!.value).toBe(String(f.pastDue.length))
    expect(tileModels(data, "2026-11-12T19:56:30Z").find((t) => t.label.startsWith("Invoices past due"))!.label).toBe(`Invoices past due, $${f.pastDue.reduce((n, i) => n + i.balance, 0).toLocaleString("en-US")}`)
    expect(tiles["Quotes awaiting"]!.value).toBe(String(f.quotesWaiting))
    expect(tiles["Unscheduled jobs"]!.value).toBe(String(f.unscheduled))
    expect(tiles["Late jobs"]!.value).toBe(String(f.late))
    expect(tiles["Passes sold"]!.value).toBe(String(f.passes))
    expect(f.today).toBe(SAMPLE_TODAY)
  })
  it("reads Revenue this month, and the chart's last point, as the sum of the payments the customers' pages list in November 2026 (round 5, Dec 4 2026)", () => {
    const data = reportsData()
    const sum = customerRows().reduce((n, c) => n + (customerPage(c.id)?.billing.payments ?? []).filter((p) => p.sortDay?.startsWith("2026-11") && !p.refunded).reduce((m, p) => m + Number(p.amount.replace(/[^0-9.]/g, "")), 0), 0)
    expect(sum).toBeGreaterThan(0)
    const tile = tileModels(data, "2026-11-12T19:56:30Z").find((t) => t.label === "Revenue this month")!
    expect(tile.value).toBe(`$${sum.toLocaleString("en-US")}`)
    expect(data.monthTotals.find((m) => m.year === 2026 && m.month === 11)!.revenue).toBe(sum)
  })
})

describe("no dated visit anywhere is at Any time (the owner, Dec 3 2026: a visit with a day has an exact time)", () => {
  it("holds for the world, the office's week, the walk's calendar and every stop of the team app, with no exception", () => {
    for (const v of WORLD_VISITS) if (v.scheduledOn) expect(v.startTime, v.id).toBeTruthy()
    for (const w of WEEK_VISITS) expect(w.start, w.id).not.toBeNull()
    for (const v of buildWalkWorld().visits) expect(v.start, v.id).not.toBeNull()
    for (const s of [...STOPS, ...RYAN_STOPS, ...TEAM_STOPS]) if (s.day) expect(s.window.toLowerCase(), s.id).not.toBe("any time")
  })
})
