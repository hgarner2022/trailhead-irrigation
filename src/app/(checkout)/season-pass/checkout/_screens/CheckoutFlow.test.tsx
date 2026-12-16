import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from "vitest"
import { render, screen, fireEvent, act, within, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { FIXTURE_HOME } from "@/lib/places/fixture"
import { fixtureOffers, withChoice } from "./checkout-days"
import { CheckoutFlow } from "./CheckoutFlow"
import { RENEW_MS } from "./use-checkout-holds"
import type { Pass } from "@/lib/admin/types"
import type { BeginResult, FinishResult, RenewalPrefill } from "./checkout-submit"
import type { CheckoutFields } from "./checkout-state"

// Stripe.js never loads in a test: the card form is a button that says the card was saved.
vi.mock("./StripeCard", () => ({
  StripeCard: ({ clientSecret, onComplete }: { clientSecret: string; onComplete: () => void }) => (
    <button type="button" data-secret={clientSecret} onClick={onComplete}>
      Stripe card saved
    </button>
  ),
}))

// jsdom has none of these; the Radix select reads them.
beforeAll(() => {
  Element.prototype.hasPointerCapture = () => false
  Element.prototype.releasePointerCapture = () => {}
  Element.prototype.scrollIntoView = () => {}
})

beforeEach(() => sessionStorage.clear())

const answers: Partial<CheckoutFields> = {
  address: FIXTURE_HOME.label,
  place: FIXTURE_HOME,
  town: "Erie",
  access: "yes",
  accessNote: "Gate code 4471, controller in the garage.",
  today: "2027-04-14",
  zones: 8,
  firstName: "Andrea",
  lastName: "Dalton",
  email: "andrea.dalton@example.com",
  phone: "(970) 555-0123",
}

// April 14: the turn-on opens tomorrow, so it is booked on a day AND a time; the blowout is months away and holds only its preference
const DAYS = withChoice([], fixtureOffers(2027, ["turn-on"])["turn-on"]![0]!, "turn-on", "10:00")
const continueButton = () => screen.getByRole("button", { name: "Continue" })
const progress = () => document.querySelector('[role="progressbar"]') as HTMLElement
const live = () => document.querySelector('[aria-live="polite"]') as HTMLElement
const section = () => document.querySelector("section") as HTMLElement

/** Stubs matchMedia so the reduced-motion query answers `reduce`. */
function stubMotion(reduce: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({ matches: reduce && query.includes("reduce"), media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
  )
}

describe("CheckoutFlow", () => {
  it("opens on the address question with Continue enabled", () => {
    render(<CheckoutFlow season={2027} />)
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Where is the yard?")
    expect(continueButton()).toBeEnabled()
    expect(screen.getByRole("progressbar", { name: "Checkout progress" })).toHaveAttribute("aria-valuenow", "1")
    expect(live()).toHaveTextContent("Step 1 of 7, Where is the yard?")
    expect(screen.queryByRole("button", { name: "Back" })).not.toBeInTheDocument()
    expect(screen.getByLabelText("Street address")).toHaveFocus()
  })

  it("moves on once an address in the six towns is picked from the list", async () => {
    const user = userEvent.setup()
    render(<CheckoutFlow season={2027} />)
    const box = screen.getByRole("combobox", { name: "Street address" })
    await user.type(box, "123 Tr")
    expect(continueButton()).toBeEnabled()
    await user.click(await screen.findByRole("option", { name: /123 Trailhead Way/ }))
    expect(box).toHaveValue("123 Trailhead Way, Erie, CO 80516")
    expect(continueButton()).toBeEnabled()
    await user.click(screen.getByRole("button", { name: /^Yes/ }))
    expect(screen.getByLabelText("How we get in")).toBeInTheDocument()
    expect(continueButton()).toBeEnabled()
    await user.click(continueButton())
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("How many zones does your system have?")
  })

  it("refuses an address outside the six towns and says so", async () => {
    const user = userEvent.setup()
    render(<CheckoutFlow season={2027} />)
    const box = screen.getByRole("combobox", { name: "Street address" })
    await user.type(box, "1200 Pe")
    await user.click(await screen.findByRole("option", { name: /Boulder/ }))
    expect(screen.getByText(/We don't serve Boulder yet/)).toBeInTheDocument()
    expect(box).toHaveAttribute("aria-invalid", "true")
    expect(continueButton()).toBeEnabled()
    fireEvent.keyDown(box, { key: "Enter" })
    expect(progress()).toHaveAttribute("aria-valuenow", "1")
  })

  it("asks for a pick when Enter comes with only typing, and picks with the arrow keys and Enter while the list is open", async () => {
    const user = userEvent.setup()
    render(<CheckoutFlow season={2027} />)
    const box = screen.getByRole("combobox", { name: "Street address" })
    await user.type(box, "123 Trailhead Way")
    await screen.findByRole("option", { name: /123 Trailhead Way/ })
    fireEvent.keyDown(box, { key: "Escape" })
    expect(box).toHaveAttribute("aria-expanded", "false")
    fireEvent.keyDown(box, { key: "Enter" })
    expect(screen.getByText("Pick your address from the list.")).toBeInTheDocument()
    expect(progress()).toHaveAttribute("aria-valuenow", "1")
    await user.clear(box)
    await user.type(box, "Lowell")
    const options = await screen.findAllByRole("option")
    expect(options).toHaveLength(2)
    await user.keyboard("{ArrowDown}{Enter}")
    expect(box).toHaveValue("7300 Lowell Blvd, Westminster, CO 80030")
    expect(progress()).toHaveAttribute("aria-valuenow", "1")
    expect(screen.getByText(/We don't serve Westminster yet/)).toBeInTheDocument()
  })

  it("advances on Enter when the step is valid and goes back on Back", () => {
    render(<CheckoutFlow season={2027} prefill={answers} />)
    fireEvent.keyDown(screen.getByLabelText("Street address"), { key: "Enter" })
    expect(progress()).toHaveAttribute("aria-valuenow", "2")
    expect(live()).toHaveTextContent("Step 2 of 7, How many zones does your system have?")
    expect(screen.getByText("2 of 7")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "8 zones", pressed: true })).toHaveFocus()
    fireEvent.click(screen.getByRole("button", { name: "Back" }))
    expect(progress()).toHaveAttribute("aria-valuenow", "1")
    expect(live()).toHaveTextContent("Step 1 of 7")
  })

  it("moves with the arrow keys and ignores Enter on an empty step", () => {
    render(<CheckoutFlow season={2027} />)
    fireEvent.keyDown(screen.getByLabelText("Street address"), { key: "Enter" })
    expect(progress()).toHaveAttribute("aria-valuenow", "1")
    fireEvent.keyDown(section(), { key: "ArrowUp" })
    expect(progress()).toHaveAttribute("aria-valuenow", "1")
    render(<CheckoutFlow season={2027} prefill={answers} initialStep={2} />)
    const zones = screen.getByRole("button", { name: "8 zones", pressed: true })
    fireEvent.keyDown(zones, { key: "ArrowDown" })
    expect(screen.getAllByRole("progressbar")[1]).toHaveAttribute("aria-valuenow", "3")
    expect(screen.getAllByRole("heading", { level: 1 })[1]).toHaveTextContent("Add a mid-season inspection?")
    fireEvent.keyDown(screen.getAllByRole("heading", { level: 1 })[1], { key: "ArrowUp" })
    expect(screen.getAllByRole("progressbar")[1]).toHaveAttribute("aria-valuenow", "2")
  })

  it("leaves the arrow keys to a text input and Enter to an unpressed pill", () => {
    render(<CheckoutFlow season={2027} prefill={answers} />)
    const address = screen.getByLabelText("Street address")
    fireEvent.keyDown(address, { key: "ArrowDown" })
    expect(progress()).toHaveAttribute("aria-valuenow", "1")
    fireEvent.keyDown(address, { key: "Enter", isComposing: true })
    expect(progress()).toHaveAttribute("aria-valuenow", "1")
    fireEvent.keyDown(address, { key: "Enter" })
    expect(progress()).toHaveAttribute("aria-valuenow", "2")
    fireEvent.keyDown(screen.getByRole("button", { name: "12 zones", pressed: false }), { key: "Enter" })
    expect(progress()).toHaveAttribute("aria-valuenow", "2")
    fireEvent.keyDown(screen.getByRole("button", { name: "8 zones", pressed: true }), { key: "Enter" })
    expect(progress()).toHaveAttribute("aria-valuenow", "3")
  })

  it("offers the email on a common domain when the typed one is a slip, and takes it on a click", async () => {
    const user = userEvent.setup()
    render(<CheckoutFlow season={2027} prefill={{ ...answers, email: "" }} initialStep={5} />)
    const email = screen.getByLabelText("Email")
    await user.type(email, "andrea@gmail.con")
    await user.click(screen.getByRole("button", { name: "andrea@gmail.com" }))
    expect(email).toHaveValue("andrea@gmail.com")
    expect(screen.queryByText(/Did you mean/)).not.toBeInTheDocument()
  })

  it("offers the July inspection as an add-on, off by default, and prices it for the zones", () => {
    render(<CheckoutFlow season={2027} prefill={answers} initialStep={3} />)
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Add a mid-season inspection?")
    expect(screen.getByRole("button", { name: /No, just the two/, pressed: true })).toHaveFocus()
    expect(continueButton()).toBeEnabled()
    fireEvent.click(screen.getByRole("button", { name: /Yes, add July/ }))
    expect(screen.getByRole("button", { name: /Yes, add July/ })).toHaveTextContent("$145 after the visit")
    fireEvent.click(screen.getByRole("button", { name: "Back" }))
    expect(screen.getByText("$405")).toBeInTheDocument()
    expect(screen.getByText("Turn-on $145 · Inspection $145 · Blowout $115")).toBeInTheDocument()
  })

  it("shows the live price for the chosen zones", () => {
    render(<CheckoutFlow season={2027} prefill={answers} initialStep={2} />)
    expect(screen.getByText("$260")).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "12 zones" }))
    expect(screen.getByText("$340")).toBeInTheDocument()
    expect(screen.getByText("Turn-on $185 · Blowout $155")).toBeInTheDocument()
  })

  it("offers the visit that is open now a calendar with times, the soonest day selected and no time chosen, and the visits months away only a timing", async () => {
    render(<CheckoutFlow season={2027} initialStep={4} prefill={{ address: "9 Elm St", town: "Erie", inspection: true, today: "2027-04-14" }} />)
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Day and time")
    expect(await screen.findAllByRole("grid")).toHaveLength(1)
    const turnOn = screen.getByRole("region", { name: "Your spring turn-on" })
    // the open days, the soonest chosen and in focus
    expect(within(turnOn).getAllByRole("button", { name: /^\w+day, May \d+(, soonest)?$/ })).toHaveLength(3)
    expect(within(turnOn).getByRole("button", { name: "Tuesday, May 4, soonest" })).toHaveAttribute("aria-pressed", "true")
    expect(within(turnOn).getByRole("button", { name: "Tuesday, May 4, soonest" })).toHaveFocus()
    // the customer picks the time: the start times are there, none is chosen for them
    expect(within(turnOn).getAllByRole("radio").length).toBeGreaterThan(3)
    expect(within(turnOn).getAllByRole("radio").every((r) => !(r as HTMLInputElement).checked)).toBe(true)
    // the inspection and the blowout are months away: a timing, never a calendar
    const inspection = screen.getByRole("region", { name: "Your July inspection" })
    expect(within(inspection).getAllByRole("button", { pressed: false }).length + within(inspection).getAllByRole("button", { pressed: true }).length).toBe(3)
    expect(within(screen.getByRole("region", { name: "Your fall blowout" })).getByRole("button", { name: /Our recommended/, pressed: true })).toBeInTheDocument()
    expect(screen.getAllByText("We'll schedule it about two weeks before and tell you the day and time.")).toHaveLength(2)
    expect(screen.queryByText(/the time the day before/)).toBeNull()
    expect(screen.getByText("Change it later from your Trailhead account.")).toBeInTheDocument()
    // Continue with no time tapped says what is missing and stays
    fireEvent.click(continueButton())
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Day and time")
    expect(within(turnOn).getByText("Pick a time.")).toBeInTheDocument()
  })

  it("holds the day and the time picked and carries them to the pass as a chosen time", async () => {
    const onComplete = vi.fn()
    render(<CheckoutFlow season={2027} initialStep={4} prefill={answers} onComplete={onComplete} />)
    await screen.findAllByRole("grid")
    const first = screen.getByRole("button", { name: "Tuesday, May 4, soonest" })
    const third = screen.getByRole("button", { name: "Tuesday, May 25" })
    fireEvent.click(third)
    expect(third).toHaveAttribute("aria-pressed", "true")
    expect(first).toHaveAttribute("aria-pressed", "false")
    fireEvent.click(screen.getByRole("radio", { name: "10:00 am" }))
    fireEvent.keyDown(third, { key: "Enter" })
    expect(progress()).toHaveAttribute("aria-valuenow", "5")
    fireEvent.keyDown(screen.getByLabelText("First name"), { key: "Enter" })
    fireEvent.click(screen.getByRole("button", { name: "Save card and reserve" }))
    expect(onComplete.mock.calls[0][0].visits[0]).toMatchObject({ kind: "turn-on", scheduledOn: "2027-05-25", startTime: "10:00", timeChosen: true })
    expect(onComplete.mock.calls[0][0].visits[1]).not.toHaveProperty("scheduledOn")
    // the next screen says the day AND the time at once, and never that the time comes later
    expect(screen.getByRole("region", { name: "What happens next" })).toHaveTextContent("Tuesday, May 25 at 10:00 am")
    expect(screen.getByRole("region", { name: "What happens next" })).not.toHaveTextContent(/the time the day before/)
  })

  it("asks the server for the days when it is wired, and says Ryan sets a day it has none for", async () => {
    const onOffer = vi.fn().mockResolvedValue({ "turn-on": [], blowout: [{ day: "2027-10-05", personId: "person_truck-1", start: "08:00", window: "8:00 am" }] })
    render(<CheckoutFlow season={2027} initialStep={4} prefill={answers} onOffer={onOffer} />)
    expect(await screen.findByText(/Ryan sets the day and we send it to you/)).toBeInTheDocument()
    expect(onOffer).toHaveBeenCalledWith({ town: "Erie", zones: 8, inspection: false, season: 2027, today: "2027-04-14" })
    expect(screen.queryAllByRole("grid")).toHaveLength(0)
    expect(continueButton()).toBeEnabled()
  })

  it("moves on with no days when the lookup fails, rather than stopping the purchase", async () => {
    render(<CheckoutFlow season={2027} initialStep={4} prefill={answers} onOffer={() => Promise.reject(new Error("down"))} />)
    expect(await screen.findAllByText(/Ryan sets the day and we send it to you/)).toHaveLength(1)
    fireEvent.click(continueButton())
    expect(progress()).toHaveAttribute("aria-valuenow", "5")
  })

  it("ends the contact step with no box: one line above Continue agrees to the Season Pass terms, with no marketing line", () => {
    const onComplete = vi.fn()
    render(<CheckoutFlow season={2027} initialStep={5} prefill={{ ...answers }} onComplete={onComplete} />)
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument()
    expect(screen.getByText(/By continuing, you agree to the/)).toHaveTextContent("By continuing, you agree to the Season Pass terms (opens in a new tab) and the Trailhead terms of service (opens in a new tab).")
    expect(screen.queryByText(/tips and offers/)).not.toBeInTheDocument()
    const links = screen.getAllByRole("link", { name: /terms/ })
    expect(links.map((l) => l.getAttribute("href"))).toEqual(["/terms#season-pass", "/terms"])
    expect(links.every((l) => l.getAttribute("target") === "_blank")).toBe(true)
    const next = continueButton()
    expect(next).toBeEnabled()
    expect(next).not.toHaveAttribute("aria-describedby")
    fireEvent.click(next)
    expect(screen.getByRole("heading", { name: /Save a card for after each visit/ })).toBeInTheDocument()
    expect(screen.queryByText(/By continuing, you agree to the/)).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "Save card and reserve" }))
    expect(onComplete).toHaveBeenCalledTimes(1)
    expect(onComplete.mock.calls[0][0].consent).toMatchObject({ termsVersion: "2026-11", marketingOptIn: false, marketingChannels: [], source: "checkout" })
    expect(onComplete.mock.calls[0][0].consent.termsAcceptedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/)
  })

  it("asks kindly for the contact details it is missing", () => {
    render(<CheckoutFlow season={2027} prefill={{ ...answers, email: "andrea.example.com", phone: "" }} initialStep={5} />)
    expect(continueButton()).toBeEnabled()
    expect(screen.queryByText("That email doesn't look complete.")).not.toBeInTheDocument()
    fireEvent.keyDown(screen.getByLabelText("First name"), { key: "Enter" })
    expect(screen.getByText("That email doesn't look complete.")).toBeInTheDocument()
    expect(screen.getByLabelText("Email")).toHaveAttribute("aria-invalid", "true")
    expect(screen.getByText("We need a ten-digit phone number for the day-of text.")).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "andrea.dalton@example.com" } })
    fireEvent.change(screen.getByLabelText("Phone"), { target: { value: "970-555-0123" } })
    expect(continueButton()).toBeEnabled()
  })

  it("reaches Done and shows the pass card with the chosen name", () => {
    const onComplete = vi.fn()
    render(<CheckoutFlow season={2027} prefill={{ ...answers, days: DAYS }} initialStep={6} onComplete={onComplete} />)
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Save card and reserve" }))
    })
    expect(onComplete).toHaveBeenCalledTimes(1)
    expect(onComplete.mock.calls[0][0]).toMatchObject({ firstName: "Andrea", zones: 8, cardLast4: "4242" })
    expect(onComplete.mock.calls[0][0].consent).toMatchObject({ marketingOptIn: false, marketingChannels: [] })
    expect(screen.getByRole("article", { name: /Season Pass 2027 for Andrea, Erie/ })).toBeInTheDocument()
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Your season is reserved")
    expect(screen.getByRole("region", { name: "What happens next" })).toHaveTextContent(/Tuesday, May 4 at 10:00 am.*Preference: Our recommended, late October.*What you pay/)
    expect(screen.getByText(/We emailed your pass and a link to/)).toHaveTextContent("andrea.dalton@example.com")
    expect(screen.getByRole("button", { name: "Done" })).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Continue" })).not.toBeInTheDocument()
    expect(progress()).toHaveAttribute("aria-valuenow", "7")
  })

  it("treats Done as the end: no Back, no arrow up, so the card is saved once", () => {
    const onComplete = vi.fn()
    render(<CheckoutFlow season={2027} prefill={answers} initialStep={6} onComplete={onComplete} />)
    fireEvent.keyDown(screen.getByRole("button", { name: "Save card and reserve" }), { key: "ArrowDown" })
    expect(progress()).toHaveAttribute("aria-valuenow", "7")
    expect(screen.queryByRole("button", { name: "Back" })).not.toBeInTheDocument()
    fireEvent.keyDown(section(), { key: "ArrowUp" })
    fireEvent.keyDown(section(), { key: "Enter" })
    expect(progress()).toHaveAttribute("aria-valuenow", "7")
    expect(onComplete).toHaveBeenCalledTimes(1)
    expect(screen.getByText("7 of 7")).toHaveAttribute("aria-hidden", "true")
  })

  describe("reveal", () => {
    afterEach(() => {
      vi.unstubAllGlobals()
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      delete (HTMLElement.prototype as any).animate
    })

    it("rises the pass card into view on Done, and holds still under reduced motion", () => {
      const animate = vi.fn<(frames: Keyframe[], options: KeyframeAnimationOptions) => { cancel: () => void }>(() => ({ cancel: vi.fn() }))
      HTMLElement.prototype.animate = animate as unknown as typeof HTMLElement.prototype.animate
      stubMotion(false)
      const { unmount } = render(<CheckoutFlow season={2027} prefill={answers} initialStep={7} />)
      expect(animate).toHaveBeenCalledTimes(1)
      expect(animate.mock.calls[0][1]).toMatchObject({ duration: 600, fill: "backwards" })
      unmount()
      stubMotion(true)
      render(<CheckoutFlow season={2027} prefill={answers} initialStep={7} />)
      expect(animate).toHaveBeenCalledTimes(1)
    })

    it("does not animate the first question on open, only the move to the next one", () => {
      const animate = vi.fn<(frames: Keyframe[], options: KeyframeAnimationOptions) => { cancel: () => void }>(() => ({ cancel: vi.fn() }))
      HTMLElement.prototype.animate = animate as unknown as typeof HTMLElement.prototype.animate
      stubMotion(false)
      render(<CheckoutFlow season={2027} prefill={answers} />)
      expect(animate).not.toHaveBeenCalled()
      fireEvent.keyDown(screen.getByLabelText("Street address"), { key: "Enter" })
      expect(animate).toHaveBeenCalledTimes(1)
      expect(animate.mock.calls[0][1]).toMatchObject({ duration: 300 })
    })
  })
})

