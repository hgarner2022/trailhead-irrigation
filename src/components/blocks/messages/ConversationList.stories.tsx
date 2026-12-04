import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fn, userEvent, within } from "storybook/test"
import { ConversationList } from "./ConversationList"
import { initialUnread } from "./conversation-model"
import { messages, people, viewer } from "./messages-sample"

// The list of conversations, the phone's Messages tab and the office's drawer: one row per customer, a red dot where the customer wrote last and nobody has opened it, search and the Unread chip.
const meta = { title: "Blocks/Conversation list", component: ConversationList, args: { messages, people, viewer, unread: initialUnread(messages, people, []), onOpen: fn(), today: "2026-11-12" } } satisfies Meta<typeof ConversationList>
export default meta
type Story = StoryObj<typeof meta>

export const Rows: Story = {
  play: async ({ canvas }) => {
    await expect(within(canvas.getByRole("list", { name: "Conversations" })).getAllByRole("button")).toHaveLength(3)
    await userEvent.type(canvas.getByRole("searchbox"), "nick")
    await expect(within(canvas.getByRole("list", { name: "Conversations" })).getAllByRole("button")).toHaveLength(1)
  },
}
export const Empty: Story = { args: { messages: [] }, play: async ({ canvas }) => expect(canvas.getByText("No messages yet")).toBeInTheDocument() }
