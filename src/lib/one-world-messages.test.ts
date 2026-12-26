// Every message of the one sample world is about a record that exists for that customer (Dec 4 2026, the owner's screenshot of Andrea Dalton's thread: a Season Pass, a spring turn-on and an inspection she never had). The messages are made from
// the customers' visits by the real renderers, so this test holds them to it: each is dated no later than today and no earlier than the event it is about, weekdays match their dates, and the office's customer page shows what the phone's thread shows.
import { describe, expect, it } from "vitest"
import { SAMPLE_NOW } from "@/lib/admin/fixtures/world"
import { ANDREA_REPAIR, MESSAGE_VISITS, UNKNOWN_ID, WORLD_MESSAGES, INITIALLY_READ, atMountain } from "@/lib/admin/fixtures/world-messages"
import { worldClient } from "@/lib/admin/fixtures/world"
import { customerPage, customerIdOf } from "@/app/(admin)/admin/_screens/design/walkthrough/data"
import { messagePeople } from "@/app/(admin)/admin/_screens/field/field-app-lists"
import { initialUnread, optedOut, OPTED_OUT_LINE, blockedFor, readableBody, replyRows, threadOf, unreadCount } from "@/app/(admin)/admin/_screens/field/messages-model"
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

describe("one count: the Messages tab, Home's Needs action and the Activity bell", () => {
  const people = messagePeople()
  const unread = initialUnread(WORLD_MESSAGES, people, INITIALLY_READ)
  const own = [...new Set(STOPS.map((s) => customerIdOf(s.customer)))]
  const viewers = { ryan: { role: "admin" as const, me: "ryan", customerIds: [] as string[] }, aaron: { role: "tech" as const, me: "aaron", customerIds: own } }
  it("every red dot a person may see is one Home row in the backend's words, so the rows and the tab count the same, for both roles", () => {
    for (const v of [viewers.ryan, viewers.aaron]) {
      const rows = replyRows(WORLD_MESSAGES, people, v, unread)
      expect(rows.length).toBe(unreadCount(WORLD_MESSAGES, people, v, unread))
      for (const r of rows) expect(r.message).toMatch(/^.+ texted: .+/)
    }
    expect(replyRows(WORLD_MESSAGES, people, viewers.aaron, unread).map((r) => r.message)).toEqual(["Nick Larson texted: Gate will be unlocked."])
  })
  it("opening a thread clears its row and its dot together", () => {
    const after = new Set([...unread].filter((id) => id !== "c2"))
    expect(replyRows(WORLD_MESSAGES, people, viewers.aaron, after)).toHaveLength(0)
    expect(unreadCount(WORLD_MESSAGES, people, viewers.aaron, after)).toBe(0)
  })
  it("the office's customer page shows each reply in Messages and, in the event's own words, in Notes and history", () => {
    const nick = customerPage(customerIdOf("Nick Larson"))!
    expect(nick.messages.some((m) => m.direction === "in" && m.body === "Gate will be unlocked.")).toBe(true)
    expect(nick.notes.some((n) => n.what === "Replied by text: Gate will be unlocked.")).toBe(true)
  })
  it("the customer who texted STOP has no reply box, and the refusal is the one messages.send gives", () => {
    expect(optedOut(WORLD_MESSAGES, "c65")).toBe(true)
    expect(optedOut(WORLD_MESSAGES, "c2")).toBe(false)
    expect(blockedFor(WORLD_MESSAGES, { clientId: "c65", phone: "+19705550100" })).toBe(OPTED_OUT_LINE)
    expect(OPTED_OUT_LINE).toBe("This customer replied STOP, so no texts can go until they reply START.")
    expect(blockedFor(WORLD_MESSAGES, { clientId: UNKNOWN_ID, phone: "+19705550177" })).toBeUndefined()
  })
  it("a link in our text is never printed; the words are the text without it", () => {
    for (const m of WORLD_MESSAGES.filter((x) => x.channel === "sms" && !x.direction)) expect(readableBody(m.body), m.id).not.toMatch(/https?:/)
    expect(readableBody("Trailhead: Ryan is on the way to 480 Briggs St for your repair. See your visit: https://www.trailheadirrigation.com/account/visits/x?t=sample")).toBe("Trailhead: Ryan is on the way to 480 Briggs St for your repair.")
    const url = "https://www.trailheadirrigation.com/l/abcd2345"
    for (const [ask, words] of [["Need to move it?", "Your repair is confirmed for Wed, Dec 30."], ["Need a different time?", "Your repair is now Mon, Dec 28."], ["Need to move it? You can until Sun, May 2:", "Your spring turn-on is coming up on Tue, May 4."], ["Here are the details:", "Ryan will see you tomorrow. Need to change it? Text Ryan at (970) 692-7270."], ["You can pay here:", "Your invoice for the repair is $145, due Jan 6."], ["Take a look and approve here:", "Your quote for installation at 675 Moffat St is ready: $4,000."]] as const)
      expect(readableBody(`Hello from Trailhead Lawn & Irrigation. ${words} ${ask} ${url} Reply STOP to opt out.`), ask).toBe(`Hello from Trailhead Lawn & Irrigation. ${words} Reply STOP to opt out.`)
  })
})
