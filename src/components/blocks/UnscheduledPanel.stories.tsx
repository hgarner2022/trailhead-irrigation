import { useState } from "react"
import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fn, within } from "storybook/test"
import { UnscheduledPanel, type UnscheduledPanelProps } from "./UnscheduledPanel"
import { UNSCHEDULED, from } from "./scheduler-panels-fixtures"

// The Schedule's Unscheduled list, docked at the right from 1280 (the week narrows, nothing is covered) and a sheet from the bottom on a phone. Each state has a 1280 story and a 375 twin.
const LAPTOP = { viewport: { value: "laptop", isRotated: false } }
const PHONE = { viewport: { value: "phone", isRotated: false } }

function Docked(args: UnscheduledPanelProps) {
  const [open, setOpen] = useState(true)
  return (
    <div className="flex h-[640px] bg-background">
      <div className="min-w-0 flex-1 p-6 text-sm text-muted-foreground">The week</div>
      <UnscheduledPanel {...args} open={open} onOpenChange={setOpen} />
    </div>
  )
}

const meta = {
  title: "Blocks/Scheduler/UnscheduledPanel",
  component: UnscheduledPanel,
  parameters: { layout: "fullscreen" },
  globals: LAPTOP,
  args: { open: true, onOpenChange: () => {}, jobs: UNSCHEDULED, onSchedule: fn(), onHover: fn(), onScheduleAll: fn() },
  render: (args) => <Docked {...args} />,
} satisfies Meta<typeof UnscheduledPanel>
export default meta
type Story = StoryObj<typeof meta>

/** Four jobs, oldest first, each with Schedule. */
export const Default: Story = {
  play: async ({ canvas, args, userEvent }) => {
    await expect(await canvas.findByRole("heading", { name: "Unscheduled (4)" })).toBeInTheDocument()
    const rows = canvas.getAllByRole("listitem").filter((li) => li.getAttribute("data-slot") === "unscheduled-row")
    await expect(rows[0]).toHaveTextContent("Andrea Reyes")
    await userEvent.click(canvas.getByRole("button", { name: "Schedule Andrea Reyes" }))
    await expect(args.onSchedule).toHaveBeenCalled()
  },
}
export const Phone: Story = { globals: PHONE }

/** Nothing waits for a day. */
export const Empty: Story = { args: { jobs: [] } }
export const EmptyPhone: Story = { ...Empty, globals: PHONE }

export const SortedNewest: Story = { args: { defaultSort: "newest" } }
export const SortedNewestPhone: Story = { ...SortedNewest, globals: PHONE }

export const SortedByName: Story = { args: { defaultSort: "name" } }

/** A row lit from the map or the calendar. */
export const RowLitFromOutside: Story = { args: { hoverId: "u-2" } }
export const RowLitFromOutsidePhone: Story = { ...RowLitFromOutside, globals: PHONE }

/** The calendar's drag library hands each row its props; the row is marked draggable and shows a grip. */
export const DraggableRows: Story = { args: { dragProps: (id) => ({ "aria-roledescription": "draggable", id: `drag-${id}` }) } }
export const DraggableRowsPhone: Story = { ...DraggableRows, globals: PHONE }

const MANY: UnscheduledPanelProps["jobs"] = [
  ...UNSCHEDULED,
  { id: "u-5", customer: "Erin Stahl", town: "Louisville", service: "Spring turn-on", length: "1 h", addedOn: "2026-11-24", preference: "Late May", preferenceFrom: from("turn-on", "later") },
  { id: "u-6", customer: "Faye Ochoa", town: "Erie", service: "Fall blowout", length: "45 min", addedOn: "2026-11-25", preference: "Early October", preferenceFrom: from("blowout", "earlier") },
  { id: "u-7", customer: "Gil Marsh", town: "Firestone", service: "Spring turn-on", length: "1 h", addedOn: "2026-11-26", preference: "Mid May", preferenceFrom: from("turn-on", "recommended") },
]

/** A long list: Season Pass visits show the customer's preference and the sort has Town and Preference (turn-ons first). */
export const Preferences: Story = {
  args: { jobs: MANY, defaultSort: "preference" },
  // On a phone the list is a sheet drawn outside the canvas, so the whole page is read.
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body)
    const rows = (await page.findAllByRole("listitem")).filter((li) => li.getAttribute("data-slot") === "unscheduled-row")
    await expect(rows[0]).toHaveTextContent("Preference: Early May")
    await expect(rows[1]).toHaveTextContent("Preference: Mid May")
    await expect(page.getByRole("radio", { name: "Preference" })).toBeChecked()
  },
}
export const PreferencesPhone: Story = { ...Preferences, globals: PHONE }
