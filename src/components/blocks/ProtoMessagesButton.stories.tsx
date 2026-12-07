import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fn } from "storybook/test"
import { ProtoMessagesButton } from "./ProtoMessagesButton"

const meta = {
  title: "Blocks/ProtoMessagesButton",
  component: ProtoMessagesButton,
  parameters: { layout: "padded" },
  args: { count: 3, onOpen: fn() },
} satisfies Meta<typeof ProtoMessagesButton>
export default meta
type Story = StoryObj<typeof meta>

/** The prototypes' own Messages icon with the count of conversations waiting for a reply (the live admin's is MessagesButton). */
export const Waiting: Story = {
  play: async ({ canvas }) => expect(canvas.getByRole("button", { name: "Messages, 3 unread" })).toBeInTheDocument(),
}
export const None: Story = { args: { count: 0 }, play: async ({ canvas }) => expect(canvas.getByRole("button", { name: "Messages" })).toBeInTheDocument() }
