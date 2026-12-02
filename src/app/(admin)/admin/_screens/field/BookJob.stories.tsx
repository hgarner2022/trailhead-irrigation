import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, screen } from "storybook/test"
import { UndoToastProvider } from "@/components/blocks/UndoToast"
import { BookJob, type BookJobProps } from "./BookJob"
import { EMPTY_PERSON, type CustomerChoice } from "../CustomerPicker"

// "+" > Book a job: the office's New job at phone size with 48-point controls (matrix J1 to J9). One story per branch; nothing is sent.

const meta = {
  title: "Admin/Tech view/Book a job",
  component: BookJob,
  parameters: { layout: "fullscreen" },
  globals: { viewport: { value: "phone", isRotated: false } },
  args: { open: true, onOpenChange: () => undefined, role: "tech", onOpenJob: () => undefined },
  render: (args) => (
    <UndoToastProvider>
      <BookJob {...args} />
    </UndoToastProvider>
  ),
} satisfies Meta<typeof BookJob>
export default meta
type Story = StoryObj<typeof meta>

const fresh: CustomerChoice = { chosen: undefined, isNew: true, query: "", email: "", person: { ...EMPTY_PERSON, firstName: "Maya", lastName: "Ortiz", address: "12 Elm St", town: "Erie", phone: "(303) 555-0142", email: "maya@gmail.con" } }

/** An existing customer: the service list is the real catalogue, the price rule under the select, zones, the day and times. */
export const ExistingCustomer: Story = {
  args: { customerId: "andrea", initial: { choice: "turn-on" } },
  play: async () => {
    await expect(await screen.findByText("$145 up to 8 zones, then $10 a zone")).toBeInTheDocument()
    await expect(await screen.findByRole("button", { name: /^(Add job|Book and text Andrea)$/ })).toBeEnabled()
  },
}

/** Find one: name, street or phone; "On file" customers come from the office's list. */
export const FindACustomer: Story = {
  play: async () => {
    await expect(await screen.findByLabelText("Find a customer")).toBeInTheDocument()
  },
}

/** A new customer with a mistyped email: "Did you mean maya@gmail.com?" sits under the field. */
export const NewCustomer: Story = {
  args: { initial: { choice: "repair", customer: fresh } },
  play: async () => {
    await expect(await screen.findByRole("button", { name: "Did you mean maya@gmail.com?" })).toBeInTheDocument()
  },
}

/** Season Pass first in the list, with its zones, days and how they pay; Sell pass is pinned at the bottom. */
export const SeasonPass: Story = {
  args: { customerId: "andrea", initial: { choice: "season-pass" } },
  play: async () => {
    await expect(await screen.findByRole("button", { name: "Sell pass" })).toBeDisabled()
  },
}

/** No day: nothing is sent and the job waits on Unscheduled (Day is optional). */
export const NoDay: Story = {
  args: { customerId: "andrea", initial: { choice: "repair" } },
}

/** A service with no price is quoted first: New quote is the only button. */
export const QuoteFirst: Story = {
  args: { customerId: "andrea", initial: { choice: "lights" } },
  play: async () => {
    await expect(await screen.findByRole("button", { name: "New quote" })).toBeEnabled()
    await expect(screen.queryByRole("button", { name: "Add job" })).toBeNull()
  },
}

/** No open day for this customer's town and the service's minutes: the list says so, and the job can still be booked with no day. */
export const NoOpenDay: Story = {
  args: { customerId: "andrea", initial: { choice: "repair" }, bestTimes: () => ({ rows: [] }) as unknown as ReturnType<NonNullable<BookJobProps["bestTimes"]>> },
}
