import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fn, userEvent, within } from "storybook/test"
import { ConversationThread } from "./ConversationThread"
import { THREAD_ERROR } from "./ConversationThread"
import { NOW, THREADS } from "./conversation-fixture"

const meta = {
  title: "Blocks/ConversationThread",
  component: ConversationThread,
  parameters: { layout: "padded" },
  args: { messages: THREADS["customer:c-andrea"]!, now: NOW, onOpenAbout: fn() },
  render: (args) => (
    <div className="max-w-md">
      <ConversationThread {...args} />
    </div>
  ),
} satisfies Meta<typeof ConversationThread>
export default meta
type Story = StoryObj<typeof meta>

/** Theirs at the left, ours at the right in navy, a separator per day, the sender, time and delivery under ours. The long link in our own text is not printed: the record button opens the same page. */
export const Default: Story = {
  globals: { viewport: { value: "laptop", isRotated: false } },
  play: async ({ canvas, args }) => {
    await expect(canvas.queryByText(/account\/visits/)).toBeNull()
    await userEvent.click(canvas.getByRole("button", { name: "Open visit" }))
    await expect(args.onOpenAbout).toHaveBeenCalledWith({ type: "visit", id: "v-ash" })
  },
}
export const Phone: Story = { globals: { viewport: { value: "phone", isRotated: false } } }

/** Not delivered reads in the warning tone with the reason. */
export const Undelivered: Story = {
  args: { messages: THREADS["customer:c-sam"]! },
  globals: { viewport: { value: "laptop", isRotated: false } },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText(/Not delivered: Filtered by the carrier/)).toHaveClass("text-warning")
  },
}

/** The customer replied STOP: their word is shown as it came. */
export const Stop: Story = { args: { messages: THREADS["customer:c-dana"]! }, globals: { viewport: { value: "laptop", isRotated: false } } }

/** A number no customer has. */
export const UnknownNumber: Story = { args: { messages: THREADS["phone:+17205550999"]! }, globals: { viewport: { value: "laptop", isRotated: false } } }

export const Loading: Story = { args: { messages: [], loading: true }, globals: { viewport: { value: "laptop", isRotated: false } } }
export const Failed: Story = { args: { messages: [], error: THREAD_ERROR, onRetry: fn() }, globals: { viewport: { value: "laptop", isRotated: false } } }

/** An office reply that practice mode kept from going out reads "Not sent", in the ordinary tone, and stays in the thread. */
export const NotSent: Story = {
  args: { messages: THREADS["customer:c-sam"]!.map((m) => (m.direction === "out" ? { ...m, delivery: { label: "Not sent" as const, reason: null, trouble: false } } : m)) },
  globals: { viewport: { value: "phone", isRotated: false } },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getAllByText(/Not sent/).length).toBeGreaterThan(0)
  },
}
