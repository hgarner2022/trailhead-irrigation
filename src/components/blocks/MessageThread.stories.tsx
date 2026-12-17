import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import snapshot from "@/lib/admin/fixtures/snapshot.json"
import type { AdminData } from "@/lib/admin/types"
import { MessageThread } from "./MessageThread"

// Andrea's messages from the snapshot: the confirmation by email, the date
// and the reminder by text, the receipt by email. One-way: nothing to type.
const data = snapshot as AdminData
const andrea = data.messages.filter((m) => m.clientId === "c100")
const bounced = data.messages.filter((m) => m.status === "bounced")

const meta = {
  title: "Blocks/MessageThread",
  component: MessageThread,
  parameters: { layout: "padded" },
  args: { messages: andrea },
  decorators: [(Story) => <div className="max-w-md"><Story /></div>],
} satisfies Meta<typeof MessageThread>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

/** A confirmation that bounced, in the warning colour: the one Hannah calls about. */
export const Bounced: Story = {
  args: { messages: bounced },
}

export const Empty: Story = {
  args: { messages: [] },
}

/** A card refund the office made: the refund receipt by email (kind `refund`), after the receipt it reverses. */
export const WithRefundReceipt: Story = {
  args: {
    messages: [
      { id: "m-refund", clientId: "c100", channel: "email", kind: "refund", body: "Refund: $145 to your Visa ending 4242 for your repair at 480 Briggs St", at: "2027-05-07T20:00:00Z", status: "sent" },
      ...andrea,
    ],
  },
}

/** The same on a phone. */
export const WithRefundReceiptOnAPhone: Story = {
  ...WithRefundReceipt,
  globals: { viewport: { value: "phone", isRotated: false } },
}
