import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fn, within } from "storybook/test"
import { pickDay, pickTime } from "@/components/blocks/day-calendar-kit"
import { savePassImage } from "@/lib/pass-card-image"
import { typedPlace } from "@/lib/places"
import { FIXTURE_HOME } from "@/lib/places/fixture"
import { CheckoutFlow } from "./CheckoutFlow"
import { fixtureOffers, withChoice } from "./checkout-days"
import type { CheckoutFields } from "./checkout-state"

// The step stories open on one step with the earlier answers prefilled;
// Walkthrough answers every question from the first screen, including the
// consent boxes, and lands on the pass card. The days step asks the visit that is open now for a day AND a time (a calendar, the soonest day selected, the time the customer's tap)
// and the visits months away only for a timing; it needs nothing prefilled but today (April 14, 2027).
// April 14: the turn-on opens tomorrow, so it is booked on a day AND a time; the blowout is months away and holds only its preference
const DAYS = withChoice([], fixtureOffers(2027, ["turn-on"])["turn-on"]![0]!, "turn-on", "10:00")
const answers: Partial<CheckoutFields> = {
  address: FIXTURE_HOME.label,
  place: FIXTURE_HOME,
  town: "Erie",
  access: "yes",
  accessNote: "Gate code 4471, controller in the garage.",
  today: "2027-04-14",
  zones: 8,
  inspection: false,
  turnOnPreference: "earlier",
  blowoutPreference: "recommended",
  firstName: "Andrea",
  lastName: "Dalton",
  email: "andrea.dalton@example.com",
  phone: "(970) 555-0123",
}

const meta = {
  title: "Screens/Checkout",
  // Legacy (Dec 1 2026): the website's Season Pass entry lands in the booking form's pass path, so these are kept for their tests and hidden from the sidebar.
  tags: ["!dev", "!autodocs"],
  component: CheckoutFlow,
  parameters: { layout: "fullscreen" },
  args: { season: 2027 },
} satisfies Meta<typeof CheckoutFlow>
export default meta
type Story = StoryObj<typeof meta>

// A story that plays a whole path is two: the visible one opens still on its first step; its hidden twin (`!dev`, `!autodocs`: not in the sidebar, still run by `test:stories`) holds the play.
const HIDDEN = ["!dev", "!autodocs"]

/** One box; type "123" to see the fixture's matches. */
export const Address: Story = {
  globals: { viewport: { value: "wide", isRotated: false } },
}

/** The typed fallback, after a search found nothing ("We can't find it. Enter it here."): street, city and a required ZIP; filled in, the access question follows. */
export const AddressTyped: Story = {
  globals: { viewport: { value: "wide", isRotated: false } },
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(await canvas.findByRole("combobox", { name: "Street address" }), "9 Elm St")
    await expect(await canvas.findByText("We can't find it. Enter it here.")).toBeInTheDocument()
    await userEvent.type(await canvas.findByLabelText("City"), "Erie")
    await userEvent.type(canvas.getByLabelText("ZIP"), "80516")
    await expect(await canvas.findByText(/Can we reach the controller/)).toBeInTheDocument()
  },
}

/** The typed fields at 375px, opened on a typed address the customer came back to. */
export const PhoneAddressTyped: Story = {
  args: { prefill: { address: "9 Elm St", place: typedPlace("9 Elm St", "Erie", "80516"), town: "Erie" } },
  globals: { viewport: { value: "phone", isRotated: false } },
}

/** Bought in August: the turn-on has passed, the pass is the blowout, and the zones step says so. */
export const MidSeason: Story = {
  args: { initialStep: 2, prefill: answers, today: "2027-08-10" },
  globals: { viewport: { value: "wide", isRotated: false } },
}

