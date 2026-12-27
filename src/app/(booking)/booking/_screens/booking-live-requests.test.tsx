// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { FIXTURE_HOME } from "@/lib/places/fixture"
import { DAYS_FULL } from "@/lib/booking/day-time"
import { QUOTE_DONE, REQUEST_QUOTE } from "@/lib/booking/services"
import { BookingForm } from "./BookingForm"
import { SEND_REQUEST } from "./booking-form-model"
import type { BookingFormProps, BookRequest, BookResult, RequestSend } from "./booking-form-types"

// The live form's requests ("Send to Ryan"): a service we quote, sent from the contact step, and no day open, sent from Review (one service as a booking with no day, a Season Pass as a request).
// The screens and words are the prototype's; only the writes are new.

const fields = { address: FIXTURE_HOME.label, place: FIXTURE_HOME, town: "Erie" as const, access: "yes" as const, accessNote: "Gate on the left", zones: 8, firstName: "Andrea", lastName: "Dalton", email: "andrea@example.org", phone: "(970) 555-0188" }
const live = (over: Partial<BookingFormProps> = {}): BookingFormProps => ({
  today: "2027-04-14",
  onBook: vi.fn(async (): Promise<BookResult> => ({ ok: true })),
  onBookPass: vi.fn(async (): Promise<BookResult> => ({ ok: true })),
  onRequest: vi.fn(async (): Promise<BookResult> => ({ ok: true })),
  ...over,
})

describe("a request for a quote from the live form", () => {
  it("is offered on Service and sent from the contact step with the customer's words; the done screen is the prototype's", async () => {
    const props = live({ initial: { step: "service", fields: { ...fields, accessNote: "" } } })
    render(<BookingForm {...props} />)
    fireEvent.click(screen.getByRole("button", { name: REQUEST_QUOTE }))
    await waitFor(() => expect(screen.getByRole("radio", { name: "Christmas lights" })).toBeTruthy())
    fireEvent.click(screen.getByRole("radio", { name: "Christmas lights" }))
    fireEvent.click(screen.getByRole("button", { name: "Continue" }))
    await waitFor(() => expect(screen.getByRole("heading", { level: 1, name: "Details" })).toBeTruthy())
    fireEvent.change(screen.getByLabelText("What do you need?"), { target: { value: "The roofline, two stories." } })
    fireEvent.click(screen.getByRole("button", { name: "Continue" }))
    await waitFor(() => expect(screen.getByRole("heading", { level: 1, name: "Contact" })).toBeTruthy())
    fireEvent.click(screen.getByRole("button", { name: SEND_REQUEST }))
    await waitFor(() => expect(props.onRequest).toHaveBeenCalledTimes(1))
    expect((props.onRequest as ReturnType<typeof vi.fn>).mock.calls[0]![0]).toEqual({
      serviceKey: "lights", serviceName: "Christmas lights", street: FIXTURE_HOME.line1, zip: FIXTURE_HOME.zip, city: FIXTURE_HOME.town, firstName: "Andrea", lastName: "Dalton", email: "andrea@example.org", phone: "(970) 555-0188", channel: "both", words: "The roofline, two stories.",
    } satisfies RequestSend)
    expect(props.onBook).not.toHaveBeenCalled()
    await waitFor(() => expect(screen.getByRole("heading", { level: 1, name: "Thanks. We've got your request." })).toBeTruthy())
    expect(screen.getByText(QUOTE_DONE)).toBeTruthy()
  })

  it("opens on the request path when the address names a service we quote (?service=lights), and Send to Ryan sends it", async () => {
    const props = live({ initial: { service: "lights", fields: { ...fields, accessNote: "" } } })
    render(<BookingForm {...props} />)
    expect(screen.getByRole("heading", { level: 1, name: "Address" })).toBeTruthy()
    fireEvent.click(screen.getByRole("button", { name: "Continue" }))
    await waitFor(() => expect(screen.getByRole("radio", { name: "Christmas lights" })).toBeTruthy())
    expect((screen.getByRole("radio", { name: "Christmas lights" }) as HTMLInputElement).checked).toBe(true)
    fireEvent.click(screen.getByRole("button", { name: "Continue" }))
    await waitFor(() => expect(screen.getByRole("heading", { level: 1, name: "Details" })).toBeTruthy())
    fireEvent.click(screen.getByRole("button", { name: "Continue" }))
    await waitFor(() => expect(screen.getByRole("heading", { level: 1, name: "Contact" })).toBeTruthy())
    fireEvent.click(screen.getByRole("button", { name: SEND_REQUEST }))
    await waitFor(() => expect(props.onRequest).toHaveBeenCalledTimes(1))
    expect((props.onRequest as ReturnType<typeof vi.fn>).mock.calls[0]![0]).toMatchObject({ serviceKey: "lights", serviceName: "Christmas lights" })
    expect(props.onBook).not.toHaveBeenCalled()
    await waitFor(() => expect(screen.getByRole("heading", { level: 1, name: "Thanks. We've got your request." })).toBeTruthy())
  })

  it("keeps a refusal on the contact step as the host's sentence", async () => {
    const onRequest = vi.fn(async (): Promise<BookResult> => ({ ok: false, message: "Too many requests from this email in the last hour. Try again later or call us." }))
    render(<BookingForm {...live({ onRequest, initial: { step: "contact", quote: true, service: "lights", fields } })} />)
    fireEvent.click(screen.getByRole("button", { name: SEND_REQUEST }))
    await waitFor(() => expect(screen.getByRole("alert").textContent).toBe("Too many requests from this email in the last hour. Try again later or call us."))
    expect(screen.getByRole("heading", { level: 1, name: "Contact" })).toBeTruthy()
  })

  it("is not offered by a live host that cannot send a request", () => {
    render(<BookingForm {...live({ onRequest: undefined, initial: { step: "service", fields } })} />)
    expect(screen.queryByRole("button", { name: REQUEST_QUOTE })).toBeNull()
  })
})