describe("CheckoutFlow wired to the server actions", () => {
  const realPass = { id: "p-real", number: "TH-2027-0042", season: 2027, clientId: "c1", firstName: "Andrea", town: "Erie", zones: 8, turnOnPreference: "earlier", blowoutPreference: "recommended", status: "active", visits: [{ kind: "turn-on", window: "May", amount: 145 }, { kind: "blowout", window: "October", amount: 115 }], stripeUrl: "", jobberUrl: "", cardLast4: "4242" } as Pass
  const begun: BeginResult = { ok: true, passId: "p-real", sessionId: "cs_1", clientSecret: "secret_1" }
  const saved: FinishResult = { ok: true, pass: realPass }
  const setup = (over: { begin?: BeginResult; finish?: FinishResult } = {}) => {
    const onBegin = vi.fn(async () => over.begin ?? begun)
    const onFinish = vi.fn(async () => over.finish ?? saved)
    const onComplete = vi.fn()
    render(<CheckoutFlow season={2027} initialStep={5} prefill={answers} stripeKey="pk_test_x" onBegin={onBegin} onFinish={onFinish} onComplete={onComplete} />)
    return { onBegin, onFinish, onComplete }
  }

  it("makes the pending pass when the contact step passes and opens the card step on its session", async () => {
    const { onBegin } = setup()
    fireEvent.click(continueButton())
    await screen.findByRole("heading", { name: /Save a card for after each visit/ })
    expect(onBegin).toHaveBeenCalledTimes(1)
    expect(onBegin.mock.calls[0]).toEqual([expect.objectContaining({ firstName: "Andrea", lastName: "Dalton", email: "andrea.dalton@example.com", town: "Erie", zones: 8, needsCustomerHome: false, accessNote: "Gate code 4471, controller in the garage." }), undefined])
  })
  it("keeps Continue on the contact step and says why when the server refuses", async () => {
    setup({ begin: { ok: false, problem: "email-unreachable", message: "We can't find that email's mail server. Check the spelling." } })
    fireEvent.click(continueButton())
    expect(await screen.findByRole("alert")).toHaveTextContent("mail server")
    expect(screen.getByRole("heading", { name: "Who should we reach?" })).toBeInTheDocument()
  })
  it("opens the card form straight away, then activates the pass on Stripe's completion and shows the real pass", async () => {
    const { onFinish, onComplete } = setup()
    fireEvent.click(continueButton())
    await screen.findByRole("heading", { name: /Save a card for after each visit/ })
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Save card and reserve" })).not.toBeInTheDocument()
    fireEvent.keyDown(section(), { key: "Enter" })
    expect(screen.getByRole("heading", { name: "Save a card for after each visit." })).toBeInTheDocument()
    const card = screen.getByRole("button", { name: "Stripe card saved" })
    expect(card).toHaveAttribute("data-secret", "secret_1")
    fireEvent.click(card)
    await screen.findByRole("heading", { name: "Your season is reserved" })
    expect(onFinish).toHaveBeenCalledWith("p-real", "cs_1", { termsAccepted: true }, "Andrea")
    expect(onComplete).toHaveBeenCalledWith(realPass)
    expect(screen.getByText("TH-2027-0042")).toBeInTheDocument()
  })
  it("sends the terms as agreed when Continue is pressed on the contact step, with no box to tick", async () => {
    const onBegin = vi.fn(async () => begun)
    render(<CheckoutFlow season={2027} initialStep={5} prefill={{ ...answers }} stripeKey="pk_test_x" onBegin={onBegin} onFinish={vi.fn()} />)
    await act(async () => {
      fireEvent.click(continueButton())
    })
    expect(onBegin).toHaveBeenCalledWith(expect.objectContaining({ consent: { termsAccepted: true } }), undefined)
  })
  it("stays on the card step with a message when activation fails", async () => {
    setup({ finish: { ok: false, problem: "unavailable", message: "We couldn't reach the card form just now." } })
    fireEvent.click(continueButton())
    await screen.findByRole("heading", { name: /Save a card for after each visit/ })
    fireEvent.click(screen.getByRole("button", { name: "Stripe card saved" }))
    expect(await screen.findByRole("alert")).toHaveTextContent("couldn't reach the card form")
    expect(screen.queryByRole("heading", { name: "Your season is reserved" })).not.toBeInTheDocument()
  })
})

