import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, waitFor, within } from "storybook/test"
import { FIXTURE_PLACES } from "@/lib/places/fixture"
import { addressKey, FIXTURE_KNOWN, sameEmail } from "@/lib/booking/known-address"
import type { CheckoutState } from "@/app/(checkout)/season-pass/checkout/_screens/checkout-state"
import { BookingForm } from "./_screens/BookingForm"
import { useKnownFromServer, type KnownAsk } from "./use-known-from-server"

// The LIVE wiring of "A customer we know" (Customer / A customer we know is the prototype): the form gets `known` and `onEmail` from `useKnownFromServer`, as `BookingClient` gives them, over a
// stand-in for the two server answers that holds what the handlers hold: the address alone answers On file and the yard's facts, the email check answers the name only for the email on file. The
// browser never holds that email. No card is offered (the live booking cannot book with the card on file yet). Hidden from the sidebar: a check of the wiring, not a screen to approve.
const phone = { globals: { viewport: { value: "phone", isRotated: false } } } as const
const laptop = { globals: { viewport: { value: "laptop", isRotated: false } } } as const

const server: KnownAsk = {
  lookUpAddress: async (q) => (addressKey({ line1: q.street, zip: q.zip }) === FIXTURE_KNOWN.key ? { onFile: true, zones: FIXTURE_KNOWN.zones ?? undefined, controller: FIXTURE_KNOWN.controller ?? undefined, mustBeHome: FIXTURE_KNOWN.mustBeHome } : { onFile: false }),
  checkEmail: async (q) => (addressKey({ line1: q.street, zip: q.zip }) === FIXTURE_KNOWN.key && sameEmail(q.email, FIXTURE_KNOWN.email) ? { match: true, ...FIXTURE_KNOWN.contact, hasCard: true } : { match: false }),
}

function Live({ step, fields }: { step: "address" | "contact"; fields: Partial<CheckoutState> }) {
  const { known, onEmail } = useKnownFromServer(server)
  return <BookingForm today="2027-04-14" known={known} onEmail={onEmail} initial={{ step, service: "repair", fields, picks: { visit: { day: "2027-04-19", start: "10:30" } } }} />
}

const knownPlace: Partial<CheckoutState> = { address: FIXTURE_PLACES[1]!.label, place: FIXTURE_PLACES[1]!, town: "Erie", zones: 8, access: "no" }

const meta = {
  title: "Customer/A customer we know (live wiring)",
  component: Live,
  tags: ["!dev", "!autodocs"],
  parameters: { layout: "fullscreen" },
  args: { step: "address", fields: knownPlace },
} satisfies Meta<typeof Live>
export default meta
type Story = StoryObj<typeof meta>

const addressPlay: Story["play"] = async ({ canvasElement }) => {
  const c = within(canvasElement)
  await expect(await c.findByText("On file")).toBeInTheDocument()
  await expect(c.getByText("We have worked at this address before.")).toBeInTheDocument()
  await expect(c.queryByText(/Andrea|Dalton|4242|\(970\)/)).toBeNull()
}
export const AddressPhone: Story = { ...phone, name: "Address on file, phone", play: addressPlay }
export const AddressLaptop: Story = { ...laptop, name: "Address on file, laptop", play: addressPlay }

const sameEmailPlay: Story["play"] = async ({ canvasElement, userEvent }) => {
  const c = within(canvasElement)
  await userEvent.type(await c.findByLabelText("Email"), FIXTURE_KNOWN.email)
  await waitFor(() => expect(c.getByLabelText("First name")).toHaveValue("Andrea"), { timeout: 3000 })
  await expect(c.getByText("Welcome back, Andrea.")).toBeInTheDocument()
  await expect(c.getByLabelText("Phone")).toHaveValue("")
}
export const SameEmailPhone: Story = { ...phone, name: "Same email, contact, phone", args: { step: "contact" }, play: sameEmailPlay }
export const SameEmailLaptop: Story = { ...laptop, name: "Same email, contact, laptop", args: { step: "contact" }, play: sameEmailPlay }

const otherEmailPlay: Story["play"] = async ({ canvasElement, userEvent }) => {
  const c = within(canvasElement)
  await userEvent.type(await c.findByLabelText("Email"), "jordan.lee@example.com")
  await new Promise((r) => setTimeout(r, 1200))
  await expect(c.queryByText(/Welcome back/)).toBeNull()
  await expect(c.getByLabelText("First name")).toHaveValue("")
}
export const OtherEmailPhone: Story = { ...phone, name: "Different email, contact, phone", args: { step: "contact" }, play: otherEmailPlay }
export const OtherEmailLaptop: Story = { ...laptop, name: "Different email, contact, laptop", args: { step: "contact" }, play: otherEmailPlay }
