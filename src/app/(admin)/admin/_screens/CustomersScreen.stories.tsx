import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, screen } from "storybook/test"
import snapshot from "@/lib/admin/fixtures/snapshot.json"
import { withFixtureContact } from "@/lib/admin/fixtures/contact"
import type { AdminData } from "@/lib/admin/types"
import { EMPTY_SETTINGS } from "@/lib/admin/empty-settings"
import { AdminShell } from "@/components/blocks/AdminShell"
import { CustomersScreen } from "./CustomersScreen"

// `today` is pinned to 12:56 pm Mountain on Thursday, November 12, 2026, the
// same moment as the Home story. The snapshot's 375 customers include the
// twelve pass holders and one unpaid attempt (Amy, Pending); The snapshot has no email or phone, so the story adds made-up ones, and its pass holders are
// the app's own customers (`app`), so the panel offers New job for them.
const TODAY = "2026-11-12T19:56:30Z"
const base = snapshot as AdminData
const data = withFixtureContact({ ...base, clients: base.clients.map((c) => (c.hasPass ? { ...c, app: true } : c)) })

const nothingYet: AdminData = { ...data, syncedAt: TODAY, clients: [], visits: [], quotes: [], invoices: [], passes: [], monthTotals: [], attention: [], settings: EMPTY_SETTINGS, settingsChanges: [], messages: [] }

const meta = {
  title: "Screens/Customers",
  component: CustomersScreen,
  parameters: { layout: "fullscreen" },
  args: { data, today: TODAY },
  render: (args) => (
    <AdminShell current="customers" user={{ initials: "HG", name: "Hannah" }}>
      <CustomersScreen {...args} />
    </AdminShell>
  ),
} satisfies Meta<typeof CustomersScreen>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  globals: { viewport: { value: "wide", isRotated: false } },
}

/** The views: Current opens (Active, New and Past customer); New shows only new customers. */
export const Views: Story = {
  globals: { viewport: { value: "wide", isRotated: false } },
  play: async ({ canvas, userEvent }) => {
    await expect(await canvas.findByRole("tab", { name: /^Current/ })).toHaveAttribute("aria-selected", "true")
    await userEvent.click(canvas.getByRole("tab", { name: /^New/ }))
    await expect(canvas.queryByText("Active", { selector: '[data-slot="status-pill"]' })).toBeNull()
  },
}

// two customers the office has marked: one archived, and the first by name (the list reads A to Z) marked Do not service
const firstByName = [...data.clients].sort((a, b) => `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`))[0]!
const archivedOne = data.clients.find((c) => c.id !== firstByName.id)!
const markedData: AdminData = { ...data, clients: data.clients.map((c) => (c.id === archivedOne.id ? { ...c, archivedAt: "2026-11-06T17:00:00Z" } : c.id === firstByName.id ? { ...c, doNotService: { reason: "Two unpaid invoices" } } : c)) }

/** An archived customer is under the Archived view; a customer marked Do not service carries the red tag beside the name. */
export const Archived: Story = {
  name: "Archived, Do not service",
  args: { data: markedData },
  globals: { viewport: { value: "wide", isRotated: false } },
  play: async ({ canvas, userEvent }) => {
    await expect((await canvas.findAllByText("Do not service")).length).toBeGreaterThan(0)
    await expect(canvas.queryByText("Archived", { selector: '[data-slot="status-pill"]' })).toBeNull()
    await userEvent.click(canvas.getByRole("tab", { name: /^Archived/ }))
    await expect((await canvas.findAllByText("Archived", { selector: '[data-slot="status-pill"]' })).length).toBe(1)
  },
}
export const ArchivedPhone: Story = { name: "Archived, Do not service, phone", args: { data: markedData }, globals: { viewport: { value: "phone", isRotated: false } } }

/** A tech's list: no Unpaid column. */
export const Tech: Story = {
  args: { tech: true },
  globals: { viewport: { value: "wide", isRotated: false } },
  play: async ({ canvas }) => {
    await canvas.findAllByRole("columnheader")
    await expect(canvas.queryByRole("columnheader", { name: /Unpaid/ })).toBeNull()
  },
}

export const NoDataYet: Story = {
  args: { data: nothingYet },
  globals: { viewport: { value: "wide", isRotated: false } },
}

export const Tablet: Story = {
  globals: { viewport: { value: "tablet", isRotated: false } },
}

export const Phone: Story = {
  globals: { viewport: { value: "phone", isRotated: false } },
}

/** No customers yet, on a phone. */
export const EmptyPhone: Story = { args: { data: nothingYet }, globals: { viewport: { value: "phone", isRotated: false } } }

/** No customers yet, on a laptop: the same empty block the phone shows. */
export const Empty: Story = {
  args: { data: nothingYet },
  globals: { viewport: { value: "wide", isRotated: false } },
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("No customers yet")).toBeInTheDocument()
  },
}
