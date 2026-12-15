import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fn } from "storybook/test"
import { WorklistBody, WorklistToolbar, useWorklist, type WorklistOptions } from "./UnscheduledWorklist"
import { SEASON_JOBS, SEASON_TODAY, seasonPreference } from "./unscheduled-season-fixture"

// The two parts of the season's worklist on their own, in a column the width of the Schedule's side panel: the controls `UnscheduledPanel` pins under its heading, and the groups it scrolls.
// The panel itself, docked and as the phone's sheet, is Blocks/Scheduler/UnscheduledPanel (Worklist).

function Parts({ options, onSchedule }: { options: WorklistOptions; onSchedule: () => void }) {
  const w = useWorklist(SEASON_JOBS, options)
  return (
    <div className="mx-auto w-[328px] max-w-full border-x border-border bg-background">
      <div className="border-b border-border px-4 py-3"><WorklistToolbar w={w} /></div>
      <div className="px-4 py-3"><WorklistBody w={w} onSchedule={onSchedule} /></div>
    </div>
  )
}

const meta = {
  title: "Blocks/Scheduler/UnscheduledWorklist",
  component: Parts,
  parameters: { layout: "fullscreen" },
  args: { options: { today: SEASON_TODAY }, onSchedule: fn() },
} satisfies Meta<typeof Parts>
export default meta
type Story = StoryObj<typeof meta>

/** Grouped by Preference: the one-off jobs first, October folded. */
export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole("listitem")).toHaveLength(39)
  },
}
/** A group's heading offers the way to its week when the host says the calendar shows none of its days. */
export const WithTheWayToAWeek: Story = { args: { options: { today: SEASON_TODAY, weekOf: (p) => (p.from === seasonPreference("turn-on", "recommended").from ? { label: "Week of Apr 26", go: () => {} } : null) } } }
export const ByTown: Story = { args: { options: { today: SEASON_TODAY, defaultGroupBy: "town" } } }
export const NoMatch: Story = { args: { options: { today: SEASON_TODAY, defaultFilters: { query: "Zimmer" } } } }
export const Phone: Story = { globals: { viewport: { value: "phone", isRotated: false } } }
