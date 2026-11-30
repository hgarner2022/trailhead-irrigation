import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, within } from "storybook/test"
import { FIXTURE_HOME } from "@/lib/places/fixture"
import type { CheckoutState } from "@/app/(checkout)/season-pass/checkout/_screens/checkout-state"
import { BookingForm, type BookingFormProps } from "./BookingForm"

// The Season Pass path of the booking form, over fixtures at 375 (Phone) and 1280 (Laptop); nothing is sent. The pass holds the checkout's visits (`passKindsOn`, journeys audit finding 5, owner's decision
// Nov 30 2026): the turn-on and the blowout still ahead this season, the July inspection when added, all of next season's from November 1; a pass bought mid-season drops the turn-on that is past and adds no
// next-spring visit. A visit whose window is open now or opens within a month takes a calendar DAY only, as the checkout asks ("We'll send you the time the day before.", the contact step not yet reached); every other visit takes Our
// recommended, Early season or Late season by name and is scheduled about two weeks before. Each visit shows what it costs and the season total follows, as in the checkout. No opening day is shown. One
// purchase per story: January (two preferences), April (the turn-on's day, the blowout a preference), July (the blowout alone, a preference, and the July add-on), October (the blowout's day alone),
// November 20 (next season).
const phone = { globals: { viewport: { value: "phone", isRotated: false } } } as const
const laptop = { globals: { viewport: { value: "laptop", isRotated: false } } } as const

const home: Partial<CheckoutState> = { address: FIXTURE_HOME.label, place: FIXTURE_HOME, town: "Erie" }
const person: Partial<CheckoutState> = { firstName: "Andrea", lastName: "Dalton", email: "andrea@example.org", phone: "(970) 555-0188" }
const full: Partial<CheckoutState> = { ...home, access: "yes", accessNote: "", zones: 8, ...person }
const SAVED = { card: "saved" } as const
const TODAY = { january: "2027-01-12", april: "2027-04-14", july: "2027-07-14", october: "2027-10-12", november: "2027-11-20" } as const

const meta = {
  title: "Customer/Booking form, Season Pass",
  component: BookingForm,
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "The Season Pass path of the booking form, not an order: nothing is charged at sign-up. It holds the same visits the checkout sells on the day (mid-season the turn-on that is past is left out) with the July add-on and the season total. The pass card opens in place and holds the zones with each visit's price and \"We schedule your visits every season, so you never have to remember.\" A visit that is open now or within a month is booked with a calendar day (the time is texted the day before); every other visit, next season's included, takes Our recommended, Early season or Late season, and \"We'll schedule it about two weeks before and tell you the day.\" The preference is kept for every season. Then contact, the card (required, charged after each visit), review (\"Reserve my Season Pass\") and the reserved card with every visit. No opening day is shown. Nothing is sent.",
      },
    },
  },
} satisfies Meta<typeof BookingForm>
export default meta
type Story = StoryObj<typeof meta>

const HIDDEN = ["!dev", "!autodocs"]
type Args = Partial<BookingFormProps>
const on = (args: Args, name: string, extra: Partial<Story> = {}): { phone: Story; laptop: Story } => ({
  phone: { ...phone, name: `${name}, phone`, args, ...extra },
  laptop: { ...laptop, name: `${name}, laptop`, args, ...extra },
})
const at = (month: keyof typeof TODAY, initial: NonNullable<Args["initial"]>): Args => ({ today: TODAY[month], initial: { service: "season-pass", fields: full, ...initial } })
// May 4 is a Tuesday inside the turn-on's window; October 14 is inside the blowout's.
const picked = { "turn-on": { day: "2027-05-04", start: "10:30" } }

