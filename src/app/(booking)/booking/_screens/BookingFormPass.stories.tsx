import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, within } from "storybook/test"
import { FIXTURE_HOME } from "@/lib/places/fixture"
import type { CheckoutState } from "@/app/(checkout)/season-pass/checkout/_screens/checkout-state"
import { SERVICE_LIST } from "@/lib/services"
import { bookingCatalogue } from "@/lib/booking/services"
import { BookingForm, type BookingFormProps } from "./BookingForm"

// The Season Pass path of the booking form, over fixtures at 375 (Phone) and 1280 (Laptop); nothing is sent. The pass holds this year's visits whose window has not closed
// (docs/plans/2026-12-01-pass-timing-rule.md): the pass runs on the calendar year, so a July buyer's pass holds this year's blowout only and next spring's turn-on is asked as a preference, kept for when the pass carries on by itself. A visit whose window is open now or opens within 14 days takes a calendar DAY only ("We'll
// send you the time the day before."); every other visit takes Our recommended, Early season or Late season by name and is scheduled about two weeks before. The July inspection, when added, follows the
// same rule. Each visit shows what it costs and the season total follows. No opening day is shown. One purchase per story: January (two preferences), April (the turn-on's day, the blowout a preference),
// July (the blowout a preference, next spring's turn-on its timing asked), October (the blowout's day, next spring's turn-on a preference), December (next season's two, both preferences).
const phone = { globals: { viewport: { value: "phone", isRotated: false } } } as const
const laptop = { globals: { viewport: { value: "laptop", isRotated: false } } } as const

const home: Partial<CheckoutState> = { address: FIXTURE_HOME.label, place: FIXTURE_HOME, town: "Erie" }
const person: Partial<CheckoutState> = { firstName: "Andrea", lastName: "Dalton", email: "andrea@example.org", phone: "(970) 555-0188" }
const full: Partial<CheckoutState> = { ...home, access: "yes", accessNote: "", zones: 8, ...person }
const SAVED = { card: "saved" } as const
const TODAY = { january: "2027-01-12", april: "2027-04-14", july: "2027-07-14", october: "2027-10-12", december: "2027-12-14" } as const

const meta = {
  title: "Customer/Booking form, Season Pass",
  component: BookingForm,
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "The Season Pass path of the booking form, not an order: nothing is charged at sign-up. It holds the same visits the checkout sells on the day (mid-season the turn-on that is past is left out) with the July add-on and the season total. The pass card opens in place and holds the zones with each visit's price and \"We schedule your visits every season, so you never have to remember.\" A visit that is open now or within a month is booked with a calendar day (the time is texted the day before); every other visit, next season's included, takes Our recommended, Early season or Late season, and \"We'll schedule it about two weeks before and tell you the day and time.\" The preference is kept for every season. Then contact, the card (required, charged after each visit), review (\"Reserve my Season Pass\") and the reserved card with every visit. No opening day is shown. Nothing is sent.",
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

/** From the website: the Season Pass button (the page, the calculator with ?zones=10) opens THIS form with the pass already chosen. The Service step is never asked: address, then Details with the calculator's 10 zones, then the visits. */
const fromWebsite = on({ today: "2027-08-10", passEntry: { zones: 10 }, initial: { step: "details", fields: home } }, "From the website, details", {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { level: 1, name: "Details" })).toBeInTheDocument()
    await expect(canvas.getByRole("button", { name: "10 zones" })).toHaveAttribute("aria-pressed", "true")
    await expect(canvas.getByText("Season total")).toBeInTheDocument()
    await expect(canvas.getByText("Fall blowout", { selector: "[data-slot=booking-price] *" })).toBeInTheDocument()
    await expect(canvas.queryByText("Spring turn-on 2028", { selector: "[data-slot=booking-price] *" })).toBeNull()
  },
})
export const FromWebsiteDetailsPhone = fromWebsite.phone
export const FromWebsiteDetailsLaptop = fromWebsite.laptop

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
/** July: the turn-on's window has closed, so the pass holds this year's blowout only; next spring's turn-on is not in it. */
const servicesJuly = on(at("july", { step: "service" }), "July, service", {
  play: async ({ canvas }) => {
    const card = canvas.getByRole("region", { name: /Season Pass 2027/ })
    await expect(within(card).getByText("Fall blowout")).toBeInTheDocument()
    await expect(within(card).queryByText("Spring turn-on 2028")).toBeNull()
  },
})
export const JulyServicesPhone = servicesJuly.phone
export const JulyServicesLaptop = servicesJuly.laptop
/** July's Details: this year's blowout with its price and the total, and the July add-on, which adds the inspection to the visits and the total. */
const detailsJuly = on(at("july", { step: "details" }), "July, details and the July add-on", {
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByText("Fall blowout", { selector: "[data-slot=booking-price] *" })).toBeInTheDocument()
    await expect(canvas.queryByText("Spring turn-on 2028", { selector: "[data-slot=booking-price] *" })).toBeNull()
    await userEvent.click(canvas.getByRole("button", { name: /^Yes, add July/ }))
    await expect(await canvas.findByText("Mid-season inspection", { selector: "[data-slot=booking-price] *" })).toBeInTheDocument()
  },
})
export const JulyDetailsPhone = detailsJuly.phone
export const JulyDetailsLaptop = detailsJuly.laptop
/** December, after the blowout window closed: the pass is next season's and both visits are months away. */
const servicesDecember = on(at("december", { step: "service" }), "December, service", {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: /^Season Pass 2028/ })).toBeInTheDocument()
  },
})
export const DecemberServicesPhone = servicesDecember.phone
export const DecemberServicesLaptop = servicesDecember.laptop

