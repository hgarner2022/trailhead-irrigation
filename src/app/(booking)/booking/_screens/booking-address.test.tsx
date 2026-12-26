// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { andrea, andreaTwoProperties } from "@/app/(account)/account/_screens/account-fixtures"
import { accountOnFile } from "@/lib/booking/account-on-file"
import { DEFAULT_SERVICE_AREA_DETAILS as area } from "@/lib/settings/service-area"
import { BookingForm } from "./BookingForm"
import type { BookingFormProps, BookResult } from "./booking-form-types"

// The Address step of a signed-in customer (the owner, Dec 23 2026): the properties on file as choices, the first chosen; anyone else gets the address box and nothing more.
const one = accountOnFile(andrea, area)
const [first, second] = accountOnFile(andreaTwoProperties, area).properties
const two = { ...one, properties: [first!, { ...second!, zones: null, controller: null, mustBeHome: false }] }
const pick = { visit: { day: "2027-04-20", start: "10:30" } }
const show = (over: Partial<BookingFormProps> = {}) => render(<BookingForm today="2027-04-14" known={() => null} account={one} {...over} />)
const heading = (name: string) => screen.getByRole("heading", { level: 1, name })
const next = () => fireEvent.click(screen.getByRole("button", { name: "Continue" }))
const back = async () => {
  fireEvent.click(screen.getByRole("button", { name: "Back" }))
  await waitFor(() => heading("Address"))
}
const zonesOn = (n: string) => expect(screen.getByRole("button", { name: n }).getAttribute("aria-pressed")).toBe("true")

describe("the Address step", () => {
  it("is the address box alone for an anonymous visitor, and for a customer with no property on file", () => {
    for (const account of [null, { ...one, properties: [] }]) {
      const { unmount } = show({ account })
      expect((screen.getByRole("combobox", { name: "Street address" }) as HTMLInputElement).value).toBe("")
      expect(screen.queryAllByRole("radio")).toHaveLength(0)
      expect(screen.queryByText(/Briggs|On file/)).toBeNull()
      unmount()
    }
  })
  it("chooses the one property, so Continue works at once and Details starts from the yard on file", () => {
    show({ initial: { service: "spring-turn-on" } })
    expect((screen.getByRole("radio", { name: /480 Briggs St/ }) as HTMLInputElement).checked).toBe(true)
    expect(screen.queryByRole("combobox")).toBeNull()
    next()
    heading("Service")
    next()
    heading("Details")
    zonesOn("8 zones")
    expect((screen.getByRole("radio", { name: /^No/ }) as HTMLInputElement).checked).toBe(true)
    expect(document.body.textContent).not.toMatch(/4471|Dog in the yard/)
  })
  it("never carries one property's yard over to another, and brings the first one's back when it is chosen again", async () => {
    show({ account: two, initial: { service: "spring-turn-on" } })
    next()
    await back()
    fireEvent.click(screen.getByRole("radio", { name: /12 Cottonwood Way/ }))
    next()
    next()
    heading("Details")
    expect(screen.getByRole("button", { name: "8 zones" }).getAttribute("aria-pressed")).toBe("false")
    expect((screen.getByRole("radio", { name: "Yes" }) as HTMLInputElement).checked).toBe(true)
    fireEvent.click(screen.getByRole("button", { name: "Back" }))
    await waitFor(() => heading("Service"))
    await back()
    fireEvent.click(screen.getByRole("radio", { name: /480 Briggs St/ }))
    next()
    next()
    zonesOn("8 zones")
  })
  it("opens the empty address box for a different address, asks for it under its field, and goes back to the property", () => {
    show()
    fireEvent.click(screen.getByRole("radio", { name: "Use a different address" }))
    expect((screen.getByRole("combobox", { name: "Street address" }) as HTMLInputElement).value).toBe("")
    expect(screen.queryByText("Pick your address from the list.")).toBeNull()
    next()
    heading("Address")
    expect(screen.getByText("Pick your address from the list.")).toBeTruthy()
    fireEvent.click(screen.getByRole("radio", { name: /480 Briggs St/ }))
    expect(screen.queryByText("Pick your address from the list.")).toBeNull()
    next()
    heading("Service")
  })
  it("books the property on file with the customer's own contact, and never prints the ZIP it stands in with", async () => {
    const onBook = vi.fn(async (): Promise<BookResult> => ({ ok: true, card: null, visits: [] }))
    show({ onBook, initial: { step: "confirm", service: "repair", fields: { access: "no" }, picks: pick, card: "skipped", termsAt: "2027-04-14T15:00:00Z" } })
    expect(screen.getByText("On file")).toBeTruthy()
    expect(screen.getByText("Erie, CO")).toBeTruthy()
    fireEvent.click(screen.getByRole("button", { name: "Confirm and book" }))
    await waitFor(() => expect(onBook).toHaveBeenCalled())
    expect(onBook).toHaveBeenCalledWith(expect.objectContaining({ street: "480 Briggs St", zip: "80516", city: "Erie", firstName: "Andrea", lastName: "Dalton", email: "andrea.dalton@example.com", phone: "(970) 555-0123" }), expect.anything())
  })
  it("closes without asking while only the account's own answers are there", () => {
    show()
    expect(screen.queryByRole("button", { name: /^Close/ })).toBeNull()
    fireEvent.click(screen.getByRole("radio", { name: "Use a different address" }))
    fireEvent.change(screen.getByRole("combobox", { name: "Street address" }), { target: { value: "12 Cotton" } })
    expect(screen.getByRole("button", { name: /^Close/ })).toBeTruthy()
  })
})