/** 1. The pass card in April, chosen and open: the visits it holds, each with what it costs from (no zones; those are on Details), the one line about every season on the card, and no opening day or "Opens". */
const servicesApril = on(at("april", { step: "service" }), "April, service", {
  play: async ({ canvas }) => {
    const card = canvas.getByRole("region", { name: /Season Pass 2027/ })
    await expect(within(card).getByText("Spring turn-on")).toBeInTheDocument()
    await expect(within(card).getByText("Fall blowout")).toBeInTheDocument()
    await expect(within(card).getByText("From $145")).toBeInTheDocument()
    await expect(canvas.getByText("We schedule your visits every season, so you never have to remember.")).toBeInTheDocument()
    await expect(canvas.queryByText(/Opens|Apr 25|Auto-renews|What happens for you|Zones/)).toBeNull()
    await expect(canvas.queryByRole("switch")).toBeNull()
  },
})
export const AprilServicesPhone = servicesApril.phone
export const AprilServicesLaptop = servicesApril.laptop
/** The pass's Details: the zones, what each visit costs at them and the season total, as the checkout shows it; the July add-on is offered while July is ahead. Nothing is charged at sign-up. */
const detailsApril = on(at("april", { step: "details" }), "April, details", {
  play: async ({ canvas }) => {
    await expect(canvas.getByText("$145")).toBeInTheDocument()
    await expect(canvas.getByText("$115")).toBeInTheDocument()
    await expect(canvas.getByText("Season total")).toBeInTheDocument()
    await expect(canvas.getByText("$260")).toBeInTheDocument()
    await expect(canvas.getByRole("button", { name: /^Yes, add July/ })).toBeInTheDocument()
    await expect(canvas.queryByRole("switch")).toBeNull()
  },
})
export const AprilDetailsPhone = detailsApril.phone
export const AprilDetailsLaptop = detailsApril.laptop
/** January: both visits are months away, so both take a preference. */
const servicesJanuary = on(at("january", { step: "service" }), "January, service")
export const JanuaryServicesPhone = servicesJanuary.phone
export const JanuaryServicesLaptop = servicesJanuary.laptop
/** July: the turn-on's window has closed, so the pass holds this season's blowout alone, as the checkout sells it; no next-spring turn-on is added. */
const servicesJuly = on(at("july", { step: "service" }), "July, service", {
  play: async ({ canvas }) => {
    const card = canvas.getByRole("region", { name: /Season Pass 2027/ })
    await expect(within(card).getByText("Fall blowout")).toBeInTheDocument()
    await expect(within(card).queryByText(/Spring turn-on/)).toBeNull()
  },
})
export const JulyServicesPhone = servicesJuly.phone
export const JulyServicesLaptop = servicesJuly.laptop
/** July's Details: the checkout's line that the turn-on has passed, the blowout's price and the total, and the July add-on, which adds the inspection to the visits and the total. */
const detailsJuly = on(at("july", { step: "details" }), "July, details and the July add-on", {
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByText("The spring turn-on has passed for this year. Your pass covers the visits still ahead.")).toBeInTheDocument()
    await expect(canvas.queryByText("Spring turn-on")).toBeNull()
    await userEvent.click(canvas.getByRole("button", { name: /^Yes, add July/ }))
    await expect(await canvas.findByText("Mid-season inspection", { selector: "[data-slot=booking-price] *" })).toBeInTheDocument()
  },
})
export const JulyDetailsPhone = detailsJuly.phone
export const JulyDetailsLaptop = detailsJuly.laptop
/** November 20, after the last window closed: the pass is next season's and both visits are months away. */
const servicesNovember = on(at("november", { step: "service" }), "November, service", {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: /^Season Pass 2028/ })).toBeInTheDocument()
  },
})
export const NovemberServicesPhone = servicesNovember.phone
export const NovemberServicesLaptop = servicesNovember.laptop

