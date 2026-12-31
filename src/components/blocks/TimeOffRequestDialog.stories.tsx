import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { TimeOffRequestDialog } from "./TimeOffRequestDialog"
import type { TimeOffRequest } from "./time-off-requests"

const request: TimeOffRequest = {
  id: "r1",
  personId: "p2",
  personName: "Aaron Lee",
  from: "2027-04-23",
  to: "2027-04-23",
  start: null,
  end: null,
  note: "Family in the city",
  state: "pending",
  inside: [
    { id: "v1", label: "Cassie, Erie" },
    { id: "v2", label: "Dana, Lafayette" },
  ],
}

const meta = {
  title: "Blocks/TimeOffRequestDialog",
  component: TimeOffRequestDialog,
  parameters: { layout: "fullscreen" },
  args: { request, open: true, onOpenChange: () => undefined, onApprove: () => undefined, onDecline: () => undefined },
} satisfies Meta<typeof TimeOffRequestDialog>
export default meta
type Story = StoryObj<typeof meta>

/** Visits are already on the day: the admin sees them before answering. */
export const WithVisitsInside: Story = {}
export const NothingBooked: Story = { args: { request: { ...request, inside: [], note: "" } } }
export const Phone: Story = { globals: { viewport: { value: "phone", isRotated: false } } }
