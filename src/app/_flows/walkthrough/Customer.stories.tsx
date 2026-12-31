import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, userEvent, waitFor, within } from "storybook/test"
import { CustomerDocs } from "./CustomerDocs"
import { CustomerPhone } from "./CustomerPhone"
import { CustomerWalkthrough } from "./CustomerWalkthrough"

// Two photos a person would choose from their camera roll: the form has no sample button in the customer screen, so the tests use the real file input.
const PHOTOS = [new File(["a"], "zone-3-head.jpg", { type: "image/jpeg" }), new File(["b"], "garden-bed.jpg", { type: "image/jpeg" })]

// The customer walkthrough, the customer side (Hannah, Nov 19 2026): booking, the messages, the account, paying, the Season Pass and Details in one clickable
// prototype, starting on a phone. Nothing is sent; Start over resets it.

const meta = {
  title: "Customer/Walkthrough (clickable)",
  component: CustomerWalkthrough,
  parameters: {
    layout: "fullscreen",
    docs: {
      page: CustomerDocs,
      description: { component: "You are Andrea Dalton, a customer, on your phone. The steps are on the left; click Next, or tap anything in the phone." },
    },
  },
} satisfies Meta<typeof CustomerWalkthrough>
export default meta
type Story = StoryObj<typeof meta>

const laptop = { viewport: { value: "laptop", isRotated: false } }
const where = (el: HTMLElement) => el.querySelector("[data-slot=flow-screen]")?.getAttribute("data-where")
const page = (el: HTMLElement) => el.querySelector("[data-slot=flow-screen]")?.getAttribute("data-page")
const step = (el: HTMLElement) => el.querySelector("[data-slot=flow-screen]")?.getAttribute("data-step")
const tell = (cmd: string) => window.postMessage({ walk: "cmd", cmd }, "*")

/** The presentation: the Steps column, the phone frame, Back and Next. */
export const Walkthrough: Story = { name: "Walkthrough", globals: laptop }

/** The phone alone, the page inside the frame (not in the sidebar). It has no play: the presentation loads it. */
export const PhoneScreens: StoryObj<typeof CustomerPhone> = {
  name: "Phone screens",
  tags: ["!dev", "!autodocs"],
  render: () => <CustomerPhone />,
}

/** The phone as the Walkthrough loads it: it starts on Sign in, the first step of the one walk (not in the sidebar). */
export const PhoneWalk: StoryObj<typeof CustomerPhone> = {
  name: "Phone walk",
  tags: ["!dev", "!autodocs"],
  render: () => <CustomerPhone start="sign-in" />,
}

// The three screens that were labelled stand-ins are the live screens now (docs/plans/2026-11-20-handoff.md, gap 3): a link in a text or an email that
// goes to Sign in, the card-saved page or the Season Pass page opens them here. Each opens still, in the phone, with a strip over it and the way back.
const phone = { viewport: { value: "phone", isRotated: false } }

/** Sign in: the live page's own card. The strip's four buttons draw its states (the form, the link sent, an email we do not have, the link not sent); the button takes any address to the sent note and sends nothing. */
export const SignInScreen: StoryObj<typeof CustomerPhone> = { name: "Sign in", globals: phone, render: () => <CustomerPhone start="sign-in" /> }

/** Card saved: the page Stripe returns the customer to after the card is updated. */
export const CardSavedScreen: StoryObj<typeof CustomerPhone> = { name: "Card saved", globals: phone, render: () => <CustomerPhone start="card-updated" /> }

/** The Season Pass page of the website, the whole page without what the site layout adds around it (header, footer, the sticky Call and Book Online bar). Its button goes to Contact, which is still a labelled stand-in. */
// The page is the live marketing page, shown as it is built. axe finds three things in it that are the site's own (the 12px orange eyebrow and the orange "Read all of
// our reviews" link on a light ground are 3.0 to 3.2:1, and the price comparison table scrolls sideways without a focusable child), so the check reports them
// as a to-do and does not fail the suite; fix them in the marketing page, not in the walkthrough.
export const SeasonPassPageScreen: StoryObj<typeof CustomerPhone> = { name: "Season Pass page", globals: phone, parameters: { a11y: { test: "todo" } }, render: () => <CustomerPhone start="season-pass-page" /> }