describe("the days step holds the times tapped", () => {
  const offers = { "turn-on": fixtureOffers(2027, ["turn-on"])["turn-on"]!.map((o) => ({ ...o, times: ["08:00", "10:00"] })) }
  afterEach(() => vi.useRealTimers())

  it("holds a time at once when it is tapped, one hold per visit time, and renews it every four minutes while the step is open", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const onHold = vi.fn().mockResolvedValue(true)
    render(<CheckoutFlow season={2027} initialStep={4} prefill={answers} onOffer={async () => offers} onHold={onHold} />)
    await screen.findAllByRole("grid")
    // nothing is held until a time is tapped: the soonest day is only selected
    expect(onHold).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole("radio", { name: "10:00 am" }))
    await waitFor(() => expect(onHold).toHaveBeenCalledTimes(1))
    const query = onHold.mock.calls[0][0]
    expect(query).toMatchObject({ town: "Erie", zones: 8, season: 2027, days: [{ kind: "turn-on", start: "10:00" }] })
    expect(query.days).toHaveLength(1)
    expect(query.key.length).toBeGreaterThanOrEqual(8)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(RENEW_MS)
    })
    expect(onHold).toHaveBeenCalledTimes(2)
    expect(onHold.mock.calls[1][0].key).toBe(query.key)
    // another time is another call under the same key, which lets go of the first
    fireEvent.click(screen.getByRole("radio", { name: "8:00 am" }))
    await waitFor(() => expect(onHold).toHaveBeenCalledTimes(3))
    expect(onHold.mock.calls[2][0]).toMatchObject({ key: query.key, days: [{ start: "08:00" }] })
  })

  it("says nothing when a hold is refused, and holds nothing without the action (stories)", async () => {
    const onHold = vi.fn().mockRejectedValue(new Error("down"))
    render(<CheckoutFlow season={2027} initialStep={4} prefill={answers} onOffer={async () => offers} onHold={onHold} />)
    await screen.findAllByRole("grid")
    fireEvent.click(screen.getByRole("radio", { name: "10:00 am" }))
    await waitFor(() => expect(onHold).toHaveBeenCalled())
    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
    expect(continueButton()).toBeEnabled()
  })

  it("sends the customer back to the days step to pick again, with the app's own sentence, when the pass finds the time taken", async () => {
    const taken = "That day is not one of the days on offer; pick another."
    const onOffer = vi.fn().mockResolvedValue(offers)
    const onBegin = vi.fn().mockResolvedValue({ ok: false, problem: "slot-taken", message: taken })
    render(<CheckoutFlow season={2027} initialStep={5} prefill={{ ...answers, days: DAYS }} onOffer={onOffer} stripeKey="pk_test_x" onBegin={onBegin} onFinish={vi.fn()} />)
    fireEvent.click(continueButton())
    expect(await screen.findByRole("alert")).toHaveTextContent(taken)
    expect(progress()).toHaveAttribute("aria-valuenow", "4")
    expect(screen.queryByRole("button", { name: "Try again" })).not.toBeInTheDocument()
    await waitFor(() => expect(onOffer).toHaveBeenCalledTimes(1))
  })
})

