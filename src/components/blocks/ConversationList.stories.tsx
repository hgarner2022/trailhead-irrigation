import { useState } from "react"
import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fn } from "storybook/test"
import { ConversationList, LIST_ERROR, type ConversationListProps } from "./ConversationList"
import { CONVERSATIONS, NOW } from "./conversation-fixture"

function Stateful(props: ConversationListProps) {
  const [q, setQ] = useState(props.q)
  const [unreadOnly, setUnreadOnly] = useState(props.unreadOnly)
  const rows = props.rows.filter((r) => (!unreadOnly || r.unread) && (!q || r.name.toLowerCase().includes(q.toLowerCase())))
  return <ConversationList {...props} rows={rows} q={q} onQ={setQ} unreadOnly={unreadOnly} onUnreadOnly={setUnreadOnly} />
}

const meta = {
  title: "Blocks/ConversationList",
  component: ConversationList,
  parameters: { layout: "padded" },
  args: { rows: CONVERSATIONS, now: NOW, q: "", onQ: fn(), unreadOnly: false, onUnreadOnly: fn(), onOpen: fn() },
  render: (args) => (
    <div className="max-w-md">
      <Stateful {...args} />
    </div>
  ),
} satisfies Meta<typeof ConversationList>
export default meta
type Story = StoryObj<typeof meta>

/** Newest first: a red dot and a heavier name while the customer wrote last; the time today, the short date after; Unknown for a number no customer has. */
export const Default: Story = { globals: { viewport: { value: "laptop", isRotated: false } } }
export const Phone: Story = { globals: { viewport: { value: "phone", isRotated: false } } }

/** The Unread filter keeps the two conversations with a reply nobody has opened. */
export const Unread: Story = {
  args: { unreadOnly: true },
  globals: { viewport: { value: "laptop", isRotated: false } },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole("button", { name: /Unread:/ })).toHaveLength(2)
    await expect(canvas.queryByText("Percy Dunn")).toBeNull()
  },
}

/** A manager's rows carry the street and phone; a tech's rows (no phone, no street) do not. */
export const Tech: Story = { args: { rows: CONVERSATIONS.map((c) => ({ ...c, phone: null, street: null })) }, globals: { viewport: { value: "laptop", isRotated: false } } }

export const Loading: Story = { args: { rows: [], loading: true }, globals: { viewport: { value: "laptop", isRotated: false } } }

/** A read that failed says so in the API's words, with Try again. */
export const Failed: Story = { args: { rows: [], error: LIST_ERROR, onRetry: fn() }, globals: { viewport: { value: "laptop", isRotated: false } } }

/** Nothing yet: only the search and the filter, no words. */
export const Empty: Story = { args: { rows: [] }, globals: { viewport: { value: "laptop", isRotated: false } } }
