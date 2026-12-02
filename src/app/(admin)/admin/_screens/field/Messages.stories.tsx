import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fn, userEvent, within } from "storybook/test"
import { MESSAGES, MESSAGE_CLIENTS } from "./field-fixture"
import { MessagesScreen, MessageThreadScreen } from "./MessagesScreens"
import type { MessagePerson } from "./messages-model"

// Messages, the field app's third tab (Storybook only; nothing is sent): the conversations list and one thread, with their states. The data is the office's `Message` rows and every word is the office's
// (`messageMeta`, `deliveryWords`, `MessageDialog`, `pausedLine`). Messages are one-way in the office today, so no inbound reply is drawn (docs/plans/2026-12-01-field-flows.md, "Messages").
const people: MessagePerson[] = MESSAGE_CLIENTS.map((c) => ({ clientId: c.id, customerId: c.id, name: [c.firstName, c.lastName].filter(Boolean).join(" "), firstName: c.firstName, street: c.address, ...(c.phone ? { phone: c.phone } : {}), ...(c.email ? { email: c.email } : {}) }))
const admin = { role: "admin" as const, me: "me", customerIds: [] }
const nick = people.find((p) => p.clientId === "c2")!

const meta = { title: "Admin/Tech view/Messages", component: MessagesScreen, args: { messages: MESSAGES, people, viewer: admin, onOpen: fn() } } satisfies Meta<typeof MessagesScreen>
export default meta
type Story = StoryObj<typeof meta>
const phone = { globals: { viewport: { value: "phone", isRotated: false } } } as const

/** One row per customer: the name, the last message, and its kind, channel, day and how it went. The one that was not delivered is first. */
export const Conversations: Story = {
  ...phone,
  play: async ({ canvas }) => {
    // two groups (decided Dec 2 2026): the one that was not delivered waits on you; the rest are earlier. Ryan's rows name the stop's street.
    await expect(canvas.getByRole("heading", { name: "Waiting on you" })).toBeInTheDocument()
    await expect(canvas.getByRole("heading", { name: "Earlier" })).toBeInTheDocument()
    const waiting = within(canvas.getAllByRole("list")[0]!).getAllByRole("button")
    await expect(waiting[0]!).toHaveTextContent("Not delivered: Filtered by the carrier")
    await userEvent.type(canvas.getByRole("searchbox"), "larson")
    await expect(within(canvas.getAllByRole("list").at(-1)!).getAllByRole("button")).toHaveLength(1)
  },
}
export const NoMessagesYet: Story = { ...phone, args: { messages: [] }, play: async ({ canvas }) => expect(canvas.getByText("No messages yet")).toBeInTheDocument() }
export const Loading: Story = { ...phone, args: { loading: true } }
export const Failed: Story = { ...phone, args: { failed: { onRetry: fn() } }, play: async ({ canvas }) => expect(canvas.getByRole("alert")).toBeInTheDocument() }
/** No signal: the list is the phone's copy. */
export const Offline: Story = { ...phone, args: { offline: { waiting: 0 } }, play: async ({ canvas }) => expect(canvas.getByRole("status")).toHaveTextContent("No signal.") }

/** A thread: the day-set text as a quiet row, the text from the office as a bubble, and the ONE pinned Send a message. */
export const Thread: Story = {
  ...phone,
  render: () => <MessageThreadScreen person={nick} messages={MESSAGES} onBack={fn()} onOpenCustomer={fn()} onOpenVisit={fn()} visitLine="Today, any time, 153 Weld County Rd 5" onSend={fn()} />,
  play: async ({ canvas, canvasElement }) => {
    // Call is in the header; the stop the thread is about is one press away; there are no inbound replies in the office today (flagged in docs/plans/2026-12-01-field-flows.md)
    await expect(canvas.getByRole("link", { name: "Call Nick" })).toHaveAttribute("href", expect.stringContaining("tel:"))
    await expect(canvas.getByRole("button", { name: "Today, any time, 153 Weld County Rd 5" })).toBeInTheDocument()
    await expect(canvas.getByText("Trailhead: Please leave the side gate unlocked on Thursday.")).toBeInTheDocument()
    await expect(canvas.getByText(/Text from the office · text · Nov 10 · Delivered/)).toBeInTheDocument()
    await userEvent.click(canvas.getByRole("button", { name: "Send a message" }))
    const body = within(canvasElement.ownerDocument.body)
    // not the first text to this number: no opt-out line in the preview
    await userEvent.type(await body.findByRole("textbox"), "On the way.")
    await expect(body.getByText("Trailhead: On the way.")).toBeInTheDocument()
  },
}
/** The first text a number gets ends with the opt-out line (the office's rule). */
export const FirstText: Story = {
  ...phone,
  render: () => <MessageThreadScreen person={people.find((p) => p.clientId === "c6")!} messages={[]} onBack={fn()} onSend={fn()} />,
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByText("No messages yet")).toBeInTheDocument()
    await userEvent.click(canvas.getByRole("button", { name: "Send a message" }))
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.type(await body.findByRole("textbox"), "Hello.")
    await expect(body.getByText("Trailhead: Hello. Reply STOP to opt out.")).toBeInTheDocument()
  },
}
/** Texts are paused: the office's own line says so; with no email on file nothing can be sent. */
export const TextsPaused: Story = {
  ...phone,
  render: () => <MessageThreadScreen person={nick} messages={MESSAGES} paused onBack={fn()} />,
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Texts are paused and this customer has no email.")).toBeInTheDocument()
    await expect(canvas.getByRole("button", { name: "Send a message" })).toBeDisabled()
  },
}
/** No signal: the thread is the phone's copy; sending needs signal, so the button is off. */
export const ThreadOffline: Story = {
  ...phone,
  render: () => <MessageThreadScreen person={nick} messages={MESSAGES} offline={{ waiting: 0 }} onBack={fn()} />,
  play: async ({ canvas }) => expect(canvas.getByRole("button", { name: "Send a message" })).toBeDisabled(),
}