describe("a renewal on the card on file", () => {
  const renewal: RenewalPrefill = {
    passId: "p-last",
    season: 2028,
    token: "tok",
    firstName: "Andrea",
    email: "andrea.dalton@example.com",
    phone: "(970) 555-0123",
    place: { id: "property-1", label: "5 Pine St, Erie, CO", line1: "5 Pine St", town: "Erie", state: "CO", zip: "" },
    zones: 10,
    inspection: true,
    needsCustomerHome: false,
    accessNote: "Gate 12",
    card: { last4: "4242", expires: "2029-08" },
  }
  const reservedPass = { id: "p-new", number: "TH-2028-0001", season: 2028, clientId: "c1", firstName: "Andrea", town: "Erie", zones: 10, turnOnPreference: "recommended", blowoutPreference: "recommended", status: "active", visits: [{ kind: "turn-on", window: "May", amount: 185 }], stripeUrl: "", jobberUrl: "", cardLast4: "4242" } as Pass

  it("is filled in from the last pass and counts five steps", () => {
    render(<CheckoutFlow season={2028} today="2027-11-02" renewal={renewal} />)
    expect(screen.getByRole("combobox", { name: "Street address" })).toHaveValue("5 Pine St, Erie, CO")
    expect(progress()).toHaveAttribute("aria-valuemax", "5")
    fireEvent.click(continueButton())
    expect(screen.getByRole("button", { name: "10 zones", pressed: true })).toBeInTheDocument()
    fireEvent.click(continueButton())
    expect(screen.getByRole("button", { name: /Yes, add July/ })).toBeInTheDocument()
  })

  it("goes from the days straight to Done: the card on file with a way to change it, the terms line, and Reserve 2028", async () => {
    const onRenew = vi.fn().mockResolvedValue({ ok: true, pass: reservedPass })
    render(<CheckoutFlow season={2028} today="2027-11-02" renewal={renewal} onRenew={onRenew} initialStep={4} />)
    await screen.findAllByRole("grid")
    // November 2: this year's blowout is still open, so it is booked on a day and a time; the turn-on and the inspection are months away
    fireEvent.click(screen.getAllByRole("radio")[0]!)
    expect(screen.getByText(/Card ending 4242 on file,/)).toHaveTextContent("Card ending 4242 on file, change it")
    expect(screen.getByRole("link", { name: /change it/ })).toHaveAttribute("href", "/account/pass")
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument()
    expect(screen.getByText(/By continuing, you agree to the/)).toHaveTextContent(/Season Pass terms.*Trailhead terms of service \(opens in a new tab\)\.$/)
    const reserve = screen.getByRole("button", { name: "Reserve 2028" })
    await act(async () => {
      fireEvent.click(reserve)
    })
    expect(onRenew).toHaveBeenCalledTimes(1)
    const [who, submission] = onRenew.mock.calls[0]!
    expect(who).toEqual({ passId: "p-last", token: "tok" })
    expect(submission).toMatchObject({ zones: 10, inspection: true, email: "andrea.dalton@example.com", town: "Erie" })
    expect(submission.days.map((d: { kind: string }) => d.kind)).toEqual(["blowout"])
    expect(submission.days[0].start).toMatch(/^\d\d:\d\d$/)
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Your season is reserved")
    expect(progress()).toHaveAttribute("aria-valuenow", "5")
  })

  it("says what went wrong and stays on the days when the server will not reserve", async () => {
    const onRenew = vi.fn().mockResolvedValue({ ok: false, problem: "invalid", message: "Your 2028 season is already reserved." })
    render(<CheckoutFlow season={2028} today="2027-11-02" renewal={renewal} onRenew={onRenew} initialStep={4} prefill={{}} />)
    await screen.findAllByRole("grid")
    fireEvent.click(screen.getAllByRole("radio")[0]!)
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Reserve 2028" }))
    })
    expect(screen.getByRole("alert")).toHaveTextContent("Your 2028 season is already reserved.")
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Day and time")
  })

  it("keeps the card step when there is no card on file", () => {
    render(<CheckoutFlow season={2028} today="2027-11-02" renewal={{ ...renewal, card: null }} />)
    expect(progress()).toHaveAttribute("aria-valuemax", "7")
  })
})

