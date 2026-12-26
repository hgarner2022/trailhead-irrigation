import { useState } from "react"
import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fn, userEvent, within } from "storybook/test"
import type { Message } from "@/lib/admin/types"
import { MESSAGES, NOW, RYAN_STOPS, STOPS, TODAY, addPhoto } from "./field-fixture"
import { FieldApp } from "./FieldApp"
import { minutesAt } from "./field-model"
import { initialUnread, threadOf, type MessagePerson } from "./messages-model"
import { MessagesScreen } from "./MessagesScreens"
import { MessageThreadScreen } from "./MessageThreadScreen"
import { INITIALLY_READ } from "@/lib/admin/fixtures/world-messages"
import { messagePeople } from "./field-app-lists"

// Messages, the field app's fourth tab (Storybook only; nothing is sent): Jobber's two-way message centre. The list is one row per conversation with a red dot where the customer wrote last; the thread is texts both ways with the
// reply box pinned at the bottom. Every word is the office's. The customers' replies are sample data: the live system cannot receive them yet (docs/plans/2026-12-04-messages-two-way-research.md).
const people: MessagePerson[] = messagePeople()
const admin = { role: "admin" as const, me: "me", customerIds: [] }
const nick = people.find((p) => p.clientId === "c2")!
const unread = initialUnread(MESSAGES, people, INITIALLY_READ)

const meta = { title: "Admin/Tech view/Messages", component: MessagesScreen, args: { messages: MESSAGES, people, viewer: admin, unread, onOpen: fn(), onCompose: fn() } } satisfies Meta<typeof MessagesScreen>
export default meta
type Story = StoryObj<typeof meta>
const phone = { globals: { viewport: { value: "phone", isRotated: false } } } as const

/** One row per conversation, newest first: a red dot where the customer wrote last, the street and number, the first line of the newest text. */
export const Conversations: Story = {
  ...phone,
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("searchbox", { name: "Search by name or street" })).toBeInTheDocument()
    const rows = within(canvas.getByRole("list", { name: "Conversations" })).getAllByRole("button")
    await expect(rows.filter((r) => r.querySelector("[data-slot=unread-dot]"))).toHaveLength(unread.size)
    await expect(canvas.getByRole("button", { name: "Send a message" })).toBeInTheDocument()
    await userEvent.type(canvas.getByRole("searchbox"), "nick larson")
    await expect(within(canvas.getByRole("list", { name: "Conversations" })).getAllByRole("button")).toHaveLength(1)
  },
}
/** The Unread chip keeps the red dots. */
export const UnreadOnly: Story = {
  ...phone,
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: /Unread/ }))
    const rows = within(canvas.getByRole("list", { name: "Conversations" })).getAllByRole("button")
    await expect(rows).toHaveLength(unread.size)
  },
}
export const NoMessagesYet: Story = { ...phone, args: { messages: [] }, play: async ({ canvas }) => expect(canvas.getByText("No messages yet")).toBeInTheDocument() }
export const Loading: Story = { ...phone, args: { loading: true } }
export const Failed: Story = { ...phone, args: { failed: { onRetry: fn() } }, play: async ({ canvas }) => expect(canvas.getByRole("alert")).toBeInTheDocument() }
/** No signal: the list is the phone's copy. */
export const Offline: Story = { ...phone, args: { offline: { waiting: 0 } }, play: async ({ canvas }) => expect(canvas.getByRole("status")).toHaveTextContent("No signal.") }

/** A thread that keeps its own messages and draft, as the app does. */
function Live({ person, start = MESSAGES, paused, offline, focusComposer, onNewCustomer }: { person: MessagePerson; onNewCustomer?: () => void; start?: readonly Message[]; paused?: boolean; offline?: { waiting: number }; focusComposer?: boolean }) {
  const [messages, setMessages] = useState<Message[]>([...start])
  const [draft, setDraft] = useState("")
  return (
    <MessageThreadScreen
      person={person}
      messages={messages}
      today="2026-11-12"
      draft={draft}
      onDraft={setDraft}
      onBack={fn()}
      onOpenCustomer={fn()}
      onMarkUnread={fn()}
      onNewCustomer={onNewCustomer}
      canOpenVisit={() => true}
      onOpenVisit={fn()}
      paused={paused}
      offline={offline}
      focusComposer={focusComposer}
      onSend={(text) => setMessages((all) => [...all, { id: `s${all.length}`, clientId: person.clientId, channel: "sms", kind: "note", body: text, at: "2026-11-12T18:20:00Z", status: "sent", sentBy: "Ryan" }])}
    />
  )
}