/** Sign in, send the link, ask for a different email, and the way back to the account (not in the sidebar). */
export const LiveScreensPath: StoryObj<typeof CustomerPhone> = {
  name: "Live screens (test)",
  tags: ["!dev", "!autodocs"],
  globals: phone,
  render: () => <CustomerPhone start="sign-in" />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement)
    await expect(await c.findByRole("heading", { name: "Sign in to your account" })).toBeInTheDocument()
    await userEvent.type(await c.findByRole("textbox", { name: "Email" }), "andrea.dalton@example.com")
    await userEvent.click(await c.findByRole("button", { name: "Email me a link" }))
    await expect(await c.findByRole("heading", { name: "Check your email" })).toBeInTheDocument()
    await expect(c.getByText(/The link works one time and expires in 10 minutes/)).toBeInTheDocument()
    await userEvent.click(c.getByRole("link", { name: "Use a different email" }))
    await expect(await c.findByRole("heading", { name: "Sign in to your account" })).toBeInTheDocument()
    await userEvent.click(c.getByRole("button", { name: "Email not on file" }))
    await expect(await c.findByText("We don't have that email. Call Ryan at (970) 692-7270.")).toBeInTheDocument()
    // nothing is booked yet, so the way back is the empty Home
    await userEvent.click(c.getByRole("button", { name: /Your account/ }))
    await waitFor(() => expect(where(canvasElement)).toBe("empty"))
  },
}

/** The phone walked through every step after the first booking with Next and Back, and the receipt's chips (not in the sidebar). */
export const PhoneSteps: StoryObj<typeof CustomerPhone> = {
  name: "Phone steps",
  tags: ["!dev", "!autodocs"],
  render: () => <CustomerPhone situations={{ book: "usual" }} />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement)
    await expect(await c.findByRole("heading", { level: 1, name: "Address" })).toBeInTheDocument()
    const order = [["again", "again"], ["texts", "texts"], ["account", "home"], ["list", "visits"], ["visits", "visit"], ["pay", "invoice"], ["receipts", null], ["buypass", "buypass"], ["pass", null], ["details", "details"], ["quote", null], ["oldlink", "oldlink"]] as const
    for (const [lit, shown] of order) {
      tell("next")
      await waitFor(() => expect(step(canvasElement)).toBe(lit))
      if (shown) await waitFor(() => expect([where(canvasElement), page(canvasElement)]).toContain(shown))
      if (lit === "receipts") {
        await userEvent.click(await c.findByRole("button", { name: "Check" }))
        await expect(await c.findByText(/Check number/)).toBeInTheDocument()
      }
    }
    tell("back")
    await waitFor(() => expect(step(canvasElement)).toBe("quote"))
  },
}

/** The one walk from its first step: Sign in, the empty Home, a situation switched from outside the phone, an old link, and booking again where the address says On file (not in the sidebar). */
export const WalkPath: StoryObj<typeof CustomerPhone> = {
  name: "Walk path",
  tags: ["!dev", "!autodocs"],
  render: () => <CustomerPhone start="sign-in" />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement)
    await expect(await c.findByRole("heading", { name: "Sign in to your account" })).toBeInTheDocument()
    // before anything is booked, the way back to the account is the empty Home, which offers what Ryan does
    window.postMessage({ walk: "cmd", cmd: "go", step: "empty" }, "*")
    await expect(await c.findByText("Services")).toBeInTheDocument()
    await expect(step(canvasElement)).toBe("empty")
    // a situation chosen outside the phone changes the screen and keeps the step
    window.postMessage({ walk: "cmd", cmd: "situation", step: "empty", key: "error" }, "*")
    await expect(await c.findByText("Something went wrong")).toBeInTheDocument()
    window.postMessage({ walk: "cmd", cmd: "situation", step: "empty", key: "loading" }, "*")
    await waitFor(() => expect(c.queryByText("Something went wrong")).toBeNull())
    // an old link ends on the page that says so, with the way on
    window.postMessage({ walk: "cmd", cmd: "go", step: "oldlink" }, "*")
    await expect(await c.findByText("We can't open that")).toBeInTheDocument()
    // booking again: the street is one we hold, so the address is marked On file
    window.postMessage({ walk: "cmd", cmd: "go", step: "again" }, "*")
    await userEvent.type(await c.findByRole("combobox", { name: "Street address" }), "480 Br")
    await userEvent.click(await c.findByRole("option", { name: /480 Briggs/ }))
    await expect(await c.findByText("On file")).toBeInTheDocument()
  },
}

