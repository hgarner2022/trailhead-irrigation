import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, within } from "storybook/test"
import snapshot from "@/lib/admin/fixtures/snapshot.json"
import type { AdminData, ServiceItem } from "@/lib/admin/types"
import { AdminShell } from "@/components/blocks/AdminShell"
import { SERVICE_LIST } from "@/lib/services"
import { SettingsScreen } from "./SettingsScreen"

// Settings, Services as redesigned on Dec 26 2026 (docs/plans/2026-12-26-settings-services-research.md): the list, one service open, a quoted one, an hourly one, one
// that is not offered, adding and removing. The services are the catalogue's own defaults (`SERVICE_LIST`, the seed) with the dates the seed gives the three seasonal
// visits, each given an id as the live rows have, and Core aeration switched off as it is live. `removeService` here answers as the API does: a built-in or used
// service is kept as Not offered.
const TODAY = "2026-11-12T19:56:30Z"
const DATES: Record<string, { bookableFrom: string; bookableTo: string }> = { "turn-on": { bookableFrom: "04-15", bookableTo: "05-31" }, inspection: { bookableFrom: "07-01", bookableTo: "07-31" }, blowout: { bookableFrom: "10-01", bookableTo: "11-15" } }
const services: ServiceItem[] = SERVICE_LIST.map((s) => ({ ...s, id: `svc_${s.key}`, ...(DATES[s.kind] ?? {}), ...(s.key === "aeration" ? { active: false } : {}) })) as ServiceItem[]
const data: AdminData = { ...(snapshot as AdminData), services, settingsChanges: [{ id: "sc1", at: "2026-11-11T20:30:00Z", who: "Hannah", field: "Fall blowout price", from: "$90", to: "$95" }, { id: "sc2", at: "2026-11-10T20:30:00Z", who: "Hannah", field: "Hannah Garner takes visits", from: "Yes", to: "No" }] }
const actions = {
  save: async () => ({ ok: true as const, data: undefined }),
  createKey: async () => ({ ok: true as const, data: { key: "th_live_sample" } }),
  revokeKey: async () => ({ ok: true as const, data: undefined }),
  removeService: async () => ({ ok: true as const, data: { deleted: false } }),
}

const LAPTOP = { viewport: { value: "laptop", isRotated: false } }
const PHONE = { viewport: { value: "phone", isRotated: false } }

const meta = {
  title: "Screens/Settings, Services",
  component: SettingsScreen,
  parameters: { layout: "fullscreen" },
  args: { data, today: TODAY, defaultTab: "services", actions },
  render: (args) => (
    <AdminShell current="settings" user={{ initials: "HG", name: "Hannah" }}>
      <SettingsScreen {...args} />
    </AdminShell>
  ),
  globals: LAPTOP,
} satisfies Meta<typeof SettingsScreen>
export default meta
type Story = StoryObj<typeof meta>

/** The list: one line a service (the price in words, the length, the dates) with where it is offered at the right. Nothing is open. */
export const List: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole("button", { name: "Spring turn-on & system check" })).toHaveAttribute("aria-expanded", "false")
    await expect(canvas.getByText("$145 up to 8 zones, then $10 a zone · 1 hr to 2 hr · Apr 15 to May 31")).toBeInTheDocument()
    await expect(canvas.queryByLabelText("Spring turn-on & system check name")).toBeNull()
  },
}
export const ListPhone: Story = { globals: PHONE }

/** One service open (a service priced by its zones): its facts under plain headings, and what the booking form shows for it. Opening another closes this one. */
export const OpenService: Story = {
  args: { defaultService: "turn-on-8" },
  play: async ({ canvasElement, userEvent }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByLabelText("Spring turn-on & system check where it is offered")).toHaveValue("book")
    await userEvent.click(canvas.getByRole("button", { name: "Fall blowout & winterization" }))
    await expect(canvas.queryByLabelText("Spring turn-on & system check name")).toBeNull()
    await expect(canvas.getByLabelText("Fall blowout & winterization name")).toBeInTheDocument()
    await userEvent.click(canvas.getByRole("button", { name: "Spring turn-on & system check" }))
  },
}
export const OpenServicePhone: Story = { args: { defaultService: "turn-on-8" }, globals: PHONE }

