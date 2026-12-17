import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, waitFor, within } from "storybook/test"
import snapshot from "@/lib/admin/fixtures/snapshot.json"
import type { AdminData, Attention, Client } from "@/lib/admin/types"
import { AdminShell } from "@/components/blocks/AdminShell"
import { fakeActions } from "@/components/blocks/conversation-fixture"
import { PageHeader } from "@/components/blocks/PageHeader"
import { HomeScreen } from "./HomeScreen"
import { RecordHost } from "./RecordHost"
import type { VisitActions } from "./visit-actions-types"

// The Messages drawer in the real admin frame (docs/plans/2026-12-04-two-way-texting-backend.md): the top bar's icon with its badge, the ONE docked panel
// with the list, a thread, the composer pinned in its footer, and Home's "{Name} texted: ..." row that opens a thread. The actions are in memory.

const TODAY = "2026-12-04T19:00:00Z"
const snap = snapshot as AdminData
const client = (id: string, firstName: string, lastName: string, phone: string, email?: string): Client => ({ id, firstName, lastName, phone, email, town: "Erie", jobberUrl: "", hasPass: false, app: true })
const clients = [client("c-andrea", "Andrea", "Reyes", "+17205550141", "andrea@example.com"), client("c-percy", "Percy", "Dunn", "+17205550177"), client("c-dana", "Dana", "Cole", "+17205550123"), client("c-sam", "Sam", "Ortiz", "+17205550188")]
const reply: Attention = { kind: "text-reply", key: "customer:c-andrea", conversationId: "customer:c-andrea", message: "Andrea Reyes texted: Yes, Thursday works. Can you text when you are close?", since: "2026-12-04T18:41:00Z" }
const data: AdminData = { ...snap, clients: [...clients, ...snap.clients], attention: [reply, { ...reply, key: "phone:+17205550999", conversationId: "phone:+17205550999", message: "Unknown texted: Is this the sprinkler company?", since: "2026-12-04T15:02:00Z" }] }

type Opts = Parameters<typeof fakeActions>[0]
function Frame({ initial, opts, tech, textsPaused, newJob, children }: { initial?: { key: "messages" | "conversation"; id: string }; opts?: Opts; tech?: boolean; textsPaused?: boolean; newJob?: boolean; children?: React.ReactNode }) {
  return (
    <AdminShell current="home" user={{ initials: "HG", name: "Hannah" }} messages={{ actions: fakeActions({ ...opts, tech }), unread: 2, readOnly: tech }}>
      <RecordHost data={{ ...data, textsPaused }} today={TODAY} initial={initial ? { key: initial.key, id: initial.id } : undefined} readOnly={tech} visitActions={newJob ? NEW_JOB_ACTIONS : undefined}>
        {children ?? <PageHeader title="Today" context="Friday, December 4" />}
      </RecordHost>
    </AdminShell>
  )
}

/** New job's one action, in memory: the catalog's sheet logs what it would make. */
const NEW_JOB_ACTIONS = { createVisit: async () => ({ ok: true as const, data: { id: "v-new", jobId: "j-new" } }) } as unknown as VisitActions

const meta = { title: "Screens/Messages", component: Frame, parameters: { layout: "fullscreen" } } satisfies Meta<typeof Frame>
export default meta
type Story = StoryObj<typeof meta>
const wide = { globals: { viewport: { value: "wide", isRotated: false } } } as const
const phone = { globals: { viewport: { value: "phone", isRotated: false } } } as const

/** The top bar with the Messages icon and its badge: two conversations have a reply nobody has opened. */
export const TopBar: Story = { args: {}, ...wide, play: async () => expect(await within(document.body).findByRole("button", { name: "Messages, 2 unread" })).toBeInTheDocument() }

