import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fn } from "storybook/test"
import { ScheduleDialog } from "./ScheduleDialog"
import { FORCED, OPENINGS } from "@/components/blocks/scheduler-panels-fixtures"
import type { BestTimes } from "@/components/blocks/best-times"

// The Schedule the job dialog (Hannah, Dec 1 2026: "a little cleaner, better designed"): one quiet line for the job, one row per opening, the same four parts each time
// (day, time, person, and one note only when it differs), Recommended once, and "Another day" swapping the list for the calendar. 1280 and 375 for each state.
const LAPTOP = { viewport: { value: "laptop", isRotated: false } }
const PHONE = { viewport: { value: "phone", isRotated: false } }

const best = (over: Partial<BestTimes> = {}): BestTimes => ({
  today: "2026-11-24",
  people: ["Ryan Garner", "Tech Two"],
  rows: OPENINGS,
  forced: FORCED,
  stopsOf: () => [],
  dayRows: () => ({ rows: OPENINGS.slice(0, 2), forced: [] }),
  ...over,
})

const meta = {
  title: "Admin/Schedule the job dialog",
  component: ScheduleDialog,
  parameters: { layout: "fullscreen" },
  globals: LAPTOP,
  args: { verb: "Schedule", first: "Dana", service: "Sprinkler repair", address: "480 Briggs St", minutes: 60, best: best(), onClose: fn(), onConfirm: fn() },
} satisfies Meta<typeof ScheduleDialog>
export default meta
type Story = StoryObj<typeof meta>

const dialog = () => document.body.querySelector<HTMLElement>('[data-slot="flow-schedule"]')!

/** Suggestions: one row each, Recommended on the first only, no repeated "No extra driving". */
export const Suggestions: Story = {
  play: async () => {
    await expect(document.body.querySelectorAll('[data-slot="opening"][data-recommended]')).toHaveLength(1)
    await expect(dialog().textContent).not.toContain("No extra driving")
  },
}
export const SuggestionsPhone: Story = { ...Suggestions, globals: PHONE }

/** Another day: the list is swapped for the calendar and that day's times, with a way back. */
export const AnotherDayOpen: Story = {
  play: async ({ userEvent }) => {
    const button = Array.from(document.body.querySelectorAll("button")).find((b) => b.textContent === "Another day")!
    await userEvent.click(button)
    await expect(document.body.querySelector('[data-slot="another-day"]')).not.toBeNull()
    // The suggestions list is gone (no Recommended row); only that one day's own times remain, under the calendar.
    await expect(document.body.querySelector('[data-slot="opening"][data-recommended]')).toBeNull()
    await expect(document.body.querySelector('[data-slot="day-times"]')).not.toBeNull()
    await expect(Array.from(document.body.querySelectorAll("button")).some((b) => b.textContent === "Back to suggestions")).toBe(true)
  },
}
export const AnotherDayOpenPhone: Story = { ...AnotherDayOpen, globals: PHONE }

/** No open day: the empty state and the calendar at once. */
export const NoOpenDay: Story = {
  args: { best: best({ rows: [], forced: [], dayRows: () => ({ rows: [], forced: [] }) }) },
  play: async () => {
    await expect(document.body.querySelector('[data-slot="another-day"]')).not.toBeNull()
  },
}
export const NoOpenDayPhone: Story = { ...NoOpenDay, globals: PHONE }