/** A Boulder address picked: the out-of-area line; Continue stays on the step. */
export const AddressOutOfArea: Story = {
  globals: { viewport: { value: "wide", isRotated: false } },
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(await canvas.findByRole("combobox", { name: "Street address" }), "1200 Pe")
    await userEvent.click(await canvas.findByRole("option", { name: /Boulder/ }))
    await expect(await canvas.findByText(/We don't serve Boulder yet/)).toBeInTheDocument()
    await userEvent.click(canvas.getByRole("button", { name: "Continue" }))
    await expect(canvas.getByRole("heading", { level: 1 })).toHaveTextContent("Where is the yard?")
  },
}

export const Zones: Story = {
  args: { initialStep: 2, prefill: answers },
  globals: { viewport: { value: "wide", isRotated: false } },
}

/** The July add-on, off unless the customer adds it. */
export const Inspection: Story = {
  args: { initialStep: 3, prefill: answers },
  globals: { viewport: { value: "wide", isRotated: false } },
}

/** April 14: the turn-on opens tomorrow, so it asks a day AND a time (the soonest day selected, the time left to tap); the July inspection and the fall blowout are months away and ask only a timing. */
export const Days: Story = {
  args: { initialStep: 4, prefill: { ...answers, inspection: true } },
  globals: { viewport: { value: "wide", isRotated: false } },
  play: async ({ canvas }) => {
    await expect(await canvas.findAllByRole("grid")).toHaveLength(1)
    await expect(canvas.getAllByRole("button", { name: /, soonest$/ })).toHaveLength(1)
    await expect(canvas.getAllByRole("radio").length).toBeGreaterThan(3)
    await expect(canvas.getAllByText("We'll schedule it about two weeks before and tell you the day and time.")).toHaveLength(2)
    await expect(canvas.getByText("Change it later from your Trailhead account.")).toBeInTheDocument()
  },
}

/** A renewal: filled in from the last pass, no contact or card step, the card on file named under the days and the terms line above Reserve (no box). */
export const Renewal: Story = {
  args: {
    season: 2028,
    today: "2027-11-02",
    initialStep: 4,
    renewal: { passId: "p-last", season: 2028, firstName: "Andrea", lastName: "Dalton", email: "andrea.dalton@example.com", phone: "(970) 555-0123", place: { id: "property-1", label: "123 Trailhead Way, Erie, CO", line1: "123 Trailhead Way", town: "Erie", state: "CO", zip: "80516" }, zones: 8, inspection: false, needsCustomerHome: false, accessNote: "", card: { last4: "4242", expires: "2029-08" } },
  },
  globals: { viewport: { value: "wide", isRotated: false } },
  play: async ({ canvas }) => {
    await expect(await canvas.findByText(/Card ending 4242 on file,/)).toBeInTheDocument()
    await expect(canvas.getByRole("button", { name: "Reserve 2028" })).toBeInTheDocument()
    await expect(canvas.getByText(/By continuing, you agree to the/)).toBeInTheDocument()
    await expect(canvas.queryByRole("checkbox")).toBeNull()
  },
}

export const Contact: Story = {
  args: { initialStep: 5, prefill: { ...answers, firstName: "", lastName: "", email: "", phone: "" } },
  globals: { viewport: { value: "wide", isRotated: false } },
}

/** Continue pressed with nothing typed: every problem under its field, in its own words, and focus on the first. No summary box. */
export const ContactErrors: Story = {
  args: { initialStep: 5, prefill: { ...answers, firstName: "", lastName: "", email: "", phone: "" } },
  globals: { viewport: { value: "wide", isRotated: false } },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Continue" }))
    await expect(await canvas.findByText("Add your last name.")).toBeInTheDocument()
    await expect(canvas.queryByText(/Check these before you continue/)).toBeNull()
    await expect(canvas.getByLabelText("First name")).toHaveFocus()
  },
}

/** The card step opens straight into the order summary and the form (the terms were accepted on the contact step). */
export const Card: Story = {
  args: { initialStep: 6, prefill: { ...answers } },
  globals: { viewport: { value: "wide", isRotated: false } },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Season total")).toBeInTheDocument()
    await expect(canvas.queryByRole("checkbox")).toBeNull()
  },
}

/** The contact step filled in: no checkbox; one quiet line above the buttons, and pressing Continue agrees to the Season Pass terms (Nov 25 2026, kept Nov 30 2026). */
export const ContactTermsLine: Story = {
  args: { initialStep: 5, prefill: answers },
  globals: { viewport: { value: "wide", isRotated: false } },
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.queryByRole("checkbox")).toBeNull()
    await expect(canvas.getByText(/By continuing, you agree to the/)).toHaveTextContent(/Season Pass terms.*Trailhead terms of service \(opens in a new tab\)\.$/)
    await expect(canvas.queryByText(/tips and offers/)).toBeNull()
    await userEvent.click(canvas.getByRole("button", { name: "Continue" }))
    await expect(await canvas.findByText("Season total")).toBeInTheDocument()
  },
}

/** The server refused the contact step: the message sits under the answers and the step stays. */
export const ContactRefused: Story = {
  args: {
    initialStep: 5,
    prefill: { ...answers },
    stripeKey: "pk_test_story",
    onBegin: fn(async () => ({ ok: false as const, problem: "email-unreachable" as const, message: "We can't find that email's mail server. Check the spelling." })),
    onFinish: fn(),
  },
  globals: { viewport: { value: "wide", isRotated: false } },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Continue" }))
    await expect(await canvas.findByRole("alert")).toHaveTextContent("mail server")
  },
}

/** The pass the customer is buying, above the card form: each visit with its price, the total, and "$0 today". */
export const CardSummary: Story = {
  args: { initialStep: 6, prefill: { ...answers, inspection: true } },
  globals: { viewport: { value: "wide", isRotated: false } },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("$0 today. We charge the card after each visit.")).toBeInTheDocument()
    await expect(canvas.getByText("Season total")).toBeInTheDocument()
  },
}

/** Activation failed after the card was saved (no secret, so no Stripe.js loads in the story): the message, a Try again that re-runs it, and Back. */
export const CardFailed: Story = {
  args: {
    initialStep: 6,
    prefill: { ...answers, passId: "p-story", failure: "We couldn't reach the card form just now. Nothing was charged. Please try again.", retry: "finish" },
    stripeKey: "pk_test_story",
    onBegin: fn(),
    onFinish: fn(),
  },
  globals: { viewport: { value: "wide", isRotated: false } },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("button", { name: "Try again" })).toBeInTheDocument()
    await expect(canvas.getByRole("button", { name: "Back" })).toBeInTheDocument()
  },
}

