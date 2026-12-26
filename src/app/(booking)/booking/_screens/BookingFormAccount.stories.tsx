import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fn, userEvent } from "storybook/test"
import { andrea, andreaTwoProperties } from "@/app/(account)/account/_screens/account-fixtures"
import { accountOnFile } from "@/lib/booking/account-on-file"
import { DEFAULT_SERVICE_AREA_DETAILS } from "@/lib/settings/service-area"
import { BookingForm } from "./BookingForm"

// A SIGNED-IN CUSTOMER ON THE ADDRESS STEP (the owner, Dec 23 2026: "shouldn't we already know their address if it's on file"). This is what the live form shows someone who presses Book a visit in their
// account: the properties on file as choices, the first one chosen, and "Use a different address" under them, which opens the address box. Nothing is sent.
const phone = { globals: { viewport: { value: "phone", isRotated: false } } } as const
const laptop = { globals: { viewport: { value: "laptop", isRotated: false } } } as const
const one = accountOnFile(andrea, DEFAULT_SERVICE_AREA_DETAILS)
const two = accountOnFile(andreaTwoProperties, DEFAULT_SERVICE_AREA_DETAILS)

const meta = {
  title: "Customer/Signed-in booking, address on file",
  component: BookingForm,
  parameters: {
    layout: "fullscreen",
    docs: { description: { component: "A signed-in customer's Address step: their property (or properties) on file, the first chosen, and a different address. Contact starts with their own details. Each story at 375 and 1280." } },
  },
  args: { onBooked: fn(), known: () => null, account: one },
} satisfies Meta<typeof BookingForm>
export default meta
type Story = StoryObj<typeof meta>

const on = (args: Story["args"], name: string, extra: Partial<Story> = {}): { phone: Story; laptop: Story } => ({
  phone: { ...phone, name: `${name}, phone`, args, ...extra },
  laptop: { ...laptop, name: `${name}, laptop`, args, ...extra },
})

/** 1. One property: it is chosen, and Continue works at once. */
const single = on({}, "1 One property", {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("radio", { name: /480 Briggs St/ })).toBeChecked()
    await expect(canvas.queryByRole("combobox", { name: "Street address" })).toBeNull()
  },
})
export const OnePropertyPhone: Story = { ...single.phone }
export const OnePropertyLaptop: Story = { ...single.laptop }

/** 2. Two properties: the first is chosen. */
const pair = on({ account: two }, "2 Two properties", {
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole("radio")).toHaveLength(3)
    await expect(canvas.getByRole("radio", { name: /480 Briggs St/ })).toBeChecked()
  },
})
export const TwoPropertiesPhone: Story = { ...pair.phone }
export const TwoPropertiesLaptop: Story = { ...pair.laptop }

/** 3. A different address: the box every visitor gets, under the choices. */
const different = on({}, "3 A different address", {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("radio", { name: "Use a different address" }))
    await expect(canvas.getByRole("combobox", { name: "Street address" })).toHaveValue("")
  },
})
export const DifferentAddressPhone: Story = { ...different.phone }
export const DifferentAddressLaptop: Story = { ...different.laptop }

/** 4. Continue with nothing given for the different address: the message sits under its field. */
const missing = on({}, "4 A different address, missing", {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("radio", { name: "Use a different address" }))
    await userEvent.click(canvas.getByRole("button", { name: "Continue" }))
    await expect(canvas.getByText("Pick your address from the list.")).toBeInTheDocument()
  },
})
export const MissingPhone: Story = { ...missing.phone }
export const MissingLaptop: Story = { ...missing.laptop }

/** 5. Contact: their own name, email and phone are filled in, and every one can be changed. */
const contact = on({ initial: { step: "contact", service: "repair", fields: { access: "no" }, picks: { visit: { day: "2027-04-19", start: "10:30" } } } }, "5 Contact", {
  play: async ({ canvas }) => {
    await expect(canvas.getByLabelText("First name")).toHaveValue("Andrea")
    await expect(canvas.getByLabelText("Phone")).toHaveValue("(970) 555-0123")
  },
})
export const ContactPhone: Story = { ...contact.phone }
export const ContactLaptop: Story = { ...contact.laptop }
