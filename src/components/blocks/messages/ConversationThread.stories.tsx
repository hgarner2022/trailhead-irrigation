import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fn } from "storybook/test"
import { ThreadBody } from "./ConversationThread"
import { messages } from "./messages-sample"

// The thread's body, shared by the phone's thread and the office's drawer: the bubbles with the record button under our newest bubble about a visit, job or invoice, or "No messages yet".
const meta = { title: "Blocks/Conversation thread", component: ThreadBody, args: { thread: messages.filter((m) => m.clientId === "c1"), today: "2026-11-12", canOpenVisit: () => true, onOpenVisit: fn() } } satisfies Meta<typeof ThreadBody>
export default meta
type Story = StoryObj<typeof meta>

export const Thread: Story = { play: async ({ canvas }) => expect(canvas.getByRole("button", { name: "Open visit" })).toBeInTheDocument() }
export const Empty: Story = { args: { thread: [] }, play: async ({ canvas }) => expect(canvas.getByText("No messages yet")).toBeInTheDocument() }
