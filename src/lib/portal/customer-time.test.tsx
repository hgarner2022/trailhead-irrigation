import { fireEvent, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { HomeScreen } from "@/app/(account)/account/_screens/HomeScreen"
import { VisitScreen } from "@/app/(account)/account/_screens/VisitScreen"
import { andrea, passJob, passOf, repairJob, TODAY } from "@/app/(account)/account/_screens/account-fixtures"
import { CheckoutFlow } from "@/app/(checkout)/season-pass/checkout/_screens/CheckoutFlow"
import { fixtureOffers } from "@/app/(checkout)/season-pass/checkout/_screens/checkout-days"
import { AddInspectionDialog } from "@/components/blocks/AddInspectionDialog"
import { pickDay, pickTime } from "@/components/blocks/day-calendar-kit"
import { fixtureCalendarDays } from "@/lib/booking/day-time"
import { sampleInspectionDays } from "@/lib/booking/inspection-sample"
import { FIXTURE_HOME } from "@/lib/places/fixture"
import { timeLaterLine } from "./channel-words"

// Hannah, Dec 3 2026: if a visit has a day it has an EXACT time, picked by the customer when they book, and shown at once everywhere. For each customer place that picks a day for a visit: pick a day AND a time, then
// find "{day} at {time}" on the next screen, and never "We'll text you the time the day before." (`timeLaterLine`). The booking form and its pass path are held by their own stories (BookingForm, BookingFormPass).
const LATER = [timeLaterLine("text"), timeLaterLine("email"), timeLaterLine(), "the time the day before"]
const noLater = () => LATER.forEach((line) => expect(document.body.textContent).not.toContain(line))

const router = vi.hoisted(() => ({ refresh: vi.fn() }))
vi.mock("next/navigation", () => ({ useRouter: () => router, usePathname: () => "/account", useSearchParams: () => new URLSearchParams() }))

beforeAll(() => {
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} })
  Element.prototype.hasPointerCapture = () => false
  Element.prototype.releasePointerCapture = () => {}
  Element.prototype.scrollIntoView = () => {}
})
beforeEach(() => sessionStorage.clear())

describe("Season Pass checkout, the visit that is open now", () => {
  it("asks a day and a time, then says both on the done screen and never that the time comes later", async () => {
    const answers = { address: FIXTURE_HOME.label, place: FIXTURE_HOME, town: "Erie" as const, access: "yes" as const, accessNote: "Gate code", today: "2027-04-14", zones: 8, firstName: "Andrea", lastName: "Anderson", email: "andrea@example.com", phone: "(970) 555-0123" }
    render(<CheckoutFlow season={2027} initialStep={4} prefill={answers} onOffer={async () => fixtureOffers(2027, ["turn-on", "blowout"])} onComplete={() => {}} />)
    const turnOn = within(await screen.findByRole("region", { name: "Your spring turn-on" }))
    const user = userEvent.setup()
    await pickDay(turnOn, user, "2027-05-04")
    await pickTime(turnOn, user, "10:00")
    // the far visit asks only a preference
    expect(screen.queryByRole("region", { name: "Your fall blowout" })).toHaveTextContent(/Our recommended|Early season|Late season/)
    fireEvent.click(screen.getByRole("button", { name: "Continue" }))
    fireEvent.click(screen.getByRole("button", { name: "Continue" }))
    fireEvent.click(screen.getByRole("button", { name: "Save card and reserve" }))
    expect(screen.getByRole("region", { name: "What happens next" })).toHaveTextContent("Tuesday, May 4 at 10:00 am")
    noLater()
  })
})

describe("the account's Reschedule", () => {
  it("is a day and a time; the answer says both and the account never promises the time later", async () => {
    const onRescheduleTime = vi.fn(async () => ({ ok: true as const }))
    const offers = fixtureCalendarDays(60, "2027-04-15", "2027-05-14")
    render(<VisitScreen customer={andrea} job={passJob} visitId="v1" today={TODAY} offers={offers} days={[]} onRescheduleTime={onRescheduleTime} />)
    noLater()
    expect(screen.getAllByText(/Wednesday, April 28/)[0]!.closest("[data-slot]")).toHaveTextContent("at 10:30 am")
    const user = userEvent.setup()
    await user.click(screen.getByRole("button", { name: /^Pick another day/ }))
    const sheet = within(await screen.findByRole("dialog"))
    expect(sheet.getByRole("heading", { name: "Pick another day and time" })).toBeInTheDocument()
    await pickDay(sheet, user, "2027-04-30")
    expect(sheet.getByRole("button", { name: "Tap a time" })).toBeDisabled()
    const chip = sheet.getAllByRole("radio")[1]!
    const words = chip.closest("label")!.textContent!.trim()
    await user.click(chip)
    await user.click(sheet.getByRole("button", { name: `Move it to Friday, April 30 at ${words}` }))
    expect(onRescheduleTime).toHaveBeenCalledWith("v1", { day: "2027-04-30", start: expect.stringMatching(/^\d\d:\d\d$/) })
    expect(await sheet.findByRole("heading", { name: `Moved to Friday, April 30 at ${words}.` })).toBeInTheDocument()
    noLater()
  })
})

describe("the mid-season inspection added from the account", () => {
  it("within the exact window asks a day and a time, and says both when it is added", async () => {
    const onAdd = vi.fn()
    render(<AddInspectionDialog pass={passOf(passJob)} voice="customer" today="2027-06-20" days={sampleInspectionDays("2027-06-20")} onAdd={onAdd} />)
    const user = userEvent.setup()
    await user.click(screen.getByRole("button", { name: "Add mid-season inspection" }))
    const dialog = within(await screen.findByRole("dialog"))
    expect(dialog.getByRole("button", { name: "Add it" })).toBeDisabled()
    const grid = dialog.getByRole("grid")
    const day = within(grid).getAllByRole("button").find((b) => /^\w+day, July \d+/.test(b.getAttribute("aria-label") ?? b.textContent ?? "") && b.getAttribute("aria-disabled") !== "true")!
    await user.click(day)
    await user.click(dialog.getAllByRole("radio")[0]!)
    await user.click(dialog.getByRole("button", { name: "Add it" }))
    const when = (await screen.findByRole("dialog")).querySelector("[data-slot=inspection-when]")!
    expect(when.textContent).toMatch(/^\w+day, July \d+ at \d+:\d\d (am|pm)$/)
    noLater()
  })
})

describe("one coherent customer", () => {
  it("the next visit and the pass card say the same day, and the card is the pass the jobs describe", () => {
    render(<HomeScreen customer={andrea} jobs={[passJob, repairJob]} today={TODAY} pass={passOf(passJob)} />)
    expect(screen.getByRole("heading", { name: "Wednesday, April 28 at 10:30 am" })).toBeInTheDocument()
    const card = screen.getByRole("article")
    expect(card).toHaveTextContent("Apr 28")
    expect(card).toHaveTextContent("8 zones")
    expect(card).toHaveTextContent("TH-2027-0014")
    expect(card).not.toHaveTextContent("May 3")
    noLater()
  })
})
