import { useState } from "react"
import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fn, within } from "storybook/test"
import { UnscheduledPanel, type UnscheduledPanelProps } from "./UnscheduledPanel"
import { UNSCHEDULED } from "./scheduler-panels-fixtures"
import { SEASON_JOBS, SEASON_TODAY } from "./unscheduled-season-fixture"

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

// The season's worklist (the design of Dec 15 2026): the same panel with `worklist`, over 45 visits with no day in early April. Search, the three filters and Group by are pinned under the
// heading; the groups' headings stick while their rows scroll; October starts folded. There is no sort and no Schedule all.
const TIMES = ["Thu, Apr 15 at 1:00 pm · Ryan", "Fri, Apr 16 at 11:00 am · Aaron", "Mon, May 3 at 8:00 am · Ryan", "Tue, May 4 at 9:30 am · Aaron"]
const worklist: Story = {
  args: { jobs: SEASON_JOBS.map((j, i) => (/April|May/.test(j.preference?.label ?? "") ? { ...j, suggestion: `Recommended: ${TIMES[i % 4]}` } : j)), onScheduleAll: undefined, worklist: { today: SEASON_TODAY } },
}
/** The list alone, 45 rows: grouped by Preference, the one-off jobs first, October folded. */
export const Worklist: Story = {
  ...worklist,
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("heading", { name: "Unscheduled (45)" })).toBeInTheDocument()
    await expect(canvas.getAllByRole("listitem").filter((li) => li.getAttribute("data-slot") === "unscheduled-row")).toHaveLength(39)
    await expect(canvas.queryByRole("button", { name: /^Schedule all/ })).toBeNull()
    await expect(canvas.queryByRole("radio", { name: "Oldest" })).toBeNull()
  },
}
export const WorklistPhone: Story = { ...worklist, globals: PHONE }
/** Grouped by town: the Preference is a chip on the row. */
export const WorklistByTown: Story = { ...worklist, args: { ...worklist.args, worklist: { today: SEASON_TODAY, defaultGroupBy: "town" } } }
export const WorklistByTownPhone: Story = { ...WorklistByTown, globals: PHONE }
/** The Town filter open: every town with how many visits it holds; the menu stays open while several are ticked. */
export const WorklistFilterMenuOpen: Story = {
  ...worklist,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Town" }))
    const menu = within(await within(document.body).findByRole("menu"))
    await userEvent.click(menu.getByRole("menuitemcheckbox", { name: /Erie/ }))
    await userEvent.click(menu.getByRole("menuitemcheckbox", { name: /Firestone/ }))
    await expect(await canvas.findByText(`${SEASON_JOBS.filter((j) => j.town === "Erie" || j.town === "Firestone").length} of 45`)).toBeInTheDocument()
  },
}
/** A search that matches nobody. */
export const WorklistNoMatch: Story = { ...worklist, args: { ...worklist.args, worklist: { today: SEASON_TODAY, defaultFilters: { query: "Zimmer" } } } }
export const WorklistNoMatchPhone: Story = { ...WorklistNoMatch, globals: PHONE }

/** All three filters on: each chip shows its count in the chevron's place, so the three stay on one row in the docked panel. */
export const WorklistThreeFilters: Story = {
  ...worklist,
  args: { ...worklist.args, worklist: { today: SEASON_TODAY, defaultFilters: { service: ["Spring turn-on"], town: ["Erie", "Longmont"], preference: ["Late April", "Early May"] } } },
  play: async ({ canvas }) => {
    const chips = [...document.querySelectorAll<HTMLElement>('[data-slot="data-grid-chip"]')]
    await expect(chips).toHaveLength(3)
    await expect(new Set(chips.map((c) => Math.round(c.getBoundingClientRect().top))).size).toBe(1)
    await expect(canvas.getByRole("button", { name: "Town, 2 chosen" })).toBeInTheDocument()
  },
}
export const WorklistThreeFiltersPhone: Story = { ...WorklistThreeFilters, globals: PHONE, play: undefined }
