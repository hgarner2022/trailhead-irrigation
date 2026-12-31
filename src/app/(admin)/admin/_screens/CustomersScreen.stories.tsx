import { useState } from "react"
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

/** The one filter, Status: it opens on Active, New and Past customer; turning Active off leaves no Active row. */
export const StatusFilter: Story = {
  globals: { viewport: { value: "wide", isRotated: false } },
  play: async ({ canvas, userEvent }) => {
    // The filter chip lives in the toolbar; the column header of the same name sorts.
    const chips = await canvas.findAllByRole("button", { name: /^Status/ })
    await userEvent.click(chips.find((b) => b.closest('[data-slot="data-grid-toolbar"]'))!)
    await expect(await screen.findByRole("menuitemcheckbox", { name: "Active", checked: true })).toBeInTheDocument()
    await userEvent.click(await screen.findByRole("menuitemcheckbox", { name: "Active" }))
    await userEvent.keyboard("{Escape}")
    // with Active off, no row is read as Active
    await expect(canvas.queryByText("Active", { selector: '[data-slot="status-pill"]' })).toBeNull()
  },
}

// two customers the office has marked: the first is archived, the second is marked Do not service
const markedData: AdminData = { ...data, clients: data.clients.map((c, i) => (i === 0 ? { ...c, archivedAt: "2026-11-06T17:00:00Z" } : i === 1 ? { ...c, doNotService: { reason: "Two unpaid invoices" } } : c)) }

/** An archived customer is off the list until Show archived is pressed; a customer marked Do not service carries the red tag beside the name. */
export const ShowArchived: Story = {
  name: "Show archived, Do not service",
  args: { data: markedData },
  globals: { viewport: { value: "wide", isRotated: false } },
  play: async ({ canvas, userEvent }) => {
    await expect((await canvas.findAllByText("Do not service")).length).toBeGreaterThan(0)
    await expect(canvas.queryByText("Archived", { selector: '[data-slot="status-pill"]' })).toBeNull()
    await userEvent.click(canvas.getByRole("button", { name: "Show archived" }))
    await expect((await canvas.findAllByText("Archived", { selector: '[data-slot="status-pill"]' })).length).toBe(1)
  },
}
export const ShowArchivedPhone: Story = { name: "Show archived, Do not service, phone", args: { data: markedData }, globals: { viewport: { value: "phone", isRotated: false } } }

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

function BulkCustomers() {
  const [held, setHeld] = useState(data)
  return (
    <AdminShell current="customers" user={{ initials: "HG", name: "Hannah" }}>
      <CustomersScreen
        data={held}
        today={TODAY}
        bulk={{
          openWork: held.clients.slice(4, 5).map((c) => c.id),
          deletable: held.clients.slice(0, 4).map((c) => c.id),
          archive: async (picked) => {
            setHeld((d) => ({ ...d, clients: d.clients.map((c) => (picked.includes(c.id) ? { ...c, archivedAt: TODAY } : c)) }))
            return { ok: true }
          },
          delete: async (picked) => {
            setHeld((d) => ({ ...d, clients: d.clients.filter((c) => !picked.includes(c.id)) }))
            return { ok: true }
          },
        }}
      />
    </AdminShell>
  )
}

/** Tick rows, then Archive or Delete. Only a customer with nothing yet can be deleted; one with open work is not archived. */
export const Bulk: Story = { name: "Bulk archive and delete", render: () => <BulkCustomers />, globals: { viewport: { value: "wide", isRotated: false } } }
export const BulkPhone: Story = { name: "Bulk archive and delete, phone", render: () => <BulkCustomers />, globals: { viewport: { value: "phone", isRotated: false } } }
