import { render, screen } from "@testing-library/react"
import { beforeAll, describe, expect, it, vi } from "vitest"
import { HomeScreen } from "@/app/(account)/account/_screens/HomeScreen"
import { VisitScreen } from "@/app/(account)/account/_screens/VisitScreen"
import { VisitsScreen } from "@/app/(account)/account/_screens/VisitsScreen"
import { andrea, TODAY, walkTurnOnJob } from "@/app/(account)/account/_screens/account-fixtures"
import { PassPageScreen } from "@/app/(account)/account/pass/_screens/PassPageScreen"
import type { Booked, BookedPassSummary } from "@/app/(booking)/booking/_screens/BookingForm"
import { accountReducer, initialAccount, type AccountState } from "../account-flow"
import { demoPass, offers, passFor } from "./walk-data"
import { jobFromBooking, jobFromPass } from "./walk-jobs"

// The walk keeps what the customer does: a move changes the day AND the time on every surface (the next-visit card, Your visits, the visit page, the pass card, the Season Pass tab), and a booking or a pass bought
// in the walk is in the later steps (Hannah, Dec 3 2026, review of steps 3, 6 and 11).

beforeAll(() => {
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} })
})

const text = () => document.body.textContent ?? ""
const pass: BookedPassSummary = {
  season: 2027, zones: 8, street: "480 Briggs St", town: "Erie", firstName: "Andrea", email: "andrea.dalton@example.com", phone: "(970) 555-0123", channel: "both", card: "Visa ending 4242",
  visits: [{ kind: "turn-on", day: "2027-04-28", start: "10:30", preference: null }, { kind: "blowout", day: null, start: null, preference: "recommended" }],
}
const booked: Booked = {
  service: "Sprinkler repair", zones: 8, day: "2027-04-16", start: "09:00", street: "480 Briggs St", town: "Erie", firstName: "Andrea", email: "andrea.dalton@example.com", phone: "(970) 555-0123", channel: "both", photos: 0, marketing: true, card: "Visa ending 4242", onFile: true, emailDiffers: false,
  consent: {} as Booked["consent"],
}

function surfaces(s: AccountState, visitId: string, job: string) {
  const jobs = s.jobs
  const { unmount: a } = render(<HomeScreen customer={andrea} jobs={jobs} today={TODAY} pass={passFor(jobs)} times={s.times} offers={offers} />)
  const home = text()
  a()
  const { unmount: b } = render(<VisitsScreen customer={andrea} jobs={jobs} today={TODAY} times={s.times} />)
  const list = text()
  b()
  const { unmount: c } = render(<VisitScreen customer={andrea} job={jobs.find((j) => j.id === job)!} visitId={visitId} today={TODAY} times={s.times} offers={offers.v1} days={[]} />)
  const page = text()
  c()
  const p = passFor(jobs)
  const { unmount: d } = render(<PassPageScreen pass={p ?? demoPass} today={TODAY} />)
  const tab = text()
  d()
  return { home, list, page, tab }
}

describe("a move changes the day and the time everywhere", () => {
  it("a one-off moved to a different time shows the new time on Home, in Your visits and on the visit page, and not the old one", () => {
    let s = initialAccount()
    s = accountReducer(s, { type: "reschedule", visitId: "v1", day: "2027-05-03", start: "08:30" })
    const { home, list, page } = surfaces(s, "v1", walkTurnOnJob.id)
    expect(home).toContain("Monday, May 3")
    expect(home).toContain("8:30 am")
    expect(list).toContain("Mon, May 3 at 8:30 am")
    expect(page).toContain("8:30 am")
    for (const t of [home, list, page]) expect(t).not.toContain("10:30 am")
  })

  it("a pass visit moved to a different time shows it on Home, the pass card, Your visits, the visit page and the Season Pass tab", () => {
    let s = initialAccount()
    const made = jobFromPass(pass)
    s = accountReducer({ ...s, jobs: s.jobs.filter((j) => j.id !== walkTurnOnJob.id) }, { type: "add", job: made.job, times: made.times })
    expect(passFor(s.jobs)!.visits[0]).toMatchObject({ scheduledOn: "2027-04-28", startTime: "10:30" })
    s = accountReducer(s, { type: "reschedule", visitId: "vp_turn-on", day: "2027-05-04", start: "13:30" })
    // the pass card and the plan read the same job
    expect(passFor(s.jobs)!.visits[0]).toMatchObject({ scheduledOn: "2027-05-04", startTime: "13:30" })
    const { home, list, page, tab } = surfaces(s, "vp_turn-on", made.job.id)
    expect(home).toContain("Tuesday, May 4")
    expect(home).toContain("1:30 pm")
    expect(list).toContain("Tue, May 4 at 1:30 pm")
    expect(page).toContain("1:30 pm")
    expect(tab).toContain("1:30 pm")
    for (const t of [home, list, page, tab]) expect(t).not.toContain("10:30 am")
  })
})

describe("what is booked or bought in the walk is in the account afterwards", () => {
  it("a booking is a job with the day, the exact time and the catalogue price, in Home and Your visits, ordered by date", () => {
    const made = jobFromBooking(booked)
    const s = accountReducer(initialAccount(), { type: "add", job: made.job, times: made.times })
    expect(made.job.total).toBe(145)
    expect(made.job.visits[0]).toMatchObject({ scheduledOn: "2027-04-16", window: "9:00 am", status: "scheduled" })
    render(<HomeScreen customer={andrea} jobs={s.jobs} today={TODAY} pass={null} times={s.times} offers={offers} />)
    // the repair on April 16 is sooner than the turn-on on April 28, so it leads
    expect(screen.getAllByRole("heading").map((h) => h.textContent).find((t) => /at \d/.test(t ?? ""))).toContain("Friday, April 16")
    expect(text()).toContain("9:00 am")
  })

  it("a Season Pass is its own job with each visit's exact time or preference and the catalogue's prices (turn-on $145 and blowout $115 for 8 zones)", () => {
    const made = jobFromPass(pass)
    expect(made.job).toMatchObject({ kind: "pass", season: 2027, total: 260 })
    expect(made.job.visits.map((v) => [v.kind, v.scheduledOn, v.window, v.preference, v.price])).toEqual([
      ["turn-on", "2027-04-28", "10:30 am", null, 145],
      ["blowout", null, null, "recommended", 115],
    ])
    const s = accountReducer(initialAccount(), { type: "add", job: made.job, times: made.times })
    const { list, tab } = surfaces(s, "vp_blowout", made.job.id)
    expect(list).toContain("Wed, Apr 28 at 10:30 am")
    expect(tab).toContain("Our recommended")
  })

  it("a booking told twice is one job", () => {
    const made = jobFromBooking(booked)
    const s = accountReducer(accountReducer(initialAccount(), { type: "add", job: made.job }), { type: "add", job: made.job })
    expect(s.jobs.filter((j) => j.id === made.job.id)).toHaveLength(1)
  })
})