/** 2. April, the turn-on now: a calendar DAY and a time for the visit that is open (the blowout is not asked a day). Today is April 14 and the window opens April 15, so the calendar opens on April with that day the soonest, chosen. */
const dayApril = on(at("april", { step: "day" }), "April, day", {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { name: "Spring turn-on" })).toBeInTheDocument()
    await expect(canvas.queryByRole("heading", { name: "Fall blowout" })).toBeNull()
    await expect(canvas.getByText("April 2027")).toBeInTheDocument()
    await expect(canvas.getByRole("button", { name: /Thursday, April 15, soonest/ })).toHaveAttribute("aria-pressed", "true")
    // the calendar is up, so a time is picked with the day: chips under the grid, none chosen until pressed
    await expect((await canvas.findAllByRole("radio", { name: /\d:\d\d [ap]m/ })).length).toBeGreaterThan(0)
    await expect(canvas.queryByText("We'll send you the time the day before.")).toBeNull()
    await expect(canvas.queryAllByRole("radio", { checked: true })).toHaveLength(0)
  },
})
export const AprilDayPhone = dayApril.phone
export const AprilDayLaptop = dayApril.laptop
/** October: the blowout is open now and runs to November 15, so its calendar spans two months; next spring's turn-on is not asked a day. */
const dayOctober = on(at("october", { step: "day" }), "October, day", {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { name: "Fall blowout" })).toBeInTheDocument()
    await expect(canvas.queryByRole("heading", { name: /Spring turn-on/ })).toBeNull()
    await expect(canvas.getByText("October 2027")).toBeInTheDocument()
    await expect(canvas.getByRole("button", { name: "Next month" })).toBeEnabled()
  },
})
export const OctoberDayPhone = dayOctober.phone
export const OctoberDayLaptop = dayOctober.laptop
/** October's preference: next spring's turn-on alone, by its year. */
const prefOctober = on(at("october", { step: "preference" }), "October, preference", {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { level: 1, name: "Spring turn-on 2028" })).toBeInTheDocument()
    await expect(canvas.getByRole("button", { name: /Early May$/ })).toBeInTheDocument()
  },
})
export const OctoberPreferencePhone = prefOctober.phone
export const OctoberPreferenceLaptop = prefOctober.laptop

/** 3. The preference step: the visit by name, Our recommended pressed, Early season and Late season, each with its month under it in the account's own words, and when it is scheduled. April asks the blowout only. */
const prefApril = on(at("april", { step: "preference", picks: picked }), "April, preference", {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { level: 1, name: "Fall blowout" })).toBeInTheDocument()
    await expect(canvas.getByRole("button", { name: /^Our recommended/ })).toHaveAttribute("aria-pressed", "true")
    await expect(canvas.getByRole("button", { name: /^Early season/ })).toHaveAttribute("aria-pressed", "false")
    await expect(canvas.getByRole("button", { name: /^Late season/ })).toHaveAttribute("aria-pressed", "false")
    await expect(canvas.getByText("We'll schedule it about two weeks before and tell you the day and time.")).toBeInTheDocument()
    await expect(canvas.getByRole("button", { name: /Early October$/ })).toBeInTheDocument()
    await expect(canvas.getByRole("button", { name: /Mid October$/ })).toBeInTheDocument()
    await expect(canvas.getByRole("button", { name: /Early November$/ })).toBeInTheDocument()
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
/** July asks this year's blowout and, next spring's turn-on timing: one section each. */
const prefJuly = on(at("july", { step: "preference" }), "July, preference", {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { level: 1, name: "Preferences" })).toBeInTheDocument()
    await expect(canvas.getByRole("heading", { name: "Fall blowout" })).toBeInTheDocument()
    await expect(canvas.getByRole("heading", { name: "Spring turn-on 2028" })).toBeInTheDocument()
  },
})
export const JulyPreferencePhone = prefJuly.phone
export const JulyPreferenceLaptop = prefJuly.laptop
const prefDecember = on(at("december", { step: "preference" }), "December, preference")
export const DecemberPreferencePhone = prefDecember.phone
export const DecemberPreferenceLaptop = prefDecember.laptop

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

