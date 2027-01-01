import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, userEvent, within } from "storybook/test"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { BUSY_NOW, BUSY_SEEN, busyYear } from "@/lib/admin/fixtures/needs-busy-year"
import { SectionHeading } from "./SectionHeading"
import { NeedsGroups } from "./NeedsGroups"

// PROTOTYPE for Hannah's review (docs/plans/2027-01-01-home-needs-action-research.md): Home's Needs action as one line per kind of work, with the news apart as Updates. Sample rows shaped like the simulated season's November.
const meta = {
  title: "Blocks/NeedsGroups",
  component: NeedsGroups,
  parameters: { layout: "padded" },
  args: { items: busyYear, now: BUSY_NOW, updatesSeenAt: BUSY_SEEN },
  render: (args) => (
    <Card>
      <CardHeader>
        <SectionHeading level={2}>Needs action</SectionHeading>
      </CardHeader>
      <CardContent>
        <NeedsGroups {...args} />
      </CardContent>
    </Card>
  ),
} satisfies Meta<typeof NeedsGroups>
export default meta
type Story = StoryObj<typeof meta>

/** A full season's November: 85 things to do read as eight lines, and the two weeks of news as one. */
export const BusyYear: Story = {
  play: async ({ canvasElement }) => {
    const c = within(canvasElement)
    await expect(canvasElement.querySelectorAll("[data-slot=needs-group]")).toHaveLength(8)
    await expect(c.getByText("Card failed").closest("summary")).toHaveTextContent("17")
    await expect(c.getByText("Updates").closest("summary")).toHaveTextContent("5 new")
  },
}

/** A line opens in place to its rows, the longest waiting first, each with its one button and no Dismiss. */
export const OneOpen: Story = {
  args: { defaultOpen: ["past-due"] },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement)
    await expect(c.getAllByRole("button", { name: /^Remind:/ })).toHaveLength(5)
    await expect(c.queryByRole("button", { name: /^Dismiss:/ })).toBeNull()
    await userEvent.click(c.getByText("Late jobs"))
    await expect(c.getAllByRole("button", { name: /^Mark complete:/ })).toHaveLength(2)
  },
}

/** Updates open: the news, newest first, each row opening its record; nothing to dismiss. */
export const UpdatesOpen: Story = { args: { defaultOpen: ["updates"] } }

/** Every update already seen: the line says only "Updates". */
export const UpdatesSeen: Story = { args: { updatesSeenAt: BUSY_NOW } }

/** No work, some news. */
export const NothingNeedsYou: Story = { args: { items: busyYear.filter((r) => r.kind === "new-pass" || r.kind === "customer-changed") } }

export const BusyYearPhone: Story = { globals: { viewport: { value: "phone", isRotated: false } } }
export const OneOpenPhone: Story = { args: { defaultOpen: ["card-failed"] }, globals: { viewport: { value: "phone", isRotated: false } } }
export const UpdatesOpenPhone: Story = { args: { defaultOpen: ["updates"] }, globals: { viewport: { value: "phone", isRotated: false } } }
