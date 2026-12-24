import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, within } from "storybook/test"
import snapshot from "@/lib/admin/fixtures/snapshot.json"
import type { Attention } from "@/lib/admin/types"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { NeedsAttention } from "./NeedsAttention"

// The three rows in the snapshot, one of each kind, with `now` fixed to the
// sync time so the relative times never drift with the calendar.
const items = snapshot.attention as Attention[]

const meta = {
  title: "Blocks/NeedsAttention",
  component: NeedsAttention,
  parameters: { layout: "padded" },
  args: { items, now: snapshot.syncedAt },
} satisfies Meta<typeof NeedsAttention>
export default meta
type Story = StoryObj<typeof meta>

const narrow = (story: React.ReactNode) => <div className="max-w-xl">{story}</div>

export const Default: Story = {
  render: (args) => narrow(<NeedsAttention {...args} />),
}

/** The row Home adds at render time for visits from earlier days nobody has marked complete. */
export const WithNotClosed: Story = {
  args: { items: [...items, { kind: "not-closed", message: "3 jobs are late.", since: "2026-11-09T17:00:00Z" }, { kind: "pass-cancelled", passId: "p4", message: "A pass was canceled and its Jobber jobs could not be canceled by the API; remove them by hand", since: "2026-11-12T14:30:00Z" }] },
  render: (args) => narrow(<NeedsAttention {...args} />),
}

/** An invoice past its due day: "Invoice past due", the customer's name and the due day in the message, the row opens the customer, and Remind sends one reminder with the pay link. */
export const WithOverdueBill: Story = {
  args: { items: [{ kind: "overdue", key: "invoice-inv1@2026-11-05", invoiceId: "inv1", jobId: "job-1", customerId: "c-andrea", message: "Andrea Reyes's invoice of $145 was due Nov 5", since: "2026-11-05T19:00:00Z" }, ...items] },
  render: (args) => narrow(<NeedsAttention {...args} />),
}

/** A customer changed their own visit from the account: the row says who, what and when, a payment is flagged, and Open visit opens it (a row about a job says Open job, one about a customer Open customer). */
export const WithCustomerChanges: Story = {
  args: {
    items: [
      { kind: "customer-changed", key: "v1:cancelled:2027-04-10T15:00:00.000Z", visitId: "v1", message: "Andrea Smith canceled Spring turn-on, Wed, Apr 28, Erie. The day is free.", since: "2026-11-12T17:30:00Z" },
      { kind: "customer-changed", key: "v2:cancelled:2027-04-10T16:00:00.000Z", visitId: "v2", message: "Dana Quill canceled Repair, Fri, May 7, Erie. The day is free. The job has a payment.", since: "2026-11-12T17:10:00Z" },
      { kind: "customer-changed", key: "v3:moved:2027-04-10T16:30:00.000Z", visitId: "v3", message: "Andrea Smith moved Fall blowout from Tue, Oct 5 to Thu, Oct 7, Erie, Ryan.", since: "2026-11-12T16:30:00Z" },
      { kind: "text-undelivered", key: "v3:c3:m3", visitId: "v3", message: "Text not delivered: Hannah, date set. Filtered by the carrier.", since: "2026-11-12T16:40:00Z" },
    ],
  },
  render: (args) => narrow(<NeedsAttention {...args} />),
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getAllByRole("button", { name: /^Open visit:/ })).toHaveLength(4)
  },
}

/**
 * A website request for a quote (a service we do not book online) lands on Home as one row with the received date; Open request opens the request's own page (`/admin/requests/<id>`,
 * the row's key is the request's id) and the whole row is the same link.
 */
export const WithQuoteRequest: Story = {
  args: {
    items: [{ kind: "quote-request", key: "rq9", message: "Quote request: Andrea Reyes, installation, received Nov 19.", since: "2026-11-19T15:00:00Z" }],
    now: "2026-11-19T16:00:00Z",
  },
  render: (args) => narrow(<NeedsAttention {...args} />),
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText("Quote request: Andrea Reyes, installation, received Nov 19.")).toBeInTheDocument()
    await expect(within(canvasElement).getByRole("button", { name: /^Open request/ })).toBeInTheDocument()
    await expect(within(canvasElement).getByRole("link", { name: /Quote request: Andrea Reyes/ })).toHaveAttribute("href", "/admin/requests/rq9")
  },
}

/** A customer decided a quote: the row says who and how much, and Open quote opens the quote's page (which links the job it made). */
export const WithQuoteDecided: Story = {
  args: {
    items: [{ kind: "quote-decided", key: "q9", jobId: "j9", message: "Andrea Reyes approved quote Q-2026-0007, $1,200.", since: "2026-11-19T15:00:00Z" }],
    now: "2026-11-19T16:00:00Z",
  },
  render: (args) => narrow(<NeedsAttention {...args} />),
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole("button", { name: /^Open quote/ })).toBeInTheDocument()
    await expect(within(canvasElement).getByRole("link", { name: /approved quote Q-2026-0007/ })).toHaveAttribute("href", "/admin/quotes/q9")
  },
}