/** 5. Review, as a receipt: one line per visit with what it costs and, under its name, its day and time or its preference; the season total; "Due today $0" with the card and "Charged after each visit."; the one line about every season. */
const confirmApril = on(at("april", { step: "confirm", picks: picked, prefs: { blowout: "earlier" }, ...SAVED }), "April, review", {
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Preference: Early season, early October")).toBeInTheDocument()
    await expect(canvas.getByText("Tuesday, May 4 at 10:30 am")).toBeInTheDocument()
    await expect(canvas.getByText("$145")).toBeInTheDocument()
    await expect(canvas.getByText("$115")).toBeInTheDocument()
    await expect(canvas.getByText("Season total")).toBeInTheDocument()
    await expect(canvas.getByText("$260")).toBeInTheDocument()
    await expect(canvas.getByText(/We schedule your visits every season/)).toBeInTheDocument()
    await expect(canvas.getByRole("button", { name: "Reserve my Season Pass" })).toBeEnabled()
    await expect(canvas.getByText("Visa ending 4242")).toBeInTheDocument()
    await expect(canvas.getByText("Due today")).toBeInTheDocument()
    await expect(canvas.getByText("$0")).toBeInTheDocument()
    await expect(canvas.getByText("Charged after each visit.")).toBeInTheDocument()
    await expect(canvas.queryByRole("button", { name: /^Change/ })).toBeNull()
    await expect(canvas.queryByText(/Next season:|Renews|Auto-renews|Pay now/i)).toBeNull()
  },
})
export const AprilConfirmPhone = confirmApril.phone
export const AprilConfirmLaptop = confirmApril.laptop
/** Review with the July add-on: the inspection is a third line with its preference, and the season total holds all three. */
const confirmAprilJuly = on(at("april", { step: "confirm", fields: { ...full, inspection: true }, picks: picked, ...SAVED }), "April, review with the July add-on", {
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("Mid-season inspection")).toBeInTheDocument()
    await expect(canvas.getByText("Season total")).toBeInTheDocument()
    await expect(canvas.getByText("Charged after each visit.")).toBeInTheDocument()
  },
})
export const AprilConfirmJulyPhone = confirmAprilJuly.phone
export const AprilConfirmJulyLaptop = confirmAprilJuly.laptop
const confirmJanuary = on(at("january", { step: "confirm", prefs: { "turn-on": "earlier", blowout: "later" }, ...SAVED }), "January, review")
export const JanuaryConfirmPhone = confirmJanuary.phone
export const JanuaryConfirmLaptop = confirmJanuary.laptop
/** December: the pass starts next season, so the review names the season. */
const confirmDecember = on(at("december", { step: "confirm", ...SAVED }), "December, review", {
  play: async ({ canvas }) => {
    await expect(canvas.getByText("2028")).toBeInTheDocument()
  },
})
export const DecemberConfirmPhone = confirmDecember.phone
export const DecemberConfirmLaptop = confirmDecember.laptop
/** October: the blowout's day and next spring's turn-on as a preference, with the season total. */
const confirmOctober = on(at("october", { step: "confirm", picks: { blowout: { day: "2027-10-14", start: "09:00" } }, ...SAVED }), "October, review", {
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Thursday, October 14 at 9:00 am")).toBeInTheDocument()
    await expect(canvas.getByText("Spring turn-on 2028")).toBeInTheDocument()
    await expect(canvas.getByText("Preference: Our recommended, early May")).toBeInTheDocument()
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
    await expect(within(list).getByText("Tuesday, May 4 at 10:30 am")).toBeInTheDocument()
    await expect(canvas.getByText("We'll schedule it about two weeks before and tell you the day and time.")).toBeInTheDocument()
    await expect(canvas.getByText("Visa ending 4242")).toBeInTheDocument()
  },
})
export const AprilBookedPhone = bookedApril.phone
export const AprilBookedLaptop = bookedApril.laptop
/** Two visits wait on a preference: the sentence about scheduling is said once, under the list. */
const bookedJanuary = on(at("january", { step: "done", prefs: { "turn-on": "earlier", blowout: "later" }, ...SAVED }), "January, set up", {
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("We'll schedule it about two weeks before and tell you the day and time.")).toHaveLength(1)
  },
})
export const JanuaryBookedPhone = bookedJanuary.phone
export const JanuaryBookedLaptop = bookedJanuary.laptop
const bookedJuly = on(at("july", { step: "done", prefs: { blowout: "recommended" }, ...SAVED }), "July, set up")
export const JulyBookedPhone = bookedJuly.phone
export const JulyBookedLaptop = bookedJuly.laptop
const bookedDecember = on(at("december", { step: "done", ...SAVED }), "December, set up")
export const DecemberBookedPhone = bookedDecember.phone
export const DecemberBookedLaptop = bookedDecember.laptop