/** Book online end to end: address, the service card opened with access and two photos, the soonest day and an exact time, contact with how we reach you, a card, Review, Confirm and book, and the holographic card. Seven steps. */
export const BookingPath: StoryObj<typeof CustomerPhone> = {
  name: "Booking path",
  tags: ["!dev", "!autodocs"],
  render: () => <CustomerPhone situations={{ book: "usual" }} />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement)
    const next = async (name: string | RegExp = "Continue") => userEvent.click(await c.findByRole("button", { name }))
    await userEvent.type(await c.findByRole("combobox", { name: "Street address" }), "123")
    await userEvent.click((await c.findAllByRole("option"))[0]!)
    await next()
    // one press on the card picks the service and opens it; Details asks access and takes two photos behind one row; then the soonest day is already chosen and only an exact start time (never a window) is tapped, and only then who we reach
    await userEvent.click(await c.findByRole("button", { name: /^Sprinkler repair/ }))
    await next()
    await userEvent.click((await c.findAllByRole("radio", { name: /^Yes/ }))[0]!)
    await userEvent.upload(await c.findByLabelText("Add photos"), PHOTOS)
    await next()
    await userEvent.click((await c.findAllByRole("radio", { name: /\d:\d\d [ap]m/ }))[0]!)
    await next()
    await userEvent.type(await c.findByLabelText("First name"), "Andrea")
    await userEvent.type(await c.findByLabelText("Last name"), "Dalton")
    await userEvent.type(await c.findByLabelText("Email"), "andrea.dalton@example.com")
    await userEvent.type(await c.findByLabelText(/Mobile|Phone/), "9705550123")
    // the terms are agreed by pressing Continue and the booking is the opt-in for tips and offers by email: there is no box on this step
    await expect(c.queryByRole("checkbox")).toBeNull()
    await userEvent.click(await c.findByRole("radio", { name: /Text and email/ }))
    await next()
    // a card is asked in every booking, a repair too: Stripe's form, drawn, kept with Save card
    await expect(await c.findByText("Charged after the visit.")).toBeInTheDocument()
    await next("Save card")
    await expect(await c.findByText("Visa ending 4242")).toBeInTheDocument()
    await next("Confirm and book")
    await expect(await c.findByText("You added 2 photos.")).toBeInTheDocument()
    await expect(await c.findByRole("article", { name: /booked/ })).toBeInTheDocument()
    await userEvent.click(await c.findByRole("link", { name: "your Trailhead account" }))
    await waitFor(() => expect(where(canvasElement)).toBe("account"))
    // the booking gave tips and offers by email, from the booking form, and the admin walkthrough reads it
    const choice = JSON.parse(window.localStorage.getItem("trailhead-walkthrough-marketing") ?? "{}")
    await expect(choice.email).toBe(true)
    await expect(choice.emailSource).toBe("booking form")
    await expect(choice.text).toBeUndefined()
  },
}