/** The icon opens the inbox in the one docked panel. */
export const List: Story = {
  args: {},
  ...wide,
  play: async ({ userEvent }) => {
    const canvas = within(document.body)
    await userEvent.click(await canvas.findByRole("button", { name: "Messages, 2 unread" }))
    const panel = within(await canvas.findByRole("dialog"))
    await expect(await panel.findByText("Andrea Reyes")).toBeInTheDocument()
  },
}
export const ListPhone: Story = { args: { initial: { key: "messages", id: "1" } }, ...phone }
export const ListOpen: Story = { args: { initial: { key: "messages", id: "1" } }, ...wide }

/** A thread opens scrolled to the newest, marks itself read, and the badge goes from 2 to 1. */
export const Thread: Story = {
  args: { initial: { key: "messages", id: "1" } },
  ...wide,
  play: async ({ userEvent }) => {
    const canvas = within(document.body)
    await userEvent.click(await canvas.findByRole("button", { name: /^Andrea Reyes, unread/ }))
    await expect(await canvas.findByText("Yes, Thursday works. Can you text when you are close?", { selector: "p" })).toBeInTheDocument()
    await waitFor(() => expect(canvas.getByRole("button", { name: "Messages, 1 unread", hidden: true })).toBeInTheDocument())
  },
}
export const ThreadPhone: Story = { args: { initial: { key: "conversation", id: "customer:c-andrea" } }, ...phone }

/** Typing, sending: the bubble appears at the right, the box clears. */
export const Sent: Story = {
  args: { initial: { key: "conversation", id: "customer:c-andrea" } },
  ...wide,
  play: async ({ userEvent }) => {
    const canvas = within(document.body)
    await userEvent.type(await canvas.findByRole("textbox", { name: "Text to Andrea" }), "Ryan will text you when he is close.")
    await userEvent.click(canvas.getByRole("button", { name: "Send the text" }))
    await expect(await canvas.findByText("Ryan will text you when he is close.", { selector: "p" })).toBeInTheDocument()
    await expect(canvas.getByRole("textbox", { name: "Text to Andrea" })).toHaveValue("")
  },
}
export const Typed: Story = {
  args: { initial: { key: "conversation", id: "customer:c-andrea" } },
  ...wide,
  play: async ({ userEvent }) => {
    const canvas = within(document.body)
    await userEvent.type(await canvas.findByRole("textbox", { name: "Text to Andrea" }), "Ryan will text you when he is close.")
  },
}
export const SendRefused: Story = {
  args: { initial: { key: "conversation", id: "customer:c-andrea" }, opts: { failSend: "This customer has no mobile number to text." } },
  ...wide,
  play: async ({ userEvent }) => {
    const canvas = within(document.body)
    await userEvent.type(await canvas.findByRole("textbox", { name: "Text to Andrea" }), "Hello")
    await userEvent.click(canvas.getByRole("button", { name: "Send the text" }))
    await expect(await canvas.findByRole("alert")).toHaveTextContent("This customer has no mobile number to text.")
  },
}

/** Mark as unread, under More, puts the badge up by one and goes back to the list. */
export const MarkUnread: Story = {
  args: { initial: { key: "conversation", id: "customer:c-percy" } },
  ...wide,
  play: async ({ userEvent }) => {
    const canvas = within(document.body)
    await userEvent.click(await canvas.findByRole("button", { name: "More" }))
    await userEvent.click(await canvas.findByRole("menuitem", { name: "Mark as unread" }))
    await waitFor(() => expect(canvas.getByRole("button", { name: "Messages, 3 unread", hidden: true })).toBeInTheDocument())
  },
}

/** Our text that did not arrive reads in the warning tone with the carrier's reason. */
export const Undelivered: Story = { args: { initial: { key: "conversation", id: "customer:c-sam" } }, ...wide }

/** The customer replied STOP: the box is replaced by the sentence. */
export const Stop: Story = {
  args: { initial: { key: "conversation", id: "customer:c-dana" } },
  ...wide,
  play: async () => {
    const canvas = within(document.body)
    await expect(await canvas.findByText("This customer replied STOP, so no texts can go until they reply START.")).toBeInTheDocument()
    await expect(canvas.queryByRole("textbox")).toBeNull()
  },
}