describe("no day open in the live form", () => {
  it("one service: the calendar says the days are full, and Send to Ryan books with no day and what would suit the customer", async () => {
    const props = live({ offersFor: () => [], initial: { step: "day", service: "repair", fields } })
    render(<BookingForm {...props} />)
    expect(screen.getByText(DAYS_FULL)).toBeTruthy()
    fireEvent.change(screen.getByLabelText(/When would suit you\?/), { target: { value: "Any weekday morning" } })
    fireEvent.click(screen.getByRole("button", { name: "Continue" }))
    await waitFor(() => expect(screen.getByRole("heading", { level: 1, name: "Contact" })).toBeTruthy())
    fireEvent.click(screen.getByRole("button", { name: "Continue" }))
    // no card step: nothing is charged until a day is set
    await waitFor(() => expect(screen.getByRole("heading", { level: 1, name: "Review" })).toBeTruthy())
    fireEvent.click(screen.getByRole("button", { name: SEND_REQUEST }))
    await waitFor(() => expect(props.onBook).toHaveBeenCalledTimes(1))
    const sent = (props.onBook as ReturnType<typeof vi.fn>).mock.calls[0]![0] as BookRequest
    expect(sent).toMatchObject({ serviceKey: "repair", street: FIXTURE_HOME.line1, card: null, note: "Gate on the left\n\nWhen would suit you? Any weekday morning" })
    expect(sent.day).toBeUndefined()
    expect(sent.start).toBeUndefined()
    expect(props.onRequest).not.toHaveBeenCalled()
    await waitFor(() => expect(screen.getByRole("heading", { level: 1, name: "Thanks. We've got your request." })).toBeTruthy())
    expect(screen.getAllByText(DAYS_FULL).length).toBeGreaterThan(0)
  })

  it("a Season Pass whose visit has no open day: Send to Ryan is a request named for the season's pass, never a sale", async () => {
    const props = live({ offersFor: () => [], initial: { step: "confirm", service: "season-pass", fields, prefs: { blowout: "later" }, when: "Late April", termsAt: "2027-04-14T15:00:00Z" } })
    render(<BookingForm {...props} />)
    fireEvent.click(screen.getByRole("button", { name: SEND_REQUEST }))
    await waitFor(() => expect(props.onRequest).toHaveBeenCalledTimes(1))
    const sent = (props.onRequest as ReturnType<typeof vi.fn>).mock.calls[0]![0] as RequestSend
    expect(sent).toMatchObject({ serviceName: "Season Pass 2027", words: "Gate on the left\n\nWhen would suit you? Late April" })
    expect(sent.serviceKey).toBeUndefined()
    expect(props.onBookPass).not.toHaveBeenCalled()
    expect(props.onBook).not.toHaveBeenCalled()
    await waitFor(() => expect(screen.getByRole("heading", { level: 1, name: "Thanks. We've got your request." })).toBeTruthy())
  })
})
