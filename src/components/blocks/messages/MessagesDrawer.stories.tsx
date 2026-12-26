import { useState } from "react"
import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fn, userEvent, within } from "storybook/test"
import { MessagesDrawer } from "./MessagesDrawer"
import { initialUnread } from "./conversation-model"
import { messages, people, sample, viewer } from "./messages-sample"

// The office's Messages drawer (Jobber's web message centre), alone, on three small sample conversations: the list (search, Unread, rows with the red dot), a thread (bubbles, the record button under our bubble, a link never printed,
// More and Call, the box in the footer), a customer who texted STOP and a number no customer has. The phone's Messages tab draws the same list, bubbles and box in its own container.
function Live({ start = null, unreadStart }: { start?: string | null; unreadStart?: ReadonlySet<string> }) {
  const [thread, setThread] = useState<string | null>(start)
  const [all, setAll] = useState(messages)
  const [unread, setUnread] = useState<ReadonlySet<string>>(unreadStart ?? initialUnread(messages, people, []))
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  return (
    <MessagesDrawer
      open
      onOpenChange={fn()}
      thread={thread}
      onThread={setThread}
      messages={all}
      people={people}
      viewer={viewer}
      unread={unread}
      drafts={drafts}
      today="2026-11-12"
      onDraft={(id, v) => setDrafts((d) => ({ ...d, [id]: v }))}
      onSend={(id, text) => setAll((m) => [...m, sample(`s${m.length}`, id, "2026-11-12T18:27:00Z", text, { kind: "note", sentBy: "Ryan" })])}
      onRead={(id) => setUnread((u) => new Set([...u].filter((x) => x !== id)))}
      onMarkUnread={(id) => setUnread((u) => new Set([...u, id]))}
      onOpenCustomer={fn()}
      canOpenVisit={() => true}
      onOpenVisit={fn()}
      onNewCustomer={fn()}
    />
  )
}

const meta = { title: "Blocks/Messages drawer", component: MessagesDrawer, parameters: { layout: "fullscreen" }, args: { open: true, onOpenChange: fn(), thread: null, onThread: fn(), messages, people, viewer, unread: new Set<string>(), drafts: {}, today: "2026-11-12", onDraft: fn(), onSend: fn(), onRead: fn(), onMarkUnread: fn() } } satisfies Meta<typeof MessagesDrawer>
export default meta
type Story = StoryObj<typeof meta>
const laptop = { viewport: { value: "laptop", isRotated: false } }
const body = (el: HTMLElement) => within(el.ownerDocument.body)

export const List: Story = {
  globals: laptop,
  render: () => <Live />,
  play: async ({ canvasElement }) => {
    const d = await body(canvasElement).findByRole("dialog")
    await expect(within(d).getAllByRole("button").filter((b) => b.querySelector("[data-slot=unread-dot]"))).toHaveLength(3)
  },
}
export const Thread: Story = {
  globals: laptop,
  render: () => <Live start="c1" />,
  play: async ({ canvasElement }) => {
    const d = within(await body(canvasElement).findByRole("dialog"))
    await expect(await d.findByText("Gate will be unlocked.")).toBeInTheDocument()
    await expect(d.getByRole("button", { name: "Open visit" })).toBeInTheDocument()
    await userEvent.type(d.getByRole("textbox", { name: "Text to Nick" }), "Thanks.")
    await userEvent.click(d.getByRole("button", { name: "Send the text" }))
    await expect(await d.findByText("Hey, this is Ryan with Trailhead Lawn & Irrigation. Thanks.")).toBeInTheDocument()
  },
}
export const OptedOut: Story = {
  globals: laptop,
  render: () => <Live start="c2" />,
  play: async ({ canvasElement }) => {
    const d = within(await body(canvasElement).findByRole("dialog"))
    await expect(await d.findByText("This customer replied STOP, so no texts can go until they reply START.")).toBeInTheDocument()
    await expect(d.queryByRole("textbox")).toBeNull()
  },
}
export const UnknownNumber: Story = {
  globals: laptop,
  render: () => <Live start="unknown-1" />,
  play: async ({ canvasElement }) => {
    const d = within(await body(canvasElement).findByRole("dialog"))
    await expect(await d.findByRole("heading", { name: "Unknown" })).toBeInTheDocument()
    await expect(d.getByRole("button", { name: "New customer" })).toBeInTheDocument()
  },
}