/** From the website, clicked: address, then straight to Details (no Service step), then the August visits' preferences. */
/**
 * A saved value changes the pass (Hannah, Dec 1 2026: season dates are backend data). The blowout service's bookable dates end Nov 30 instead of Nov 15 in Settings › Services, so a buyer on Nov 20 still
 * gets THIS fall's blowout, as a day, instead of next season's two preferences. The form reads the dates from the catalogue's own rows (`seasonTiming`); nothing in its code names them.
 */
const LATE_BLOWOUT = bookingCatalogue(SERVICE_LIST.map((row) => (row.key === "blowout" ? { ...row, bookableFrom: "10-01", bookableTo: "11-30" } : row)))
const lateBlowout = on({ catalogue: LATE_BLOWOUT, today: "2027-11-20", initial: { service: "season-pass", step: "day", fields: full } }, "Blowout window to Nov 30, day", {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { name: "Fall blowout" })).toBeInTheDocument()
    await expect(canvas.queryByRole("heading", { name: /Spring turn-on/ })).toBeNull()
    await expect(canvas.getByText("November 2027")).toBeInTheDocument()
  },
})
export const LateBlowoutDayPhone = lateBlowout.phone
export const LateBlowoutDayLaptop = lateBlowout.laptop

/** The pass's "pick a day" distance is a setting too: with 21 days (Settings › Services › Season Pass timing) a buyer on Mar 25, 21 days before the turn-on opens, picks the turn-on's day now; at 14 it would be a preference. */
const days21 = on({ seasonPass: { exactWithinDays: 21 }, today: "2027-03-25", initial: { service: "season-pass", step: "day", fields: full } }, "Pick a day within 21 days, day", {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { name: "Spring turn-on" })).toBeInTheDocument()
    await expect(canvas.queryByRole("heading", { name: "Fall blowout" })).toBeNull()
  },
})
export const Within21DaysDayPhone = days21.phone
export const Within21DaysDayLaptop = days21.laptop

export const FromWebsitePathTest: Story = {
  ...phone,
  name: "From the website, whole path (test)",
  tags: HIDDEN,
  args: { today: "2027-08-10", passEntry: { zones: 10 } },
  play: async ({ canvasElement, userEvent }) => {
    const c = within(canvasElement)
    const next = async (name: string | RegExp = "Continue") => userEvent.click(await c.findByRole("button", { name }))
    await userEvent.type(await c.findByRole("combobox", { name: "Street address" }), "123")
    await userEvent.click((await c.findAllByRole("option"))[0]!)
    await next()
    await expect(await c.findByRole("heading", { level: 1, name: "Details" })).toBeInTheDocument()
    await expect(c.queryByRole("heading", { level: 1, name: "Service" })).toBeNull()
    await userEvent.click((await c.findAllByRole("radio", { name: /^Yes/ }))[0]!)
    await next()
    await expect(await c.findByRole("heading", { level: 1, name: "Preferences" })).toBeInTheDocument()
  },
}

/** The April purchase on a phone, clicked: the pass card with its access answer, the turn-on's day (the soonest, already chosen; no time), Late season for the blowout, contact, the card, review, reserved. Hidden twin of the stories above. */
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
    // a day that is not the preselected one sticks, and a time is picked with it
    await userEvent.click(await c.findByRole("button", { name: /Thursday, April 22/ }))
    await expect(await c.findByRole("button", { name: /Thursday, April 22/ })).toHaveAttribute("aria-pressed", "true")
    await userEvent.click((await c.findAllByRole("radio", { name: /\d:\d\d [ap]m/ }))[1]!)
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
    await expect(await c.findByText("Preference: Late season, early November")).toBeInTheDocument()
    // Review is a receipt with no Change links: nothing is due today and the card is charged after each visit
    await expect(c.queryByRole("button", { name: /^Change/ })).toBeNull()
    await expect(await c.findByText("Due today")).toBeInTheDocument()
    await next("Reserve my Season Pass")
    await expect(await c.findByRole("article", { name: /Season Pass 2027, reserved/ })).toBeInTheDocument()
    await expect(await c.findByText("Preference: Late season, early November")).toBeInTheDocument()
  },
}
