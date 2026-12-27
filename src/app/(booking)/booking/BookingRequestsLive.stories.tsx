import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, within } from "storybook/test"
import { FIXTURE_HOME } from "@/lib/places/fixture"
import type { CheckoutState } from "@/app/(checkout)/season-pass/checkout/_screens/checkout-state"
import { BookingForm } from "./_screens/BookingForm"
import type { BookResult } from "./_screens/booking-form-types"
import type { FormStep } from "./_screens/booking-form-model"

// The LIVE wiring of the two request paths (Customer / Booking form is the prototype): the form gets `onBook` and `onRequest`, as `BookingClient` gives them, over a stand-in that answers as the
// server does. "Send to Ryan" on a request for a quote (from Contact) and on no day open (from Review) ends at the prototype's "Request sent". Hidden from the sidebar: a check of the wiring.
const phone = { globals: { viewport: { value: "phone", isRotated: false } } } as const
const laptop = { globals: { viewport: { value: "laptop", isRotated: false } } } as const

const fields: Partial<CheckoutState> = { address: FIXTURE_HOME.label, place: FIXTURE_HOME, town: "Erie", access: "yes", accessNote: "Lights along the front roofline.", zones: 8, firstName: "Andrea", lastName: "Dalton", email: "andrea@example.org", phone: "(970) 555-0188" }
const answer = async (): Promise<BookResult> => ({ ok: true })

function Live({ path }: { path: "quote" | "no-day" }) {
  const step: FormStep = path === "quote" ? "contact" : "confirm"
  return (
    <BookingForm
      today="2027-04-14"
      offersFor={() => []}
      onBook={answer}
      onRequest={answer}
      photosOff
      initial={path === "quote" ? { step, quote: true, service: "lights", fields } : { step, service: "repair", fields, when: "Any weekday morning", termsAt: "2027-04-14T15:00:00Z" }}
    />
  )
}

const meta = {
  title: "Customer/Booking form requests (live wiring)",
  component: Live,
  tags: ["!dev", "!autodocs"],
  parameters: { layout: "fullscreen" },
  args: { path: "quote" },
} satisfies Meta<typeof Live>
export default meta
type Story = StoryObj<typeof meta>

const sendPlay: Story["play"] = async ({ canvasElement, userEvent }) => {
  const c = within(canvasElement)
  await userEvent.click(await c.findByRole("button", { name: "Send to Ryan" }))
  await expect(await c.findByRole("heading", { level: 1, name: "Thanks. We've got your request." })).toBeInTheDocument()
  await expect(c.getByText("Thanks. We've got your request.")).toBeInTheDocument()
}
export const QuotePhone: Story = { ...phone, name: "Request a quote, sent, phone", play: sendPlay }
export const QuoteLaptop: Story = { ...laptop, name: "Request a quote, sent, laptop", play: sendPlay }
export const NoDayPhone: Story = { ...phone, name: "No day open, sent, phone", args: { path: "no-day" }, play: sendPlay }
export const NoDayLaptop: Story = { ...laptop, name: "No day open, sent, laptop", args: { path: "no-day" }, play: sendPlay }
