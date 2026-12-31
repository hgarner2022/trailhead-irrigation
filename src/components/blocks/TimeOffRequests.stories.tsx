import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { TimeOffRequests } from "./TimeOffRequests"
import type { TimeOffRequest } from "./time-off-requests"

// SAMPLE requests: one waiting, two approved, one declined with the admin's line.
const who = { personId: "p2", personName: "Aaron Lee" }
const list: TimeOffRequest[] = [
  { ...who, id: "r1", from: "2027-04-23", to: "2027-04-23", start: null, end: null, note: "Family in the city", state: "pending" },
  { ...who, id: "r2", from: "2027-05-03", to: "2027-05-05", start: null, end: null, note: "", state: "approved" },
  { ...who, id: "r3", from: "2027-04-30", to: "2027-04-30", start: 720, end: 840, note: "Dentist", state: "approved" },
  { ...who, id: "r4", from: "2027-04-16", to: "2027-04-16", start: null, end: null, note: "", state: "declined", declineNote: "We have six turn-ons that day. Can you take the Monday?" },
]

const meta = {
  title: "Blocks/TimeOffRequests",
  component: TimeOffRequests,
  parameters: { layout: "padded" },
  args: { list, audience: "mine", onRemove: () => undefined, onReview: () => undefined, none: "None" },
  render: (args) => (
    <div className="max-w-xl">
      <TimeOffRequests {...args} />
    </div>
  ),
} satisfies Meta<typeof TimeOffRequests>
export default meta
type Story = StoryObj<typeof meta>

/** A person's own list, on Profile. */
export const Mine: Story = {}
/** What an admin sees on the person's row in Settings, People. */
export const Approver: Story = { args: { audience: "approver", list: list.filter((r) => r.state !== "declined") } }
export const None: Story = { args: { list: [] } }
export const Phone: Story = { globals: { viewport: { value: "phone", isRotated: false } } }
