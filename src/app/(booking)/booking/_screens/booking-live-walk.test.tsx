// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { FIXTURE_HOME } from "@/lib/places/fixture"
import { fixtureCalendarDays } from "@/lib/booking/day-time"
import { isBookHref } from "@/components/ConversionTracking"
import { BookingForm } from "./BookingForm"
import { CONFIRM_BOOK, CONFIRM_PASS } from "./booking-form-model"
import type { BookingFormProps, BookResult } from "./booking-form-types"
import type { OffersFor } from "./booking-groups"

// What the walk of the live booking form found (Dec 18 2026), each held here: the real card's words, who is coming in the messages' own words, the visit's own calendar links, one working
// primary on the card step, a time taken before Book goes back to the day step, the step counter, 44px links on the done screens, and the one measurement of a sale.

const SLOT_REFUSAL = "That day is not one of the days on offer; pick another."
const fields = { address: FIXTURE_HOME.label, place: FIXTURE_HOME, town: "Erie" as const, access: "yes" as const, accessNote: "", zones: 8, firstName: "Andrea", lastName: "Dalton", email: "andrea@example.org", phone: "(970) 555-0188" }
const pick = { visit: { day: "2027-04-20", start: "10:30" } }
const visit = { kind: "repair", who: null, calendar: { googleHref: "https://calendar.google.com/calendar/render?action=TEMPLATE&text=Trailhead%3A+your+repair", icsHref: "https://site.test/api/visits/vis_1/calendar.ics?token=abc" } }
const live = (over: Partial<BookingFormProps> = {}): BookingFormProps => ({
  today: "2027-04-14",
  initial: { step: "confirm", service: "repair", fields, picks: pick, card: "skipped", termsAt: "2027-04-14T15:00:00Z" },
  onBook: vi.fn(async (): Promise<BookResult> => ({ ok: true, card: null, visits: [visit] })),
  ...over,
})

afterEach(() => {
  delete (window as { gtag?: unknown }).gtag
})

describe("the card step of the live form", () => {
  const atCard = (over: Partial<BookingFormProps> = {}) => {
    let saved: ((card?: string | null) => void) | null = null
    render(
      <BookingForm
        {...live({
          initial: { step: "card", service: "repair", fields, picks: pick, termsAt: "2027-04-14T15:00:00Z" },
          cardSlot: ({ onSaved }) => {
            saved = onSaved
            return <button type="button">Stripe form</button>
          },
          ...over,
        })}
      />,
    )
    return { save: (card?: string | null) => act(() => saved!(card)) }
  }

  it("has one primary: Stripe's form saves the card and moves on, the bar keeps only Back", () => {
    atCard()
    expect(screen.queryByRole("button", { name: "Save card" })).toBeNull()
    expect(screen.queryByRole("button", { name: "Continue" })).toBeNull()
    expect(screen.getByRole("button", { name: "Back" })).toBeTruthy()
    expect(screen.getByRole("button", { name: "Not now" })).toBeTruthy()
  })

  it("names the card Stripe saved on Review, and no card at all when it could not be read", () => {
    const { save } = atCard()
    save("Mastercard ending 4444")
    expect(screen.getByRole("heading", { level: 1, name: "Review" })).toBeTruthy()
    expect(screen.getByText("Mastercard ending 4444")).toBeTruthy()
    expect(screen.queryByText("Visa ending 4242")).toBeNull()
  })

  it("leaves the card row out rather than name a card it could not read", () => {
    const { save } = atCard()
    save(null)
    expect(screen.getByRole("heading", { level: 1, name: "Review" })).toBeTruthy()
    expect(screen.queryByText("Visa ending 4242")).toBeNull()
    expect(screen.queryByText("Card")).toBeNull()
  })
})

describe("the Booked screen of the live form", () => {
  it("says who is coming as the emails do (the person on the visit, else the Trailhead crew), with the visit's own calendar links and the card the booking kept", async () => {
    const onBook = vi.fn(async (): Promise<BookResult> => ({ ok: true, card: "Mastercard ending 4444", visits: [visit] }))
    render(<BookingForm {...live({ onBook })} />)
    fireEvent.click(screen.getByRole("button", { name: CONFIRM_BOOK }))
    await screen.findByRole("heading", { level: 1, name: /is (booked|reserved)\.$/ })
    expect(screen.getByText(/A reminder by text and email: The Trailhead crew is coming tomorrow at 10:30 am\./)).toBeTruthy()
    expect(screen.getByText(/The Trailhead crew is coming\.$/)).toBeTruthy()
    expect(screen.queryByText(/Ryan is coming/)).toBeNull()
    expect(screen.getByRole("link", { name: "Google" }).getAttribute("href")).toBe(visit.calendar.googleHref)
    expect(screen.getByRole("link", { name: "Apple or Outlook" }).getAttribute("href")).toBe(visit.calendar.icsHref)
    expect(screen.getByText("Mastercard ending 4444")).toBeTruthy()
  })

  it("names the person once the answer carries one, and has no calendar row when the answer has no links", async () => {
    render(<BookingForm {...live({ onBook: vi.fn(async (): Promise<BookResult> => ({ ok: true, card: null, visits: [{ ...visit, who: "Aaron" }] })) })} />)
    fireEvent.click(screen.getByRole("button", { name: CONFIRM_BOOK }))
    await screen.findByRole("heading", { level: 1, name: /is (booked|reserved)\.$/ })
    expect(screen.getByText(/Aaron is coming tomorrow at 10:30 am\./)).toBeTruthy()
    expect(screen.getByText(/Aaron is coming\.$/)).toBeTruthy()
    cleanup()
    render(<BookingForm {...live({ onBook: vi.fn(async (): Promise<BookResult> => ({ ok: true, card: null })) })} />)
    fireEvent.click(screen.getByRole("button", { name: CONFIRM_BOOK }))
    await screen.findByRole("heading", { level: 1, name: /is (booked|reserved)\.$/ })
    expect(screen.queryByText("Add to calendar")).toBeNull()
  })

  it("gives the account link 44px, as the account does", async () => {
    render(<BookingForm {...live()} />)
    fireEvent.click(screen.getByRole("button", { name: CONFIRM_BOOK }))
    await screen.findByRole("heading", { level: 1, name: /is (booked|reserved)\.$/ })
    expect(screen.getByRole("link", { name: "your Trailhead account" }).className).toContain("min-h-(--control-touch)")
  })

  it("gives Ryan's number 44px on Request sent", () => {
    render(<BookingForm {...live({ initial: { step: "done", service: "lights", quote: true, fields } })} />)
    expect(screen.getByRole("link", { name: "(970) 692-7270" }).className).toContain("min-h-(--control-touch)")
  })
})