/** Nick's thread: our day-set text and Ryan's note on the right, Nick's answer on the left; the reply box is pinned at the bottom. Typing counts, Send adds a bubble and clears the box. */
export const Thread: Story = {
  ...phone,
  render: () => <Live person={nick} />,
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: "Call Nick" })).toHaveAttribute("href", expect.stringContaining("tel:"))
    await expect(canvas.queryByRole("button", { name: "Send a message" })).not.toBeInTheDocument()
    await expect(canvas.getByText("Gate will be unlocked.")).toBeInTheDocument()
    await expect(canvas.getAllByText(/Ryan · 11:30 am · Delivered/).length).toBeGreaterThan(0)
    const box = canvas.getByRole("textbox", { name: "Text to Nick" })
    await expect(box).toHaveAttribute("placeholder", "What do you want to tell Nick?")
    await expect(canvas.getByText("0 of 160, one text")).toBeInTheDocument()
    await userEvent.type(box, "On the way.")
    await expect(canvas.getByText("63 of 160, one text")).toBeInTheDocument()
    await userEvent.click(canvas.getByRole("button", { name: "Send the text" }))
    await expect(canvas.getByText("Hey, this is Ryan with Trailhead Lawn & Irrigation. On the way.")).toBeInTheDocument()
    await expect(box).toHaveValue("")
    await expect(canvas.getByText("0 of 160, one text")).toBeInTheDocument()
    await expect(canvas.getByText(/Ryan · 11:20 am · Sent/)).toBeInTheDocument()
  },
}
/** The first text a number gets ends with the opt-out line (the office's rule): it counts. */
export const FirstText: Story = {
  ...phone,
  render: () => <Live person={people.find((p) => p.phone && threadOf(MESSAGES, p.clientId).length === 0)!} start={[]} />,
  play: async ({ canvas }) => {
    await expect(canvas.getByText("No messages yet")).toBeInTheDocument()
    await userEvent.type(canvas.getByRole("textbox"), "Hello.")
    await expect(canvas.getByText("Hey, this is Ryan with Trailhead Lawn & Irrigation. Hello. Reply STOP to opt out.".length + " of 160, one text")).toBeInTheDocument()
    await userEvent.click(canvas.getByRole("button", { name: "Send the text" }))
    await expect(canvas.getByText("Hey, this is Ryan with Trailhead Lawn & Irrigation. Hello. Reply STOP to opt out.")).toBeInTheDocument()
  },
}
/** A Text button anywhere in the app opens the thread with the reply box focused. */
export const FocusedFromText: Story = {
  ...phone,
  render: () => <Live person={nick} focusComposer />,
  play: async ({ canvas }) => expect(canvas.getByRole("textbox", { name: "Text to Nick" })).toHaveFocus(),
}
/** A text from a number that is no customer's: titled Unknown with the number under it (as the backend names it), no reply box (the backend cannot reply to a non-customer yet), no Open customer; the way forward is the app's own New customer. */
const addNew = fn()
export const UnknownNumber: Story = {
  ...phone,
  render: () => <Live person={people.find((p) => p.clientId.startsWith("unknown"))!} onNewCustomer={addNew} />,
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole("heading", { level: 1, name: "Unknown" })).toBeInTheDocument()
    await expect(canvas.getByText("Hi, do you do fall blowouts in Niwot?")).toBeInTheDocument()
    await expect(canvas.queryByRole("textbox")).not.toBeInTheDocument()
    await expect(canvas.queryByRole("button", { name: "Send the text" })).not.toBeInTheDocument()
    await userEvent.click(canvas.getByRole("button", { name: "New customer" }))
    await expect(addNew).toHaveBeenCalled()
    await userEvent.click(canvas.getByRole("button", { name: "More" }))
    const sheet = within(canvasElement.ownerDocument.body)
    await expect(await sheet.findByRole("button", { name: "Mark as unread" })).toBeInTheDocument()
    await expect(sheet.queryByRole("button", { name: "Open customer" })).not.toBeInTheDocument()
  },
}
/** A customer who texted STOP: their STOP is in the thread, the box is replaced by the office's own refusal word for word, and Call stays. */
export const OptedOut: Story = {
  ...phone,
  render: () => <Live person={people.find((p) => p.clientId === "c65")!} />,
  play: async ({ canvas }) => {
    await expect(canvas.getByText("STOP")).toBeInTheDocument()
    await expect(canvas.getByText("This customer replied STOP, so no texts can go until they reply START.")).toBeInTheDocument()
    await expect(canvas.queryByRole("textbox")).not.toBeInTheDocument()
    await expect(canvas.queryByRole("button", { name: "Send the text" })).not.toBeInTheDocument()
    await expect(canvas.getByRole("link", { name: /^Call / })).toHaveAttribute("href", expect.stringContaining("tel:"))
  },
}
/** A link in our text is not printed: the words stand, the whole text stays the bubble's accessible description, and "Open visit" sits under OUR bubble, never under the customer's reply that came after it. */
export const LinkBecomesAButton: Story = {
  ...phone,
  render: () => <Live person={nick} />,
  play: async ({ canvas, canvasElement }) => {
    const ours = [...canvasElement.querySelectorAll<HTMLElement>("[data-slot=bubble][data-side=out]")]
    for (const b of ours) await expect(b.querySelector("p")!.textContent).not.toMatch(/https?:/)
    const withLink = ours.filter((b) => b.querySelector("p")!.hasAttribute("aria-description"))
    await expect(withLink.length).toBeGreaterThan(0)
    for (const b of withLink) await expect(b.querySelector("p")!.getAttribute("aria-description")).toMatch(/https:\/\/www\.trailheadirrigation\.com\/account\/visits\//)
    const buttons = canvas.getAllByRole("button", { name: "Open visit" })
    for (const b of buttons) await expect(b.closest("[data-slot=bubble]")).toHaveAttribute("data-side", "out")
    const reply = canvas.getByText("Gate will be unlocked.").closest("[data-slot=bubble]") as HTMLElement
    await expect(within(reply).queryByRole("button")).toBeNull()
  },
}
/** Texts are paused with no email on file: the office's own line replaces the box. */
export const TextsPaused: Story = {
  ...phone,
  render: () => <Live person={{ ...nick, email: undefined }} paused />,
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Texts are paused and this customer has no email.")).toBeInTheDocument()
    await expect(canvas.queryByRole("textbox")).not.toBeInTheDocument()
  },
}
/** Texts are paused but there is an email: the box stays and says where it goes. */
export const TextsPausedWithEmail: Story = {
  ...phone,
  render: () => <Live person={{ ...nick, email: "nick@example.com" }} paused />,
  play: async ({ canvas }) => expect(canvas.getByText("Texts are paused. This goes by email to nick@example.com.")).toBeInTheDocument(),
}
/** No signal: reading is the phone's copy; Send is off. */
export const ThreadOffline: Story = {
  ...phone,
  render: () => <Live person={nick} offline={{ waiting: 0 }} />,
  play: async ({ canvas }) => {
    await userEvent.type(canvas.getByRole("textbox"), "Hi")
    await expect(canvas.getByRole("button", { name: "Send the text" })).toBeDisabled()
  },
}
/** No mobile number on file. */
export const NoNumber: Story = {
  ...phone,
  render: () => <Live person={{ ...nick, phone: undefined }} />,
  play: async ({ canvas }) => expect(canvas.getByText("No mobile number on file")).toBeInTheDocument(),
}
/** The one whose text the carrier filtered: the office's words, in the warning colour. */
export const NotDelivered: Story = {
  ...phone,
  render: () => <Live person={people.find((p) => p.clientId === "c5")!} />,
  play: async ({ canvas }) => expect(canvas.getAllByText(/Not delivered: Filtered by the carrier/).length).toBeGreaterThan(0),
}