/** The invoice path end to end: Pay now on the account, the pay page (what it is for and what we did), Stripe's card page (drawn, the save box unticked), Pay, the processing moment, the Paid page, the receipt with what we did. */
export const PayPath: StoryObj<typeof CustomerPhone> = {
  name: "Pay path",
  tags: ["!dev", "!autodocs"],
  render: () => <CustomerPhone situations={{ book: "usual" }} />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement)
    await expect(await c.findByRole("heading", { level: 1, name: "Address" })).toBeInTheDocument()
    window.postMessage({ walk: "cmd", cmd: "go", step: "account" }, "*")
    await userEvent.click(await c.findByRole("link", { name: /Pay now/ }))
    await expect(await c.findByText(/for your sprinkler repair at 480 Briggs St/)).toBeInTheDocument()
    await expect(await c.findByRole("heading", { name: "What we did" })).toBeInTheDocument()
    await userEvent.click(await c.findByRole("button", { name: /Pay \$145 by card/ }))
    await expect(await c.findByRole("checkbox", { name: "Save my payment method for future use" })).not.toBeChecked()
    await userEvent.click(await c.findByRole("button", { name: "Pay $145" }))
    await expect(await c.findByRole("button", { name: /Processing/ })).toBeDisabled()
    await expect(await c.findByText(/your payment went through/, undefined, { timeout: 5000 })).toBeInTheDocument()
    await userEvent.click(await c.findByRole("link", { name: "View the receipt" }))
    await expect(await c.findByText(/Receipt/i, { selector: "h1" })).toBeInTheDocument()
    await expect(await c.findByRole("heading", { name: "What we did" })).toBeInTheDocument()
    // only what was checked is listed: the open item (the customer walk-through) is never on the receipt
    await expect(c.getByText("Find the problem")).toBeInTheDocument()
    await expect(c.queryByText("Show you what we did")).toBeNull()
  },
}

/** The Pay an invoice step opens on the invoice text; its link opens the pay page, and with a card on file it is one tap, no card page, then Paid. */
export const PaySavedCardPath: StoryObj<typeof CustomerPhone> = {
  name: "Pay path, saved card",
  tags: ["!dev", "!autodocs"],
  render: () => <CustomerPhone situations={{ book: "usual" }} />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement)
    await expect(await c.findByRole("heading", { level: 1, name: "Address" })).toBeInTheDocument()
    // the card on file is a control of the presentation outside the phone; the step opens on the invoice message, whose one link opens the pay page
    window.postMessage({ walk: "cmd", cmd: "payCard", card: "saved" }, "*")
    window.postMessage({ walk: "cmd", cmd: "go", step: "pay" }, "*")
    await expect(await c.findByText(/Hello from Trailhead Lawn & Irrigation. Your invoice for the sprinkler repair is \$145/)).toBeInTheDocument()
    await userEvent.click(await c.findByRole("button", { name: "trailheadirrigation.com/p/7k2m" }))
    await userEvent.click(await c.findByRole("button", { name: "Pay $145 with Visa ending 4242" }))
    await expect(await c.findByText(/your payment went through/, undefined, { timeout: 5000 })).toBeInTheDocument()
  },
}

