import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { BookingBooked } from "./booking-booked"

// The Booked screen never promises a message that is not sent (the owner, Dec 26 2026: "I did not get a text message when I booked a season pass"). A pass whose visits all wait on a
// Preference has no day to text, so only the confirmation email goes; a pass with a visit on a day and time is texted that day, as a single booking is.
const base = { service: "Season Pass", where: "480 Briggs St", channel: "both" as const, phone: "9705550123", email: "andrea.dalton@example.com", photos: 0, card: "Visa ending 4242" }
const line = (name: string, when: string) => ({ name, when, note: "We'll schedule it about two weeks before and tell you the day and time." })

describe("the Booked screen of a Season Pass", () => {
  it("says only the email is coming when no visit has a day yet", () => {
    render(<BookingBooked {...base} pass={{ name: "Season Pass", lines: [line("Spring turn-on", "Preference: Our recommended, early May"), line("Fall blowout", "Preference: Our recommended, mid October")], exact: [] }} />)
    expect(screen.getByText("We're emailing your confirmation to andrea.dalton@example.com.")).toBeInTheDocument()
    expect(screen.queryByText(/texting your confirmation/)).not.toBeInTheDocument()
  })
  it("says the text and the email when a visit was booked on a day and a time", () => {
    render(<BookingBooked {...base} pass={{ name: "Season Pass", lines: [{ name: "Spring turn-on", when: "Monday, April 26 at 9:00 am" }, line("Fall blowout", "Preference: Our recommended, mid October")], exact: [{ kind: "turn-on", name: "Spring turn-on", day: "2027-04-26", start: "09:00" }] }} />)
    expect(screen.getByText(/We're texting your confirmation to .* and emailing it to andrea\.dalton@example\.com\./)).toBeInTheDocument()
  })
})
