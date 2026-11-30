import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, within } from "storybook/test"
import { BookingForm } from "./BookingForm"

// Checks from the customer journeys audit (docs/audit/2026-11-30/customer-journeys.md): each story is hidden and holds one play that walks a journey
// the way a customer would and asserts the fix. Nothing is sent.

const phone = { globals: { viewport: { value: "phone", isRotated: false } } } as const
const HIDDEN = ["!dev", "!autodocs"]

const meta = {
  title: "Customer/Booking form/Journey checks",
  component: BookingForm,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof BookingForm>
export default meta
type Story = StoryObj<typeof meta>

/** Need a quote?, then Back: the service step is a booking again, so the counter reads Step 2 of 7 and a repair goes on to Details. */
export const BackFromQuoteIsABookingAgain: Story = {
  ...phone,
  tags: HIDDEN,
  play: async ({ canvasElement, userEvent }) => {
    const c = within(canvasElement)
    await userEvent.type(await c.findByRole("combobox", { name: "Street address" }), "123")
    await userEvent.click((await c.findAllByRole("option"))[0]!)
    await userEvent.click(await c.findByRole("button", { name: "Continue" }))
    await userEvent.click(await c.findByRole("button", { name: "Need a quote? Request one" }))
    await expect(await c.findByText("Step 2 of 4")).toBeInTheDocument()
    await userEvent.click(c.getByRole("button", { name: "Back" }))
    await expect(await c.findByRole("heading", { level: 1, name: "Service" })).toBeInTheDocument()
    await expect(await c.findByText("Step 2 of 7")).toBeInTheDocument()
    await userEvent.click(await c.findByRole("button", { name: /^Sprinkler repair/ }))
    await userEvent.click(c.getByRole("button", { name: "Continue" }))
    await expect(await c.findByRole("heading", { level: 1, name: "Details" })).toBeInTheDocument()
    await expect(c.getByText("Step 3 of 7")).toBeInTheDocument()
  },
}