/** 2. April, the turn-on now: a calendar DAY for the visit that is open, no time, as the checkout asks (the blowout is not asked a day). Today is April 14 and the window opens April 15, so the calendar opens on April with that day the soonest, chosen. */
const dayApril = on(at("april", { step: "day" }), "April, day", {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { name: "Spring turn-on" })).toBeInTheDocument()
    await expect(canvas.queryByRole("heading", { name: "Fall blowout" })).toBeNull()
    await expect(canvas.getByText("April 2027")).toBeInTheDocument()
    await expect(canvas.getByRole("button", { name: /Thursday, April 15, soonest/ })).toHaveAttribute("aria-pressed", "true")
    await expect(canvas.queryAllByRole("radio", { name: /\d:\d\d [ap]m/ })).toHaveLength(0)
    await expect(canvas.getByText("We'll send you the time the day before.")).toBeInTheDocument()
    await expect(canvas.getByRole("button", { name: "Continue" })).toBeEnabled()
  },
})
export const AprilDayPhone = dayApril.phone
export const AprilDayLaptop = dayApril.laptop
/** October: the blowout is open now and runs to November 15, so its calendar spans two months. */
const dayOctober = on(at("october", { step: "day" }), "October, day", {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { name: "Fall blowout" })).toBeInTheDocument()
    await expect(canvas.getByText("October 2027")).toBeInTheDocument()
    await expect(canvas.getByRole("button", { name: "Next month" })).toBeEnabled()
  },
})
export const OctoberDayPhone = dayOctober.phone
export const OctoberDayLaptop = dayOctober.laptop

/** 3. The preference step: the visit by name, Our recommended pressed, Early season and Late season, each with its month under it in the account's own words, and when it is scheduled. April asks the blowout only. */
const prefApril = on(at("april", { step: "preference", picks: picked }), "April, preference", {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { level: 1, name: "Fall blowout" })).toBeInTheDocument()
    await expect(canvas.getByRole("button", { name: /^Our recommended/ })).toHaveAttribute("aria-pressed", "true")
    await expect(canvas.getByRole("button", { name: /^Early season/ })).toHaveAttribute("aria-pressed", "false")
    await expect(canvas.getByRole("button", { name: /^Late season/ })).toHaveAttribute("aria-pressed", "false")
    await expect(canvas.getByText("We'll schedule it about two weeks before and tell you the day.")).toBeInTheDocument()
    await expect(canvas.getByRole("button", { name: /Early October$/ })).toBeInTheDocument()
    await expect(canvas.getByRole("button", { name: /Mid October$/ })).toBeInTheDocument()
    await expect(canvas.getByRole("button", { name: /Late October$/ })).toBeInTheDocument()
    await expect(canvas.queryByText(/freeze/)).toBeNull()
  },
})
export const AprilPreferencePhone = prefApril.phone
export const AprilPreferenceLaptop = prefApril.laptop
/** January asks both visits. */
const prefJanuary = on(at("january", { step: "preference" }), "January, preference", {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { level: 1, name: "Preferences" })).toBeInTheDocument()
    await expect(canvas.getByRole("heading", { name: "Spring turn-on" })).toBeInTheDocument()
    await expect(canvas.getByRole("heading", { name: "Fall blowout" })).toBeInTheDocument()
  },
})
export const JanuaryPreferencePhone = prefJanuary.phone
export const JanuaryPreferenceLaptop = prefJanuary.laptop
/** July asks the blowout alone: there is no next-spring turn-on on a mid-season pass. */
const prefJuly = on(at("july", { step: "preference" }), "July, preference", {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { level: 1, name: "Fall blowout" })).toBeInTheDocument()
    await expect(canvas.queryByRole("heading", { name: /Spring turn-on/ })).toBeNull()
  },
})
export const JulyPreferencePhone = prefJuly.phone
export const JulyPreferenceLaptop = prefJuly.laptop
const prefNovember = on(at("november", { step: "preference" }), "November, preference")
export const NovemberPreferencePhone = prefNovember.phone
export const NovemberPreferenceLaptop = prefNovember.laptop

/** 3b. Contact for a pass: no checkbox; the checkout's one line above the buttons, the Season Pass terms and the terms of service, with no marketing line (Nov 25 2026, kept Nov 30 2026). */
const contactPass = on(at("april", { step: "contact", picks: picked, fields: { ...full } }), "April, contact", {
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.queryByRole("checkbox")).toBeNull()
    await expect(canvas.getByText(/By continuing, you agree/)).toHaveTextContent(/Season Pass terms.*Trailhead terms of service \(opens in a new tab\)\.$/)
    await expect(canvas.queryByText(/tips and offers/)).toBeNull()
    await userEvent.click(canvas.getByRole("button", { name: "Continue" }))
    await expect(await canvas.findByText("Charged after each visit.")).toBeInTheDocument()
  },
})
export const AprilContactPhone = contactPass.phone
export const AprilContactLaptop = contactPass.laptop