export const Empty: Story = {
  args: { items: [] },
  render: (args) => narrow(<NeedsAttention {...args} />),
}

export const InCard: Story = {
  render: (args) => (
    <Card className="max-w-xl">
      <CardHeader className="pb-2">
        <CardTitle className="font-display text-2xl">Needs attention</CardTitle>
      </CardHeader>
      <CardContent>
        <NeedsAttention {...args} />
      </CardContent>
    </Card>
  ),
}

/** Waiting on customer (the Nov 18 design's Home row): Ryan moved a visit at a property that must be home and the text asked the customer to reply YES. The row opens the visit; Customer confirmed is under its More. */
const WAITING: Attention = { kind: "waiting", key: "v4@2026-11-19", visitId: "v4", message: "Waiting on customer: Jim Parker was asked to confirm Thu, Nov 19", since: "2026-11-12T15:10:00Z" }

export const WithWaitingOnCustomer: Story = {
  args: { items: [WAITING, ...items] },
  render: (args) => narrow(<NeedsAttention {...args} />),
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole("button", { name: /^Open visit: Waiting on customer: Jim Parker/ })).toBeInTheDocument()
    await expect(within(canvasElement).getByRole("link", { name: /Waiting on customer: Jim Parker was asked to confirm Thu, Nov 19/ })).toHaveAttribute("href", "/admin/schedule?visit=v4")
  },
}

/** The same row on a phone: the buttons go under the words. */
export const WithWaitingOnCustomerOnAPhone: Story = {
  args: { items: [WAITING, ...items] },
  globals: { viewport: { value: "phone", isRotated: false } },
  render: (args) => (
    <div className="w-[360px] max-w-full">
      <NeedsAttention {...args} />
    </div>
  ),
}

export const Phone: Story = {
  globals: { viewport: { value: "phone", isRotated: false } },
  render: (args) => (
    <div className="w-[360px] max-w-full">
      <NeedsAttention {...args} />
    </div>
  ),
}

/** Texts are paused until the number is registered with the carriers: one row above the rest, Open Settings and Dismiss. */
export const WithTextsPaused: Story = {
  args: { items: [{ kind: "texts-paused", key: "paused", message: "Texts are paused until the number is registered with the carriers (Twilio error 30034). Every text goes by email instead.", since: "2026-11-12T18:30:00Z" }, ...items] },
  render: (args) => narrow(<NeedsAttention {...args} />),
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole("button", { name: /^Open Settings:/ })).toBeInTheDocument()
  },
}

/** Twenty texts refused because the number is not registered: one row, aged from the newest text, Open Settings. A customer's own refusal keeps its own row. */
export const WithNumberNotRegistered: Story = {
  args: {
    items: [
      { kind: "text-undelivered", key: "number-not-registered", message: "20 texts not delivered since Nov 18: the number is not registered for business texting yet", since: "2026-11-19T01:00:00Z", members: [{ kind: "text-undelivered", key: "v1:c1:m1", message: "m", since: "2026-11-19T01:00:00Z" }] },
      { kind: "text-undelivered", key: "v2:c2:m2", visitId: "v2", message: "Text not delivered: Dana, day before. The customer replied STOP.", since: "2026-11-18T22:00:00Z" },
    ],
    now: "2026-11-19T01:30:00Z",
  },
  render: (args) => narrow(<NeedsAttention {...args} />),
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole("button", { name: /^Open Settings:/ })).toBeInTheDocument()
    await expect(within(canvasElement).getAllByRole("listitem")).toHaveLength(2)
  },
}

/** Jev reached what it may spend this month (docs/JEV.md): the row says so and can be dismissed; there is nothing to open. */
const JEV_RESTING: Attention = { kind: "provider-limit", key: "jev-2026-11", message: "Jev is resting.", since: "2026-11-12T18:00:00Z" }

export const WithJevResting: Story = {
  args: { items: [JEV_RESTING, ...items] },
  render: (args) => narrow(<NeedsAttention {...args} />),
  play: async ({ canvasElement }) => {
    const row = within(canvasElement).getByText("Jev is resting.").closest("li")!
    await expect(within(row).getAllByRole("button")).toHaveLength(1)
    await expect(within(row).getByRole("button", { name: "Dismiss: Jev is resting." })).toBeInTheDocument()
    await expect(within(row).queryByText(/Drive times/)).toBeNull()
  },
}

export const WithJevRestingOnAPhone: Story = {
  args: { items: [JEV_RESTING, ...items] },
  globals: { viewport: { value: "phone", isRotated: false } },
  render: (args) => (
    <div className="w-[360px] max-w-full">
      <NeedsAttention {...args} />
    </div>
  ),
}
