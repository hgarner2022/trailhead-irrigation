import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fn } from "storybook/test"
import { MessagesButton } from "./MessagesButton"

const meta = {
  title: "Blocks/MessagesButton",
  component: MessagesButton,
  parameters: { layout: "padded" },
  args: { unread: 2, onClick: fn() },
} satisfies Meta<typeof MessagesButton>
export default meta
type Story = StoryObj<typeof meta>

/** The top bar's Messages icon with the count of conversations that have an unread reply. */
export const Unread: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Messages, 2 unread" })).toBeInTheDocument()
    await expect(canvas.getByText("2")).toBeInTheDocument()
  },
}
export const None: Story = { args: { unread: 0 }, play: async ({ canvas }) => expect(canvas.getByRole("button", { name: "Messages" })).toBeInTheDocument() }
export const Many: Story = { args: { unread: 140 } }
