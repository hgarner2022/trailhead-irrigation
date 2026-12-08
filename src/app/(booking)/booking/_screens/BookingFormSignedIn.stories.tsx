import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fn, userEvent, waitFor } from "storybook/test"
import { andrea } from "@/app/(account)/account/_screens/account-fixtures"
import { signedInFrom } from "@/lib/booking/signed-in"
import { BookingForm } from "./BookingForm"

// A SIGNED-IN CUSTOMER (Hannah, Dec 1 2026: "Book Online makes no sense if it opens the full booking form"). Andrea is signed in, so the form already has her address, zones, access, contact and card.
// She picks a service, picks a day and time, and confirms: three steps. A tap on a service card on her Home opens the form with that service chosen, so it opens on the day and time.
// With no property on file the form opens on the address; with no card on file the Card step stays. A Season Pass keeps Details for the July add-on. The first-time customer's full path is the
// public booking form (Customer / Booking form); both are in the customer walkthrough, "Book a visit" with Signed in or First time. Nothing is sent.
const phone = { globals: { viewport: { value: "phone", isRotated: false } } } as const
const laptop = { globals: { viewport: { value: "laptop", isRotated: false } } } as const
const withCard = signedInFrom(andrea)
const noCard = signedInFrom({ ...andrea, card: null })
const noProperty = signedInFrom({ ...andrea, properties: [] })

const meta = {
  title: "Customer/Signed-in booking",
  component: BookingForm,
  parameters: {
    layout: "fullscreen",
    docs: { description: { component: "A signed-in customer books by picking a service and a time. The address, zones, access, contact and card come from the account. Each story at 375 and 1280." } },
  },
  args: { onBooked: fn(), signedIn: withCard },
} satisfies Meta<typeof BookingForm>
export default meta
type Story = StoryObj<typeof meta>

const on = (args: Story["args"], name: string, extra: Partial<Story> = {}): { phone: Story; laptop: Story } => ({
  phone: { ...phone, name: `${name}, phone`, args, ...extra },
  laptop: { ...laptop, name: `${name}, laptop`, args, ...extra },
})

/** 1. The form opens on Service: no address, no contact. Three steps in all. */
const start = on({}, "1 Service", {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { name: "Service" })).toBeInTheDocument()
    await expect(canvas.getByText(/Step 1 of 3/)).toBeInTheDocument()
    await expect(canvas.queryByRole("combobox", { name: "Street address" })).toBeNull()
  },
})
export const ServicePhone: Story = { ...start.phone }
export const ServiceLaptop: Story = { ...start.laptop }

/** 2. From a service card on Home: the service is already chosen, so it opens on Day with the soonest day picked. */
const fromHome = on({ initial: { service: "spring-turn-on" } }, "2 From a Home service card", {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { name: "Day and time" })).toBeInTheDocument()
    await expect(canvas.getByText(/Step 2 of 3/)).toBeInTheDocument()
  },
})
export const FromHomeCardPhone: Story = { ...fromHome.phone }
export const FromHomeCardLaptop: Story = { ...fromHome.laptop }

/** 3. Review: the address is marked On file and the card on file is named. Nothing of the account has a Change link. */
const review = on({ initial: { service: "repair", step: "confirm", picks: { visit: { day: "2027-04-19", start: "10:30" } }, card: "file" } }, "3 Review", {
  play: async ({ canvas }) => {
    await expect(canvas.getByText("On file")).toBeInTheDocument()
    await expect(canvas.getByText("Visa ending 4242")).toBeInTheDocument()
    await expect(canvas.queryByRole("button", { name: /Change (address|contact|card)/ })).toBeNull()
    await expect(canvas.getByRole("button", { name: "Confirm and book" })).toBeInTheDocument()
  },
})
export const ReviewPhone: Story = { ...review.phone }
export const ReviewLaptop: Story = { ...review.laptop }

/** 4. The whole short path, tapped: a service, a time, Confirm and book, Booked. */
const walk = on({}, "4 Whole booking", {
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole("button", { name: /^Sprinkler repair/ }))
    await userEvent.click(await canvas.findByRole("button", { name: "Continue" }))
    await userEvent.click((await canvas.findAllByRole("radio", { name: /\d:\d\d [ap]m/ }))[0]!)
    await userEvent.click(await canvas.findByRole("button", { name: "Continue" }))
    await userEvent.click(await canvas.findByRole("button", { name: "Confirm and book" }))
    await waitFor(() => expect(canvas.getByRole("article", { name: /booked/ })).toBeInTheDocument())
  },
})
export const WholeBookingPhone: Story = { ...walk.phone }
export const WholeBookingLaptop: Story = { ...walk.laptop }

/** 5. No card on file: everything else is skipped and the Card step stays. */
const cardAsked = on({ signedIn: noCard, initial: { service: "repair", step: "card", picks: { visit: { day: "2027-04-19", start: "10:30" } } } }, "5 No card on file", {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { name: "Card" })).toBeInTheDocument()
    await expect(canvas.getByText(/Step 3 of 4/)).toBeInTheDocument()
  },
})
export const NoCardPhone: Story = { ...cardAsked.phone }
export const NoCardLaptop: Story = { ...cardAsked.laptop }

/** 6. No address on file: the form opens on the address, as for anyone. */
const noAddress = on({ signedIn: noProperty }, "6 No address on file", {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { name: "Address" })).toBeInTheDocument()
  },
})
export const NoAddressPhone: Story = { ...noAddress.phone }
export const NoAddressLaptop: Story = { ...noAddress.laptop }

/** 7. A Season Pass bought while signed in: the address, contact and card are skipped; Details stays for the July add-on. */
const pass = on({ initial: { service: "season-pass" } }, "7 Season Pass", {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { name: "Details" })).toBeInTheDocument()
    await expect(canvas.queryByRole("combobox", { name: "Street address" })).toBeNull()
  },
})
export const SeasonPassPhone: Story = { ...pass.phone }
export const SeasonPassLaptop: Story = { ...pass.laptop }