/** A number no customer has: titled Unknown, the thread, and no box. */
export const UnknownNumber: Story = {
  args: { initial: { key: "conversation", id: "phone:+17205550999" } },
  ...wide,
  play: async () => {
    const canvas = within(document.body)
    await expect(await canvas.findByRole("heading", { name: "Unknown" })).toBeInTheDocument()
    await expect(canvas.queryByRole("textbox")).toBeNull()
  },
}

/** A number no customer has, where New job can be opened (the office): still no box, and New customer in its place opens New job with the number filled in. */
export const UnknownNumberNewCustomer: Story = {
  args: { initial: { key: "conversation", id: "phone:+17205550999" }, newJob: true },
  ...wide,
  play: async ({ userEvent }) => {
    const canvas = within(document.body)
    await userEvent.click(await canvas.findByRole("button", { name: "New customer" }))
    const sheet = within(await canvas.findByRole("dialog", { name: "New job" }))
    await expect(sheet.getByRole("textbox", { name: "Phone" })).toHaveValue("(720) 555-0999")
  },
}

/** The same on a phone. */
export const UnknownNumberNewCustomerPhone: Story = { args: { initial: { key: "conversation", id: "phone:+17205550999" }, newJob: true }, ...phone }

/** Texts are paused: the box says the words go by email. */
export const Paused: Story = { args: { initial: { key: "conversation", id: "customer:c-andrea" }, textsPaused: true }, ...wide }

/** A tech answers a thread of a customer they had: the box is there, there is no Mark as unread. */
export const TechReadOnly: Story = {
  args: { initial: { key: "conversation", id: "customer:c-andrea" }, tech: true },
  ...wide,
  play: async ({ userEvent }) => {
    const canvas = within(document.body)
    await expect(await canvas.findByText("Hi! Can you come Thursday instead?", { selector: "p" })).toBeInTheDocument()
    await expect(canvas.getByRole("textbox", { name: "Text to Andrea" })).toBeInTheDocument()
    await userEvent.click(canvas.getByRole("button", { name: "More" }))
    await expect(await canvas.findByRole("menuitem", { name: "Open customer" })).toBeInTheDocument()
    await expect(canvas.queryByRole("menuitem", { name: "Mark as unread" })).toBeNull()
  },
}

export const Loading: Story = { args: { initial: { key: "messages", id: "1" }, opts: { delay: 600000 } }, ...wide }
export const Empty: Story = { args: { initial: { key: "messages", id: "1" }, opts: { empty: true } }, ...wide }
export const Failed: Story = { args: { initial: { key: "messages", id: "1" }, opts: { failList: true } }, ...wide }

/** Home's Needs action: "Andrea Reyes texted: ..." is one row link (no button repeats it) that opens that thread in the panel; Dismiss stays. The click is tested in HomeScreen.test.tsx (Storybook's Link stand-in stops the click before the row sees it). */
export const HomeRow: Story = {
  args: { children: null },
  render: () => (
    <AdminShell current="home" user={{ initials: "HG", name: "Hannah" }} messages={{ actions: fakeActions(), unread: 2 }}>
      <HomeScreen data={data} today={TODAY} />
    </AdminShell>
  ),
  ...wide,
  play: async () => {
    const link = await within(document.body).findByRole("link", { name: /Andrea Reyes texted/, hidden: true })
    await expect(link).toHaveAttribute("href", "/admin?conversation=customer%3Ac-andrea")
    // the row is the link: no button of its own beside Dismiss
    const row = within(link.closest("li")!)
    await expect(row.queryByRole("button", { name: /Open/, hidden: true })).toBeNull()
    await expect(row.getByRole("button", { name: /Dismiss/, hidden: true })).toBeInTheDocument()
  },
}
