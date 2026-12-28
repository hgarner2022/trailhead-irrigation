// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { FIXTURE_HOME } from "@/lib/places/fixture"
import { BookingForm, type BookingProgress } from "./BookingForm"
import { CONFIRM_PASS } from "./booking-form-model"
import { dayGroups } from "./booking-groups"
import type { BookingFormProps, PassBookRequest } from "./booking-form-types"
import { passPlanFor } from "@/lib/booking/pass-visits"
import { CATALOGUE } from "@/lib/booking/services"

const SLOT_REFUSAL = "That day is not one of the days on offer; pick another."

// The live form's Season Pass: "Reserve my Season Pass" hands the host what each visit holds (the day and exact time picked, or the Preference), a refusal stays on Review as its sentence, and
// every step tells the host the times to hold. The screens are the prototype's; only the write is new.

const fields = { address: FIXTURE_HOME.label, place: FIXTURE_HOME, town: "Erie" as const, access: "yes" as const, accessNote: "Gate on the left", zones: 8, firstName: "Andrea", lastName: "Dalton", email: "andrea@example.org", phone: "(970) 555-0188" }
const april = (over: Partial<BookingFormProps> = {}): BookingFormProps => ({
  today: "2027-04-14",
  initial: { step: "confirm", service: "season-pass", fields, picks: { "turn-on": { day: "2027-05-04", start: "10:30" } }, prefs: { blowout: "later" }, card: "saved", termsAt: "2027-04-14T15:00:00Z" },
  onBook: vi.fn(async () => ({ ok: true as const })),
  ...over,
})

describe("the live booking form's Season Pass", () => {
  it("hands the host each visit as it was left and moves on once the host says it is sold", async () => {
    const onBookPass = vi.fn<(r: PassBookRequest) => Promise<{ ok: true }>>(async () => ({ ok: true }))
    const props = april({ onBookPass })
    render(<BookingForm {...props} />)
    fireEvent.click(screen.getByRole("button", { name: CONFIRM_PASS }))
    await waitFor(() => expect(onBookPass).toHaveBeenCalledTimes(1))
    expect(onBookPass.mock.calls[0]![0]).toMatchObject({
      zones: 8, inspection: false, street: FIXTURE_HOME.line1, zip: FIXTURE_HOME.zip, firstName: "Andrea", email: "andrea@example.org", channel: "both", mustBeHome: false, note: "Gate on the left", card: "saved", renewal: [],
      visits: [{ kind: "turn-on", day: "2027-05-04", start: "10:30", preference: null }, { kind: "blowout", day: null, start: null, preference: "later" }],
    })
    // one service's write is never used for a pass
    expect(props.onBook).not.toHaveBeenCalled()
    await waitFor(() => expect(screen.getByRole("heading", { level: 1, name: /is (booked|reserved)\.$/ })).toBeTruthy())
  })

  it("keeps a refusal on Review as the host's sentence, and asks next spring's turn-on Preference of a July buyer", async () => {
    const onBookPass = vi.fn(async () => ({ ok: false as const, message: SLOT_REFUSAL }))
    render(<BookingForm {...april({ onBookPass, today: "2027-07-14", initial: { step: "confirm", service: "season-pass", fields, prefs: { blowout: "earlier", "turn-on": "later" }, card: "saved" } })} />)
    fireEvent.click(screen.getByRole("button", { name: CONFIRM_PASS }))
    await waitFor(() => expect(screen.getByRole("alert").textContent).toBe(SLOT_REFUSAL))
    expect(screen.getByRole("heading", { level: 1, name: "Review" })).toBeTruthy()
    expect(onBookPass.mock.calls[0]).toMatchObject([{ visits: [{ kind: "blowout", day: null, start: null, preference: "earlier" }], renewal: [{ kind: "turn-on", preference: "later" }] }, []])
  })

  it("tells the host on every step which times to hold, and asks the server for a pass visit's own days", () => {
    const steps: BookingProgress[] = []
    render(<BookingForm {...april({ onStep: (s) => steps.push(s) })} />)
    expect(steps.at(-1)!.passPicks).toEqual({ "turn-on": { day: "2027-05-04", start: "10:30" } })
    const asked: unknown[] = []
    dayGroups({ service: CATALOGUE.find((e) => e.kind === "pass")!, plan: passPlanFor("2027-04-14"), today: "2027-04-14", town: "Erie", zones: 10, offersFor: (...a) => (asked.push(a[5]), []) })
    expect(asked).toEqual([{ serviceKey: "turn-on", zones: 10, pass: "turn-on" }])
  })

  it("asks for days from the customer's street, never while the address is being typed", () => {
    const streets = (step: "address" | "day") => {
      const seen: (string | undefined)[] = []
      const view = render(<BookingForm {...april({ initial: { ...april().initial, step }, offersFor: (...a) => (seen.push(a[5]?.street), []) })} />)
      view.unmount()
      return [...new Set(seen)]
    }
    expect(streets("address")).toEqual([undefined])
    expect(streets("day")).toEqual([expect.stringMatching(/^\d+ /)])
  })
})