// The same screens inside the phone app's frame (header, tab bar), for looking at: no play, so they stay as they open.
const inApp = { stops: STOPS, day: TODAY, now: minutesAt(NOW), photos: [] as never[], addPhoto }
/** Aaron's Messages in the app: one red dot, one on the tab. */
export const InTheAppTech: StoryObj<typeof FieldApp> = { ...phone, render: () => <FieldApp {...inApp} start={{ at: "tab", tab: "messages" }} /> }
/** Nick's thread in the app, as Aaron. */
export const InTheAppThreadTech: StoryObj<typeof FieldApp> = { ...phone, render: () => <FieldApp {...inApp} start={{ at: "thread", id: "c2", focus: true }} /> }
/** Ryan's Messages: every conversation, three red dots. */
export const InTheAppRyan: StoryObj<typeof FieldApp> = { ...phone, render: () => <FieldApp {...inApp} role="admin" stops={RYAN_STOPS} start={{ at: "tab", tab: "messages" }} /> }
/** Josh's thread in the app, as Ryan. */
export const InTheAppThreadRyan: StoryObj<typeof FieldApp> = { ...phone, render: () => <FieldApp {...inApp} role="admin" stops={RYAN_STOPS} start={{ at: "thread", id: "c75" }} /> }
/** Andrea Dalton's thread: one repair, paid. */
export const InTheAppThreadAndrea: StoryObj<typeof FieldApp> = { ...phone, render: () => <FieldApp {...inApp} role="admin" stops={RYAN_STOPS} start={{ at: "thread", id: "c100" }} /> }
/** Paul Anderson's thread: the day-before text was filtered by the carrier. */
export const InTheAppThreadNotDelivered: StoryObj<typeof FieldApp> = { ...phone, render: () => <FieldApp {...inApp} start={{ at: "thread", id: "c5" }} /> }
/** The Season Pass customer's thread (Christopher Bishop). */
export const InTheAppThreadPass: StoryObj<typeof FieldApp> = { ...phone, render: () => <FieldApp {...inApp} start={{ at: "thread", id: "c3" }} /> }
/** The customer who texted STOP, in the app: the box is the office's refusal. */
export const InTheAppThreadOptedOut: StoryObj<typeof FieldApp> = { ...phone, render: () => <FieldApp {...inApp} role="admin" stops={RYAN_STOPS} start={{ at: "thread", id: "c65" }} /> }
/** A number no customer has, in the app: Unknown, the number under it, New customer in place of the box. */
export const InTheAppThreadUnknown: StoryObj<typeof FieldApp> = { ...phone, render: () => <FieldApp {...inApp} role="admin" stops={RYAN_STOPS} start={{ at: "thread", id: "unknown-1" }} /> }