/** 4. The card for a pass: required, because the pass is billed after each visit, so there is no "Not now". */
const cardPass = on(at("april", { step: "card", picks: picked }), "April, card", {
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Charged after each visit.")).toBeInTheDocument()
    await expect(canvas.queryByRole("button", { name: "Not now" })).toBeNull()
  },
})
export const AprilCardPhone = cardPass.phone
export const AprilCardLaptop = cardPass.laptop

/** 5. Review: one row per visit, the day or the preference by name, and what each costs, then the season total as the checkout shows it; the one line about every season. */
const confirmApril = on(at("april", { step: "confirm", picks: picked, prefs: { blowout: "earlier" }, ...SAVED }), "April, review", {
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Preference: Early season, early October")).toBeInTheDocument()
    await expect(canvas.getByText("Tuesday, May 4")).toBeInTheDocument()
    await expect(canvas.queryByText(/10:30 am/)).toBeNull()
    await expect(canvas.getByText("$145")).toBeInTheDocument()
    await expect(canvas.getByText("$115")).toBeInTheDocument()
    await expect(canvas.getByText("Season total")).toBeInTheDocument()
    await expect(canvas.getByText("$260")).toBeInTheDocument()
    await expect(canvas.getByText(/We schedule your visits every season/)).toBeInTheDocument()
    await expect(canvas.getByRole("button", { name: "Reserve my Season Pass" })).toBeEnabled()
    await expect(canvas.getByText("Visa ending 4242")).toBeInTheDocument()
    await expect(canvas.queryByText(/Next season:|Renews|Auto-renews|Pay now|charged after/i)).toBeNull()
  },
})
export const AprilConfirmPhone = confirmApril.phone
export const AprilConfirmLaptop = confirmApril.laptop
const confirmJanuary = on(at("january", { step: "confirm", prefs: { "turn-on": "earlier", blowout: "later" }, ...SAVED }), "January, review")
export const JanuaryConfirmPhone = confirmJanuary.phone
export const JanuaryConfirmLaptop = confirmJanuary.laptop
/** November 20: the pass starts next season, so the review names the season. */
const confirmNovember = on(at("november", { step: "confirm", ...SAVED }), "November, review", {
  play: async ({ canvas }) => {
    await expect(canvas.getByText("2028")).toBeInTheDocument()
  },
})
export const NovemberConfirmPhone = confirmNovember.phone
export const NovemberConfirmLaptop = confirmNovember.laptop
/** October: the blowout alone, with its day, and the season total; no next-spring turn-on. */
const confirmOctober = on(at("october", { step: "confirm", picks: { blowout: { day: "2027-10-14", start: "09:00" } }, ...SAVED }), "October, review", {
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Thursday, October 14")).toBeInTheDocument()
    await expect(canvas.queryByText(/Spring turn-on/)).toBeNull()
    await expect(canvas.getByText("Season total")).toBeInTheDocument()
  },
})
export const OctoberConfirmPhone = confirmOctober.phone
export const OctoberConfirmLaptop = confirmOctober.laptop