describe("the typed address", () => {
  afterEach(() => vi.unstubAllGlobals())
  const heading = () => screen.getByRole("heading", { level: 1 })
  const accessQuestion = () => screen.queryByText(/Can we reach the controller/)
  // The box is the type-ahead: the typed fields open only when a search of five characters finds nothing, with the street filled in.
  const none = async () => []
  const openTyped = async (user: ReturnType<typeof userEvent.setup>, street: string) => {
    await user.type(screen.getByRole("combobox", { name: "Street address" }), street)
    return screen.findByLabelText("City")
  }

  it("opens the three fields from the button, builds the address from them and sends it on as the property", async () => {
    const user = userEvent.setup()
    const onBegin = vi.fn(async (): Promise<BeginResult> => ({ ok: true, passId: "p1", sessionId: "cs_1", clientSecret: "secret" }))
    render(<CheckoutFlow season={2027} prefill={{ ...answers, address: "", place: null, town: null, access: null }} stripeKey="pk_test_x" onBegin={onBegin} onFinish={vi.fn()} places={none} />)
    await openTyped(user, "9 Elm St")
    expect(screen.getByText("We can't find it. Enter it here.")).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Type it instead" })).not.toBeInTheDocument()
    expect(screen.queryByRole("combobox", { name: "Street address" })).not.toBeInTheDocument()
    expect(screen.getByLabelText("Street address")).toHaveFocus()
    expect(accessQuestion()).not.toBeInTheDocument()
    await user.type(screen.getByLabelText("City"), "Erie")
    // The ZIP is required, and it must be five digits before the address counts.
    expect(accessQuestion()).not.toBeInTheDocument()
    const zip = screen.getByLabelText("ZIP")
    await user.type(zip, "805")
    expect(accessQuestion()).not.toBeInTheDocument()
    await user.type(zip, "16")
    expect(accessQuestion()).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: /^Yes/ }))
    await user.click(continueButton())
    expect(heading()).toHaveTextContent("How many zones does your system have?")
    await user.click(continueButton())
    await user.click(continueButton())
    await screen.findAllByRole("grid")
    await user.click(screen.getAllByRole("radio")[0]!)
    await user.click(continueButton())
    expect(heading()).toHaveTextContent("Who should we reach?")
    await act(async () => {
      fireEvent.click(continueButton())
    })
    expect(onBegin).toHaveBeenCalledTimes(1)
    expect(onBegin).toHaveBeenCalledWith(
      expect.objectContaining({
        town: "Erie",
        address: { id: "typed:9 elm st|erie|80516", label: "9 Elm St, Erie, CO 80516", line1: "9 Elm St", town: "Erie", state: "CO", zip: "80516" },
      }),
      undefined,
    )
  })

  it("names each missing field when Continue is pressed too early", async () => {
    const user = userEvent.setup()
    render(<CheckoutFlow season={2027} places={none} />)
    await openTyped(user, "9 Elm")
    await user.clear(screen.getByLabelText("Street address"))
    await user.click(continueButton())
    expect(screen.getByText("We need your street address, with the house number.")).toBeInTheDocument()
    expect(screen.getByText("Add your city.")).toBeInTheDocument()
    expect(screen.getByText("Add your ZIP code.")).toBeInTheDocument()
    expect(screen.queryByText("Pick your address from the list.")).not.toBeInTheDocument()
    expect(screen.getByLabelText("Street address")).toHaveFocus()
  })

  it("shows nothing under the box, decides the area by the ZIP and checks a typed city against it", async () => {
    const user = userEvent.setup()
    render(<CheckoutFlow season={2027} places={none} />)
    expect(screen.queryByText(/We work in Erie/)).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Type it instead" })).not.toBeInTheDocument()
    await openTyped(user, "1200 Pearl St")
    await user.type(screen.getByLabelText("City"), "Boulder")
    await user.type(screen.getByLabelText("ZIP"), "80302")
    expect(await screen.findByText(/We don't serve Boulder yet\. We work in Erie, Longmont/)).toBeInTheDocument()
    // A served ZIP with another city is a quiet line under the city, and Continue does not pass.
    await user.clear(screen.getByLabelText("ZIP"))
    await user.type(screen.getByLabelText("ZIP"), "80516")
    await user.tab()
    expect(await screen.findByText("ZIP 80516 is in Erie.")).toBeInTheDocument()
    expect(screen.queryByText(/We don't serve/)).not.toBeInTheDocument()
    await user.click(continueButton())
    expect(heading()).not.toHaveTextContent("How many zones does your system have?")
  })

  it("opens the fields on its own when nothing is found for five characters, with the street filled in", async () => {
    const user = userEvent.setup()
    const none = vi.fn(async () => [])
    render(<CheckoutFlow season={2027} places={none} />)
    await user.type(screen.getByRole("combobox", { name: "Street address" }), "9 Elm")
    expect(await screen.findByLabelText("City")).toBeInTheDocument()
    expect(screen.getByLabelText("Street address")).toHaveValue("9 Elm")
    expect(screen.getByLabelText("Street address")).toHaveFocus()
  })

  it("completes a suggestion without a zip from the details call, keeping the pick meanwhile, and keeps it as is when the call fails", async () => {
    const user = userEvent.setup()
    const partial = { id: "ChIJa", label: "9 Elm St, Erie, CO, USA", line1: "9 Elm St", town: "Erie", state: "CO", zip: "" }
    const full = { ...partial, label: "9 Elm St, Erie, CO 80516", zip: "80516" }
    // The details answer is held back, so the pick can be seen landing before it.
    let answer: (response: Response) => void = () => {}
    const fetchFn = vi.fn(() => new Promise<Response>((resolve) => { answer = resolve }))
    vi.stubGlobal("fetch", fetchFn)
    const places = async () => [partial]
    const { unmount } = render(<CheckoutFlow season={2027} places={places} />)
    const box = screen.getByRole("combobox", { name: "Street address" })
    await user.type(box, "9 Elm")
    await user.click(await screen.findByRole("option", { name: /9 Elm St/ }))
    expect(box).toHaveValue("9 Elm St, Erie, CO, USA")
    expect(accessQuestion()).toBeInTheDocument()
    expect(fetchFn).toHaveBeenCalledWith("/api/places?id=ChIJa", { signal: undefined })
    await act(async () => {
      answer(new Response(JSON.stringify(full), { status: 200, headers: { "Content-Type": "application/json" } }))
    })
    expect(await screen.findByDisplayValue("9 Elm St, Erie, CO 80516")).toBe(box)
    unmount()

    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 404 })))
    render(<CheckoutFlow season={2027} places={places} />)
    const again = screen.getByRole("combobox", { name: "Street address" })
    await user.type(again, "9 Elm")
    await user.click(await screen.findByRole("option", { name: /9 Elm St/ }))
    await act(async () => {})
    expect(again).toHaveValue("9 Elm St, Erie, CO, USA")
    expect(accessQuestion()).toBeInTheDocument()
  })
})