/** A quoted service: customers ask for a quote online, and there is no price box to fill with a 0. */
export const Quoted: Story = {
  args: { defaultService: "install" },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByLabelText("New sprinkler system installation where it is offered")).toHaveValue("quote")
    await expect(canvas.getByText("Quoted. Each job gets its own price.")).toBeInTheDocument()
  },
}
export const QuotedPhone: Story = { args: { defaultService: "install" }, globals: PHONE }

/** An hourly service (repair): Fixed or Hourly is one switch beside the price, and the price is named "Price an hour". */
export const Hourly: Story = {
  args: { defaultService: "repair" },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByLabelText("Sprinkler repair visit price")).toHaveValue(145)
    await expect(canvas.getByText("Price an hour")).toBeInTheDocument()
  },
}
export const HourlyPhone: Story = { args: { defaultService: "repair" }, globals: PHONE }

/** A service that is not offered (today's "Active" off): quiet in the list, and one choice brings it back. Choosing it shows the unsaved line the live screen would. */
export const NotOffered: Story = {
  args: { defaultService: "aeration" },
  play: async ({ canvasElement, userEvent }) => {
    const canvas = within(canvasElement)
    const where = canvas.getByLabelText("Core aeration where it is offered")
    await expect(where).toHaveValue("none")
    await userEvent.selectOptions(where, "office")
    await expect(where).toHaveValue("office")
    await expect(canvas.getByText("Core aeration offered from No to Yes")).toBeInTheDocument()
    await userEvent.click(canvas.getByRole("button", { name: "Discard" }))
    await expect(canvas.getByLabelText("Core aeration where it is offered")).toHaveValue("none")
  },
}
export const NotOfferedPhone: Story = { args: { defaultService: "aeration" }, globals: PHONE }

/** Add a service: a new row opens with the least a service needs, Office only until it is offered. */
export const AddAService: Story = {
  play: async ({ canvasElement, userEvent }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole("button", { name: "Add a service" }))
    await expect(canvas.getByLabelText("New service name")).toBeInTheDocument()
    await expect(canvas.getByLabelText("New service where it is offered")).toHaveValue("office")
  },
}

/** Remove a service that has a row: the question says what will happen either way, and the bar says what did (here it has been used, so it is kept as Not offered). */
export const RemoveUsed: Story = {
  args: { defaultService: "repair" },
  play: async ({ canvasElement, userEvent }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole("button", { name: "Remove service" }))
    const dialog = within(document.body)
    await expect(await dialog.findByText(/If it has never been used, it is deleted/)).toBeInTheDocument()
    await userEvent.click(within(await dialog.findByRole("dialog")).getByRole("button", { name: "Remove service" }))
    await expect(await canvas.findByText("Sprinkler repair visit has been used, so it is kept and set to Not offered.")).toBeInTheDocument()
  },
}

/** A service added and not saved yet is removed on the spot, and nothing is left to save. */
export const AddThenRemove: Story = {
  play: async ({ canvasElement, userEvent }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole("button", { name: "Add a service" }))
    await expect(canvas.getByText("1 unsaved change")).toBeInTheDocument()
    await userEvent.click(canvas.getByRole("button", { name: "Remove service" }))
    const dialog = within(document.body)
    await userEvent.click(within(await dialog.findByRole("dialog")).getByRole("button", { name: "Remove service" }))
    await expect(canvas.queryByLabelText("New service name")).toBeNull()
    await expect(canvas.queryByText("1 unsaved change")).toBeNull()
  },
}

/** The Changes list under Services holds Services lines only: the People line in the data is not here. */
export const OwnChangesOnly: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText("Fall blowout price")).toBeInTheDocument()
    await expect(canvas.queryByText("Hannah Garner takes visits")).toBeNull()
  },
}
