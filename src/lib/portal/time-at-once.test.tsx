import { render, screen } from "@testing-library/react"
import { beforeAll, describe, expect, it, vi } from "vitest"
import { HomeScreen } from "@/app/(account)/account/_screens/HomeScreen"
import { VisitScreen } from "@/app/(account)/account/_screens/VisitScreen"
import { VisitsScreen } from "@/app/(account)/account/_screens/VisitsScreen"
import { andrea, oneOffJob, passJob, passJobDayOnly, repairJob, TODAY } from "@/app/(account)/account/_screens/account-fixtures"
import { aprilPass } from "@/app/(account)/account/_screens/pass-purchase-fixtures"
import { PassPageScreen } from "@/app/(account)/account/pass/_screens/PassPageScreen"
import { passHeadline } from "@/app/(account)/account/pass/_screens/pass-page-model"
import { timeLaterLine } from "./channel-words"
import { portalTimeline } from "./timeline"

// Hannah, Dec 3 2026: a time the customer picked is shown at once, everywhere; "We'll text you the time the day before." is only for a day with no chosen time, and a visit with no day shows its preference.
const LATER = timeLaterLine("text")
const days = { v1: ["2027-04-29", "2027-04-30", "2027-05-05"], v2: ["2027-10-05"] }

beforeAll(() => {
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} })
})

describe("a visit with a chosen time", () => {
  it("Home shows the day and the time at once, never the promise of a later one", () => {
    render(<HomeScreen customer={andrea} jobs={[passJob, repairJob]} today={TODAY} days={days} />)
    expect(screen.getByRole("heading", { name: "Wednesday, April 28 at 10:30 am" })).toBeInTheDocument()
    expect(document.body.textContent).not.toContain(LATER)
  })
  it("the visit page says it in its heading and has no later-time line", () => {
    render(<VisitScreen customer={andrea} job={passJob} visitId="v1" today={TODAY} days={days.v1} />)
    expect(screen.getByText("Wednesday, April 28 at 10:30 am")).toBeInTheDocument()
    expect(document.body.textContent).not.toContain(LATER)
  })
  it("the Visits list says it on the row", () => {
    render(<VisitsScreen customer={andrea} jobs={[passJob, repairJob]} today={TODAY} />)
    expect(document.body.textContent).toContain("Wed, Apr 28 at 10:30 am")
    expect(document.body.textContent).not.toContain(LATER)
  })
  it("a one-off says its exact time on the row and the page", () => {
    render(<VisitsScreen customer={andrea} jobs={[oneOffJob]} today={TODAY} />)
    expect(document.body.textContent).toContain("1:00 pm")
  })
  it("the Season Pass tab says the time in the headline and on the visit's line", () => {
    expect(passHeadline(aprilPass, "2027-04-14")).toMatchObject({ title: "Next up: spring turn-on, April 28 at 10:30 am.", line: "" })
    render(<PassPageScreen pass={aprilPass} today="2027-04-14" />)
    expect(document.body.textContent).toContain("Wednesday, April 28 at 10:30 am")
    expect(document.body.textContent).not.toContain(LATER)
  })
})

describe("a visit with a day and no chosen time", () => {
  it("is the one place the day-before promise is still said", () => {
    render(<HomeScreen customer={andrea} jobs={[passJobDayOnly, repairJob]} today={TODAY} days={days} />)
    expect(screen.getByRole("heading", { name: "Wednesday, April 28" })).toBeInTheDocument()
    expect(screen.getByText(LATER)).toBeInTheDocument()
  })
})

describe("a visit with no day yet", () => {
  it("shows its preference and the waiting words, and no time", () => {
    const row = portalTimeline(andrea, [passJob], TODAY).upcoming.find((r) => r.visit.id === "v2")!
    expect(row.dayWords).toBe("Our recommended, late October")
    expect(row.note).toBe("We'll schedule it about two weeks before and tell you the day and time.")
    render(<VisitScreen customer={andrea} job={passJob} visitId="v2" today={TODAY} days={days.v2} />)
    expect(document.body.textContent).toContain("Our recommended")
    expect(document.body.textContent).not.toMatch(/\d{1,2}:\d{2} [ap]m/)
    expect(document.body.textContent).not.toContain(LATER)
  })
})