/** 6. Reserved: the clean wallet card with nothing over the art, and the visits as a list under it, each with its day or its preference and when it is scheduled. */
const bookedApril = on(at("april", { step: "done", picks: picked, prefs: { blowout: "earlier" }, ...SAVED }), "April, set up", {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { name: "Your Season Pass 2027 is reserved." })).toBeInTheDocument()
    await expect(canvas.getByRole("article", { name: "Season Pass 2027, reserved, Erie · 8 zones" })).toBeInTheDocument()
    await expect(document.querySelector("[data-slot=booked-card-band]")).toBeNull()
    const list = canvas.getByRole("region", { name: "Your visits" })
    await expect(within(list).getByText("Preference: Early season, early October")).toBeInTheDocument()
    await expect(within(list).getByText("Tue, May 4")).toBeInTheDocument()
    await expect(canvas.getByText("We'll schedule it about two weeks before and tell you the day.")).toBeInTheDocument()
    await expect(canvas.getByText("Visa ending 4242")).toBeInTheDocument()
  },
})
export const AprilBookedPhone = bookedApril.phone
export const AprilBookedLaptop = bookedApril.laptop
/** Two visits wait on a preference: the sentence about scheduling is said once, under the list. */
const bookedJanuary = on(at("january", { step: "done", prefs: { "turn-on": "earlier", blowout: "later" }, ...SAVED }), "January, set up", {
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("We'll schedule it about two weeks before and tell you the day.")).toHaveLength(1)
  },
})
export const JanuaryBookedPhone = bookedJanuary.phone
export const JanuaryBookedLaptop = bookedJanuary.laptop
const bookedJuly = on(at("july", { step: "done", prefs: { blowout: "recommended" }, ...SAVED }), "July, set up")
export const JulyBookedPhone = bookedJuly.phone
export const JulyBookedLaptop = bookedJuly.laptop
const bookedNovember = on(at("november", { step: "done", ...SAVED }), "November, set up")
export const NovemberBookedPhone = bookedNovember.phone
export const NovemberBookedLaptop = bookedNovember.laptop

/** The April purchase on a phone, clicked: the pass card with its access answer, the turn-on's day (the soonest, already chosen; no time), Late season for the blowout, contact, the card, review, a Change that returns to review, reserved. Hidden twin of the stories above. */
export const WholePassPathPhone: Story = { ...phone, name: "April, whole path, phone", args: { today: TODAY.april } }
export const WholePassPathPhoneTest: Story = {
  ...phone,
  name: "April, whole path (test)",
  tags: HIDDEN,
  args: { today: TODAY.april },
  play: async ({ canvasElement, userEvent }) => {
    const c = within(canvasElement)
    const next = async (name: string | RegExp = "Continue") => userEvent.click(await c.findByRole("button", { name }))
    await userEvent.type(await c.findByRole("combobox", { name: "Street address" }), "123")
    await userEvent.click((await c.findAllByRole("option"))[0]!)
    await next()
    await userEvent.click(await c.findByRole("button", { name: /^Season Pass 2027/ }))
    await next()
    await userEvent.click((await c.findAllByRole("radio", { name: /^Yes/ }))[0]!)
    await next()
    await expect(await c.findByRole("heading", { name: "Spring turn-on" })).toBeInTheDocument()
    await next()
    await expect(await c.findByRole("heading", { level: 1, name: "Fall blowout" })).toBeInTheDocument()
    await userEvent.click(await c.findByRole("button", { name: /^Late season/ }))
    await next()
    await userEvent.type(await c.findByLabelText("First name"), "Andrea")
    await userEvent.type(await c.findByLabelText("Last name"), "Dalton")
    await userEvent.type(await c.findByLabelText("Email"), "andrea@example.org")
    await userEvent.type(await c.findByLabelText("Phone"), "9705550188")
    await next()
    await expect(await c.findByText("Charged after each visit.")).toBeInTheDocument()
    await next("Save card")
    await expect(await c.findByText("Preference: Late season, late October")).toBeInTheDocument()
    // the only Change links are here; a Change comes back to this step when the customer continues
    await userEvent.click(await c.findByRole("button", { name: "Change fall blowout" }))
    await userEvent.click(await c.findByRole("button", { name: /^Our recommended/ }))
    await next()
    await expect(await c.findByText("Preference: Our recommended, mid October")).toBeInTheDocument()
    await next("Reserve my Season Pass")
    await expect(await c.findByRole("article", { name: /Season Pass 2027, reserved/ })).toBeInTheDocument()
    await expect(await c.findByText("Preference: Our recommended, mid October")).toBeInTheDocument()
  },
}
