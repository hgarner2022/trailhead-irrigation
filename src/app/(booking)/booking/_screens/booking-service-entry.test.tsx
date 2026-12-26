// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { SERVICE_LIST } from "@/lib/services"
import { bookingCatalogue } from "@/lib/booking/services"
import { FIXTURE_HOME } from "@/lib/places/fixture"
import { BookingForm } from "./BookingForm"

// A service page's own Book Online opens the form with that service chosen and never asks the Service step (Hannah, Dec 26 2026: "You shouldn't have to select the service").
const fields = { address: FIXTURE_HOME.label, place: FIXTURE_HOME, town: "Erie" as const }
const heading = (name: string) => screen.getByRole("heading", { level: 1, name })
const next = () => fireEvent.click(screen.getByRole("button", { name: "Continue" }))

describe("the booking form opened from a service's own page", () => {
  it("goes from the address straight to Details, with the service named there, and Back returns to the address", async () => {
    render(<BookingForm serviceEntry initial={{ service: "fall-blowout", fields }} />)
    expect(screen.getByText("Step 1 of 6")).toBeTruthy()
    next()
    expect(heading("Details")).toBeTruthy()
    expect(screen.getByText("Step 2 of 6")).toBeTruthy()
    expect(document.querySelector("[data-slot=booking-price]")?.textContent).toContain("Fall blowout")
    fireEvent.click(screen.getByRole("button", { name: "Back" }))
    expect(await screen.findByRole("heading", { level: 1, name: "Address" })).toBeTruthy()
  })
  it("keeps the Service step, with the service chosen, when the form was not opened from a service's page", () => {
    render(<BookingForm initial={{ service: "fall-blowout", fields }} />)
    expect(screen.getByText("Step 1 of 7")).toBeTruthy()
    next()
    expect(heading("Service")).toBeTruthy()
    expect(screen.getByRole("button", { name: /^Fall blowout/ }).getAttribute("aria-pressed")).toBe("true")
  })
  it("opens the list when the service is not one the form books (turned off in Settings)", () => {
    render(<BookingForm serviceEntry catalogue={bookingCatalogue(SERVICE_LIST, { repair: "off" })} initial={{ service: "repair", fields }} />)
    next()
    expect(heading("Service")).toBeTruthy()
  })
  it("a service we quote is a request with that service chosen: address, Details (which names it), contact, Send to Ryan", () => {
    render(<BookingForm serviceEntry initial={{ service: "install", fields }} />)
    expect(screen.getByText("Step 1 of 3")).toBeTruthy()
    next()
    expect(heading("Details")).toBeTruthy()
    expect(document.querySelector("[data-slot=quote-service-name]")?.textContent).toBe("New sprinkler system installation")
    next()
    expect(heading("Contact")).toBeTruthy()
    expect(screen.getByRole("button", { name: "Send to Ryan" })).toBeTruthy()
  })
  it("a service we quote keeps its Service step when the form was not opened from that service's page", () => {
    render(<BookingForm initial={{ service: "lights", fields }} />)
    expect(screen.getByText("Step 1 of 4")).toBeTruthy()
  })
})