/** The browser kept a pass the server has since swept: the checkout restarts at contact with one line saying why. */
export const RestoredExpired: Story = {
  args: { initialStep: 5, prefill: { ...answers, passId: "p-new", notice: "Your saved checkout timed out, so we started it fresh. Check your details and continue." } },
  globals: { viewport: { value: "wide", isRotated: false } },
  play: async ({ canvas }) => {
    await expect(await canvas.findByText(/timed out, so we started it fresh/)).toBeInTheDocument()
  },
}

export const Done: Story = {
  args: { initialStep: 7, prefill: { ...answers, days: DAYS, cardSaved: true }, onSaveImage: savePassImage },
  globals: { viewport: { value: "wide", isRotated: false } },
}

/** Every question answered from the first screen through to the pass card. */
export const Walkthrough: Story = {
  args: { onComplete: fn(), today: "2027-04-14" },
  globals: { viewport: { value: "wide", isRotated: false } },
}
export const WalkthroughTest: Story = {
  name: "Walkthrough (test)", tags: HIDDEN,
  args: { onComplete: fn(), today: "2027-04-14" },
  globals: { viewport: { value: "wide", isRotated: false } },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.type(await canvas.findByRole("combobox", { name: "Street address" }), "123 Tr")
    await userEvent.click(await canvas.findByRole("option", { name: /123 Trailhead Way/ }))
    await userEvent.click(await canvas.findByRole("button", { name: /^Yes/ }))
    await userEvent.click(canvas.getByRole("button", { name: "Continue" }))

    await userEvent.click(await canvas.findByRole("button", { name: "8 zones" }))
    await expect(canvas.getByText("$260")).toBeInTheDocument()
    await userEvent.click(canvas.getByRole("button", { name: "Continue" }))

    await userEvent.click(await canvas.findByRole("button", { name: /Yes, add July/ }))
    await userEvent.click(canvas.getByRole("button", { name: "Continue" }))

    await canvas.findAllByRole("grid")
    await expect(canvas.getAllByRole("button", { name: /, soonest$/ })[0]).toHaveAttribute("aria-pressed", "true")
    // the turn-on: a day and a time; the July inspection and the fall blowout: a timing only
    const turnOn = within(canvas.getByRole("region", { name: "Your spring turn-on" }))
    await pickDay(turnOn, userEvent, "2027-05-25")
    await pickTime(turnOn, userEvent, "10:00")
    await userEvent.click(within(canvas.getByRole("region", { name: "Your fall blowout" })).getByRole("button", { name: /Late season/ }))
    await userEvent.click(canvas.getByRole("button", { name: "Continue" }))

    await userEvent.type(await canvas.findByLabelText("First name"), "Andrea")
    await userEvent.type(canvas.getByLabelText("Last name"), "Dalton")
    await userEvent.type(canvas.getByLabelText("Email"), "andrea.dalton@example.com")
    await userEvent.type(canvas.getByLabelText("Phone"), "9705550123")
    await userEvent.click(canvas.getByRole("button", { name: "Continue" }))

    await userEvent.click(await canvas.findByRole("button", { name: "Save card and reserve" }))
    await expect(await canvas.findByRole("article", { name: /Season Pass 2027 for Andrea, Erie/ })).toBeInTheDocument()
    await expect(args.onComplete).toHaveBeenCalledTimes(1)
  },
}

export const Phone: Story = {
  args: { initialStep: 2, prefill: answers },
  globals: { viewport: { value: "phone", isRotated: false } },
}

export const PhoneDays: Story = {
  args: { initialStep: 4, prefill: { ...answers, inspection: true } },
  globals: { viewport: { value: "phone", isRotated: false } },
}

/** Contact with every error showing at 375px, each under its own field: the sticky bar keeps Continue on screen. */
export const PhoneContactErrors: Story = {
  args: { initialStep: 5, prefill: { ...answers, firstName: "", lastName: "", email: "", phone: "" } },
  globals: { viewport: { value: "phone", isRotated: false } },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Continue" }))
    await expect(await canvas.findByText("Add your last name.")).toBeInTheDocument()
    await expect(canvas.queryByRole("alert")).toBeNull()
    await expect(canvas.getByRole("button", { name: "Continue" })).toBeVisible()
  },
}

/** The card step at 375px: the summary and Back with room for Stripe's form under it. */
export const PhoneCard: Story = {
  args: { initialStep: 6, prefill: { ...answers, inspection: true } },
  globals: { viewport: { value: "phone", isRotated: false } },
}

export const PhoneDone: Story = {
  args: { initialStep: 7, prefill: { ...answers, days: DAYS, cardSaved: true }, onSaveImage: savePassImage },
  globals: { viewport: { value: "phone", isRotated: false } },
}