/** Request a quote end to end: the words, two photos, the address and who to reach, "Send to Ryan", "Thanks. We've got your request." (nothing about when), and the request is kept for the admin walkthrough's Requests. */
export const RequestPath: StoryObj<typeof CustomerPhone> = {
  name: "Request path",
  tags: ["!dev", "!autodocs"],
  render: () => <CustomerPhone situations={{ book: "usual" }} />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement)
    const next = async (name: string | RegExp = "Continue") => userEvent.click(await c.findByRole("button", { name }))
    await userEvent.type(await c.findByRole("combobox", { name: "Street address" }), "123")
    await userEvent.click((await c.findAllByRole("option"))[0]!)
    await next()
    await userEvent.click(await c.findByRole("button", { name: "Need a quote? Request one" }))
    await userEvent.click(await c.findByRole("radio", { name: /Christmas lights/ }))
    await next()
    await userEvent.type(await c.findByLabelText("What do you need?"), "The roofline and two trees.")
    await userEvent.upload(await c.findByLabelText("Add photos"), PHOTOS)
    await next()
    await userEvent.type(await c.findByLabelText("First name"), "Rosa")
    await userEvent.type(await c.findByLabelText("Last name"), "Delgado")
    await userEvent.type(await c.findByLabelText("Email"), "rosa.delgado@example.com")
    await userEvent.type(await c.findByLabelText("Phone"), "9705550166")
    await next("Send to Ryan")
    await expect(await c.findByText("Thanks. We've got your request.")).toBeInTheDocument()
    const sent = JSON.parse(window.localStorage.getItem("trailhead-walkthrough-requests") ?? "[]") as { first: string; words: string; serviceName: string; photos: unknown[] }[]
    await expect(sent[0]).toMatchObject({ first: "Rosa", words: "The roofline and two trees.", serviceName: "Christmas lights" })
    await expect(sent[0]!.photos).toHaveLength(2)
  },
}

/** The quote step: open the link in the text, Approve with a deposit (Stripe's card page, drawn), then the quote with no deposit and Decline. */
export const QuotePath: StoryObj<typeof CustomerPhone> = {
  name: "Quote path",
  tags: ["!dev", "!autodocs"],
  render: () => <CustomerPhone situations={{ book: "usual" }} />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement)
    await expect(await c.findByRole("heading", { level: 1, name: "Address" })).toBeInTheDocument()
    window.postMessage({ walk: "cmd", cmd: "go", step: "quote" }, "*")
    await userEvent.click(await c.findByRole("button", { name: "trailheadirrigation.com/q/4d8w" }))
    await userEvent.click(await c.findByRole("button", { name: "Approve and pay $300" }))
    await userEvent.click(await c.findByRole("button", { name: "Pay $300" }))
    await expect(await c.findByText("We sent a receipt for your $300 deposit to andrea.dalton@example.com.")).toBeInTheDocument()
    await waitFor(() => expect(step(canvasElement)).toBe("quote"))
    // the quote with no deposit: Decline
    await userEvent.click(await c.findByRole("button", { name: "Back to the text" }))
    await userEvent.click(await c.findByRole("button", { name: "With no deposit" }))
    await userEvent.click(await c.findByRole("button", { name: "trailheadirrigation.com/q/4d8w" }))
    await userEvent.click(await c.findByRole("button", { name: "Decline" }))
    await userEvent.click(await within(document.body).findByRole("button", { name: "Decline the quote" }))
    await expect(await c.findByText("You declined this quote.")).toBeInTheDocument()
  },
}

/** Buy a Season Pass "From the website": the walk runs the booking form's pass path (no old checkout, no Service step), signed in as Andrea, so it opens on Details with the calculator's zones (not in the sidebar). */
export const FromTheWebsite: StoryObj<typeof CustomerPhone> = {
  name: "From the website (test)",
  tags: ["!dev", "!autodocs"],
  globals: phone,
  render: () => <CustomerPhone start="buypass" situations={{ buypass: "website" }} />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement)
    await expect(await c.findByRole("heading", { level: 1, name: "Details" })).toBeInTheDocument()
    await expect(c.queryByRole("heading", { level: 1, name: "Service" })).toBeNull()
    await expect(c.getByText("Season total")).toBeInTheDocument()
  },
}

/** The way out of the booking form (the logo, or Leave): the prototype has no website, so it goes back to the walk's first step, Sign in. */
export const LeaveBookingForm: StoryObj<typeof CustomerPhone> = {
  name: "Leave the booking form",
  tags: ["!dev", "!autodocs"],
  globals: phone,
  render: () => <CustomerPhone start="book" />,
  play: async ({ canvasElement }) => {
    const ui = within(canvasElement)
    await userEvent.click(await ui.findByRole("link", { name: /back to the website/ }))
    await waitFor(() => expect(where(canvasElement)).toBe("sign-in"))
  },
}
