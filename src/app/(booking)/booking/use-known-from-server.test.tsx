// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { FIXTURE_HOME } from "@/lib/places/fixture"
import { BookingForm } from "./_screens/BookingForm"

const m = vi.hoisted(() => ({
  lookUpAddress: vi.fn(async () => ({ onFile: true, zones: 8, controller: "Rachio 3", mustBeHome: true })),
  checkEmail: vi.fn(async (q: { email: string }) => (q.email.trim().toLowerCase() === "andrea@example.org" ? { match: true, firstName: "Andrea", lastName: "Dalton", hasCard: true } : { match: false })),
}))

import { useKnownFromServer } from "./use-known-from-server"

// The live form's repeat customer: the address step's answer draws On file and nothing personal, and only a typed email the server matches fills the name and says Welcome back.
// The browser never holds the email on file: it only sends what was typed.

function Live() {
  const { known, onEmail } = useKnownFromServer(m)
  return <BookingForm today="2027-04-14" known={known} onEmail={onEmail} initial={{ step: "contact", service: "repair", fields: { address: FIXTURE_HOME.label, place: FIXTURE_HOME, town: "Erie", access: "yes", zones: 8 } }} />
}

describe("the live form's known address", () => {
  it("asks the server once for the address and sends only the street, ZIP and town", async () => {
    render(<Live />)
    await waitFor(() => expect(m.lookUpAddress).toHaveBeenCalled())
    expect(m.lookUpAddress.mock.calls.every((c) => JSON.stringify(c) === JSON.stringify([{ street: FIXTURE_HOME.line1, zip: FIXTURE_HOME.zip, town: FIXTURE_HOME.town }]))).toBe(true)
    expect(new Set(m.lookUpAddress.mock.calls.map((c) => JSON.stringify(c))).size).toBe(1)
  })

  it("a wrong email fills nothing; the email on file fills the name and says Welcome back", async () => {
    render(<Live />)
    await waitFor(() => expect(m.lookUpAddress).toHaveBeenCalled())
    await act(async () => {})
    const email = screen.getByLabelText(/email/i) as HTMLInputElement
    fireEvent.change(email, { target: { value: "someone@example.org" } })
    await waitFor(() => expect(m.checkEmail).toHaveBeenCalledWith({ street: FIXTURE_HOME.line1, zip: FIXTURE_HOME.zip, town: FIXTURE_HOME.town, email: "someone@example.org" }), { timeout: 2000 })
    await act(async () => {})
    expect(screen.queryByText(/Welcome back/)).toBeNull()
    expect((screen.getByLabelText(/first name/i) as HTMLInputElement).value).toBe("")

    fireEvent.change(email, { target: { value: "andrea@example.org" } })
    await waitFor(() => expect(screen.getByText("Welcome back, Andrea.")).toBeTruthy(), { timeout: 2000 })
    // the name fills on the render after the welcome (an effect), so it is waited for too
    await waitFor(() => expect((screen.getByLabelText(/first name/i) as HTMLInputElement).value).toBe("Andrea"), { timeout: 2000 })
    expect((screen.getByLabelText(/last name/i) as HTMLInputElement).value).toBe("Dalton")
    // the phone is never filled
    expect((screen.getByLabelText(/phone/i) as HTMLInputElement).value).toBe("")
  })
})
