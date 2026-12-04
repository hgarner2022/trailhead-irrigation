// Every message of the one sample world is about a record that exists for that customer (Dec 4 2026, the owner's screenshot of Andrea Dalton's thread: a Season Pass, a spring turn-on and an inspection she never had). The messages are made from
// the customers' visits by the real renderers, so this test holds them to it: each is dated no later than today and no earlier than the event it is about, weekdays match their dates, and the office's customer page shows what the phone's thread shows.
import { describe, expect, it } from "vitest"
import { SAMPLE_NOW } from "@/lib/admin/fixtures/world"
import { ANDREA_REPAIR, MESSAGE_VISITS, UNKNOWN_ID, WORLD_MESSAGES, INITIALLY_READ, atMountain } from "@/lib/admin/fixtures/world-messages"
import { worldClient } from "@/lib/admin/fixtures/world"
import { customerPage, customerIdOf } from "@/app/(admin)/admin/_screens/design/walkthrough/data"
import { messagePeople } from "@/app/(admin)/admin/_screens/field/field-app-lists"
import { initialUnread, threadOf, unreadCount } from "@/app/(admin)/admin/_screens/field/messages-model"
import { STOPS } from "@/app/(admin)/admin/_screens/field/field-fixture"

const visit = (id: string) => MESSAGE_VISITS.find((v) => v.id === id)
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]

describe("the world's messages are about records that exist", () => {
  it("every message is to a customer of the world (or the one unknown number) and is dated no later than today", () => {
    for (const m of WORLD_MESSAGES) {
      expect(Boolean(worldClient(m.clientId)) || m.clientId === UNKNOWN_ID, m.id).toBe(true)
      expect(m.at <= SAMPLE_NOW, m.id).toBe(true)
    }
  })

  it("a message about a visit names a visit of that customer, and is dated by that visit's own day and time", () => {
    for (const m of WORLD_MESSAGES.filter((x) => x.visitId)) {
      const v = visit(m.visitId!)
      expect(v, m.id).toBeDefined()
      expect(v!.clientId, m.id).toBe(m.clientId)
      const start = atMountain(v!.scheduledOn!, v!.startTime ?? "09:00")
      if (m.kind === "date-set") expect(m.at < start, m.id).toBe(true)
      if (m.kind === "day-before") expect(m.at.slice(0, 10) <= v!.scheduledOn!, m.id).toBe(true)
      if (m.kind === "on-the-way" || m.kind === "receipt") expect(m.at.slice(0, 10) >= v!.scheduledOn!, m.id).toBe(true)
      if (m.kind === "receipt") expect(v!.status, m.id).toBe("completed")
    }
  })

  it("a reply comes after the visit message it answers", () => {
    for (const r of WORLD_MESSAGES.filter((x) => x.direction === "in" && x.visitId)) {
      const before = WORLD_MESSAGES.filter((m) => m.visitId === r.visitId && !m.direction)
      expect(before.some((m) => m.at < r.at), r.id).toBe(true)
    }
  })

  it("every weekday written in a text matches its date", () => {
    const rx = /\b(Sun|Mon|Tue|Wed|Thu|Fri|Sat)[a-z]*,? (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* (\d{1,2})\b/g
    let seen = 0
    for (const m of WORLD_MESSAGES) {
      for (const [, wd, mon, d] of m.body.matchAll(rx)) {
        const date = new Date(Date.UTC(2026, MONTHS.indexOf(mon!), Number(d), 12))
        expect(DAYS[date.getUTCDay()], `${m.id}: ${wd} ${mon} ${d}`).toBe(wd)
        seen++
      }
    }
    expect(seen).toBeGreaterThan(10)
  })

  it("says an exact time, never a window, and never offers an add-on nobody bought", () => {
    for (const m of WORLD_MESSAGES) {
      expect(m.body, m.id).not.toMatch(/\d\s?(am|pm)?\s(to|-)\s\d+\s?(am|pm)/i)
      expect(m.body, m.id).not.toMatch(/Next up|inspection in July|text you the time/i)
    }
  })
})

describe("Andrea Dalton", () => {
  const mine = WORLD_MESSAGES.filter((m) => m.clientId === "c100")
  it("has no Season Pass: her messages are about her one repair, Tuesday, November 3", () => {
    expect(ANDREA_REPAIR.scheduledOn).toBe("2026-11-03")
    expect(mine.length).toBeGreaterThan(3)
    for (const m of mine) {
      expect(m.body, m.id).not.toMatch(/Season Pass|2027|turn-on|inspection|May 3|Visa 4242. Next/i)
      expect(m.at.slice(0, 10) >= "2026-11-02" && m.at.slice(0, 10) <= "2026-11-03", m.id).toBe(true)
    }
    expect(mine.find((m) => m.kind === "date-set")!.body).toContain("Tue, Nov 3 at 10:00 am")
    expect(mine.find((m) => m.kind === "receipt")!.body).toBe("Receipt: $145 for your repair at 480 Briggs St")
  })
})

describe("the office's customer page and the phone's thread say the same", () => {
  const people = messagePeople()
  const sentTo = [...new Set(WORLD_MESSAGES.filter((m) => !m.direction).map((m) => m.clientId))]
  it("shows every message we sent, text and email, in its Messages block", () => {
    let checked = 0
    for (const clientId of sentTo) {
      const page = customerPage(customerIdOf(people.find((p) => p.clientId === clientId)!.name))
      if (!page) continue
      const shown = new Set(page.messages.map((m) => m.id))
      for (const m of WORLD_MESSAGES.filter((x) => x.clientId === clientId && !x.direction)) expect(shown.has(m.id), `${clientId} ${m.id}`).toBe(true)
      checked++
    }
    expect(checked).toBeGreaterThan(5)
    expect(sentTo).toContain("c100")
  })
  it("the phone's thread is the texts of that same record, and an email is never in it", () => {
    for (const clientId of sentTo) expect(threadOf(WORLD_MESSAGES, clientId).every((m) => m.channel === "sms"), clientId).toBe(true)
  })
})

describe("what waits for an answer", () => {
  const people = messagePeople()
  it("at least two conversations are unread; the count is the red dots a person may see, and a tech's are only their own customers'", () => {
    const unread = initialUnread(WORLD_MESSAGES, people, INITIALLY_READ)
    expect(unread.size).toBeGreaterThanOrEqual(2)
    const ryan = unreadCount(WORLD_MESSAGES, people, { role: "admin", me: "ryan", customerIds: [] }, unread)
    expect(ryan).toBe(unread.size)
    const own = [...new Set(STOPS.map((s) => customerIdOf(s.customer)))]
    const aaron = unreadCount(WORLD_MESSAGES, people, { role: "tech", me: "aaron", customerIds: own }, unread)
    expect(aaron).toBeLessThan(ryan)
    expect(aaron).toBeGreaterThanOrEqual(1)
  })
})