describe("a time taken before Book", () => {
  it("goes back to the day step with the server's sentence there and the open days asked again, as the Season Pass checkout does", async () => {
    const onSlotTaken = vi.fn()
    const offersFor: OffersFor = (_k, m, _t, from, until) => fixtureCalendarDays(m, from, until)
    render(<BookingForm {...live({ offersFor, onSlotTaken, onBook: vi.fn(async (): Promise<BookResult> => ({ ok: false, message: SLOT_REFUSAL, problem: "slot-taken" })) })} />)
    fireEvent.click(screen.getByRole("button", { name: CONFIRM_BOOK }))
    await screen.findByRole("heading", { level: 1, name: "Day and time" })
    expect(screen.getByText(SLOT_REFUSAL)).toBeTruthy()
    expect(onSlotTaken).toHaveBeenCalledTimes(1)
    // the time that was taken is no longer picked; the sentence goes once another is
    expect(screen.queryByRole("radio", { checked: true, name: /10:30 am/ })).toBeNull()
    fireEvent.click(screen.getAllByRole("radio", { name: /\d{1,2}:\d{2} (am|pm)/ })[0]!)
    expect(screen.queryByText(SLOT_REFUSAL)).toBeNull()
  })

  it("keeps any other refusal on Review", async () => {
    render(<BookingForm {...live({ onBook: vi.fn(async (): Promise<BookResult> => ({ ok: false, message: "Too many bookings for this email in the last hour. Try again later or call us." })) })} />)
    fireEvent.click(screen.getByRole("button", { name: CONFIRM_BOOK }))
    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("Too many bookings"))
    expect(screen.getByRole("heading", { level: 1, name: "Review" })).toBeTruthy()
  })
})

describe("the step counter", () => {
  it("counts a one-off's own steps from the address on, before the open days are known", () => {
    // the live host answers no days until it knows the town: that is not "no day open"
    render(<BookingForm {...live({ offersFor: (_k, _m, town) => (town ? fixtureCalendarDays(60) : []), initial: { step: "address", service: "repair" } })} />)
    expect(screen.getByText("Step 1 of 7")).toBeTruthy()
  })
})

describe("the browser's Back after a refused Continue on Details", () => {
  it("has one history entry per step", () => {
    render(<BookingForm {...live({ initial: { step: "service", service: "repair", fields: { ...fields, access: null } } })} />)
    fireEvent.click(screen.getByRole("button", { name: "Continue" }))
    const atDetails = window.history.length
    fireEvent.click(screen.getByRole("button", { name: "Continue" }))
    expect(screen.getByRole("heading", { level: 1, name: "Details" })).toBeTruthy()
    expect(window.history.length).toBe(atDetails)
    fireEvent.click(screen.getAllByRole("radio", { name: /^Yes/ })[0]!)
    fireEvent.click(screen.getByRole("button", { name: "Continue" }))
    expect(window.history.length).toBe(atDetails + 1)
  })
})

describe("the measurement", () => {
  it("fires season_pass_purchase once for a Season Pass reserved on the form, with no personal data", async () => {
    const gtag = vi.fn()
    ;(window as { gtag?: unknown }).gtag = gtag
    const purchase = { number: "TH-2027-0012", zones: 8, passTotal: 260, inspection: false }
    render(
      <BookingForm
        {...live({
          initial: { step: "confirm", service: "season-pass", fields, picks: { "turn-on": { day: "2027-05-04", start: "10:30" } }, card: "saved", termsAt: "2027-04-14T15:00:00Z" },
          onBookPass: vi.fn(async (): Promise<BookResult> => ({ ok: true, card: "Visa ending 4242", visits: [], purchase })),
        })}
      />,
    )
    fireEvent.click(screen.getByRole("button", { name: CONFIRM_PASS }))
    await screen.findByRole("heading", { level: 1, name: /is (booked|reserved)\.$/ })
    expect(gtag.mock.calls.filter((c) => c[1] === "season_pass_purchase")).toEqual([["event", "season_pass_purchase", { transaction_id: "TH-2027-0012", value: 0, pass_total: 260, currency: "USD", zones: 8, inspection: false }]])
    expect(JSON.stringify(gtag.mock.calls)).not.toContain("andrea")
  })

  it("counts a link to the booking form as a Book Online click", () => {
    expect(["/book", "/book?x=1", "/book/repair", "/booking", "/booking?service=repair"].every(isBookHref)).toBe(true)
    expect(["/bookings", "/booklet", "/blog/book"].some(isBookHref)).toBe(false)
  })
})
