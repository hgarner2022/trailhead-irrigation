import { render } from "@testing-library/react"
import { beforeAll, describe, expect, it, vi } from "vitest"
import { EDITABLE_MESSAGES, fillTemplate } from "@/emails/editable"
import { googleCalendarUrl, icsFile } from "@/emails/calendar"
import { MESSAGES } from "@/emails/messages/catalog"
import { TIME_RANGE } from "@/emails/messages/voice"
import { HomeScreen } from "@/app/(account)/account/_screens/HomeScreen"
import { VisitsScreen } from "@/app/(account)/account/_screens/VisitsScreen"
import { andrea, passJob, passJobInsideCutoff, passJobWindowTold, repairJob, TODAY } from "@/app/(account)/account/_screens/account-fixtures"
import { fixtureOffers, dayWords } from "@/app/(checkout)/season-pass/checkout/_screens/checkout-days"

// Hannah, Dec 3 2026: "We never tell a customer 2-hour windows." A visit has a day and, once it has one, an exact start ("10:30 am"). This renders what a customer reads, with a TIMED
// visit in every fixture, and fails on any span of hours: every text, every email (live and proposed, subject, words and html), every saved-template default filled with a time,
// the account screens, the checkout's offered days and the calendar entries' words.

const range = (what: string, text: string) => {
  const found = text.replace(/https?:\/\/\S+/g, "LINK").match(TIME_RANGE)
  expect({ what, found: found?.[0] ?? null }).toEqual({ what, found: null })
}

const stripHtml = (html: string) => html.replace(/<style>[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, " ")

describe("the shipped templates never say a span of hours", () => {
  it("the detector knows a range when it sees one", () => {
    for (const bad of ["between 8 and 10 am", "8 to 10 am", "10 am to 12 pm", "8-10 am", "8:00 am - 10:00 am", "your window", "between 9 and 11"]) expect(bad.match(TIME_RANGE)).not.toBeNull()
    for (const ok of ["Wednesday, April 28 at 10:30 am", "Ryan is coming tomorrow at 8:00 am", "Mon May 3 at 9:00 am", "Reply STOP to opt out."]) expect(ok.match(TIME_RANGE)).toBeNull()
  })

  it.each(MESSAGES.filter((m) => m.text))("the text of $name", (m) => {
    range(`${m.id} first`, m.text!(true))
    range(`${m.id} later`, m.text!(false))
  })

  it.each(MESSAGES)("the emails of $name", (m) => {
    for (const email of [m.current?.(), m.proposed?.()]) {
      if (!email) continue
      range(`${m.id} subject`, email.subject)
      range(`${m.id} text`, email.text)
      range(`${m.id} html`, stripHtml(email.html))
    }
  })

  it.each(EDITABLE_MESSAGES)("the Settings default for $key $channel, filled with a timed visit", (m) => {
    range(m.key, fillTemplate(m.body, { firstName: "Andrea", service: "spring turn-on", address: "412 Briggs Street", day: "Friday, May 7", time: "8:00 am", who: "Ryan" }))
  })

  it("the calendar entry says the exact start in its words and runs its own minutes", () => {
    const visit = { id: "v1", name: "spring turn-on", day: "2027-05-05", startTime: "10:30", minutes: 90, location: "412 Ash St, Erie", icsUrl: "https://x/y.ics" }
    const url = new URL(googleCalendarUrl(visit))
    expect(url.searchParams.get("dates")).toBe("20270505T103000/20270505T120000")
    range("calendar title", `${url.searchParams.get("text")} ${url.searchParams.get("details")}`)
    range("ics", icsFile(visit, new Date("2027-04-20T15:00:00Z"), "https://x/y").split("\r\n").filter((l) => /^(SUMMARY|DESCRIPTION)/.test(l)).join(" "))
  })
})

describe("the account and the checkout never say a span of hours", () => {
  beforeAll(() => {
    vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} })
  })
  const days = { v1: ["2027-04-29", "2027-04-30", "2027-05-05"], v2: ["2027-10-05"] }

  it("Home and Visits, with the time told, before it is told, inside the cut-off and a one-off", () => {
    for (const jobs of [[passJob, repairJob], [passJobWindowTold, repairJob], [passJobInsideCutoff, repairJob]]) {
      const home = render(<HomeScreen customer={andrea} jobs={jobs} today={TODAY} days={days} />)
      range("account home", home.container.textContent ?? "")
      home.unmount()
      const visits = render(<VisitsScreen customer={andrea} jobs={jobs} today={TODAY} />)
      range("account visits", visits.container.textContent ?? "")
      visits.unmount()
    }
  })

  it("the checkout's offered days are a day each, and the stand-in offers carry an exact start", () => {
    const offers = fixtureOffers(2027, ["turn-on", "inspection", "blowout"])
    for (const list of Object.values(offers)) for (const o of list ?? []) {
      range("checkout day", `${dayWords(o.day)}`)
      range("checkout start", o.window)
      expect(o.window).toMatch(/^\d{1,2}:\d\d [ap]m$/)
    }
  })
})
