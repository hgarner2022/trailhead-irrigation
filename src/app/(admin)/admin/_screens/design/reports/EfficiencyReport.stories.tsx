import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, within } from "storybook/test"
import { DesignShell } from "../DesignShell"
import { EfficiencyReport } from "./EfficiencyReport"
import { EARLY_DAYS, EARLY_TODAY, EFFICIENCY_TODAY, SAMPLE_BOOKINGS, SAMPLE_DAYS } from "./efficiency-fixtures"
import { counted, figuresOf, type BookingFact, type DayFact } from "./efficiency-model"

// The Efficiency report (docs/plans/2026-12-28-scheduling-efficiency-research.md, step 4) over sample days: nothing fetched.

const meta = { title: "Admin/Efficiency report", parameters: { layout: "fullscreen", docs: { description: { component: "How full the days are, by week. The live page is /admin/reports/efficiency; these are sample days." } } } } satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

const laptop = { viewport: { value: "laptop", isRotated: false } }
const phone = { viewport: { value: "phone", isRotated: false } }

const report = (days: readonly DayFact[], bookings: readonly BookingFact[], today: string) => (
  <DesignShell current="reports">
    <EfficiencyReport days={days} bookings={bookings} today={today} />
  </DesignShell>
)

const year = { from: "2027-01-01", to: EFFICIENCY_TODAY }
const whole = figuresOf(counted(SAMPLE_DAYS, year, EFFICIENCY_TODAY), counted(SAMPLE_BOOKINGS, year, EFFICIENCY_TODAY))

export const Filled: Story = {
  name: "Filled",
  globals: laptop,
  render: () => report(SAMPLE_DAYS, SAMPLE_BOOKINGS, EFFICIENCY_TODAY),
  play: async ({ canvasElement }) => {
    const band = within(await within(canvasElement).findByRole("group", { name: "Summary" }))
    await expect(band.getByText(whole.visitsPerDay!.toFixed(1))).toBeInTheDocument()
    await expect(band.getByText(`${whole.drivePerVisit} min`)).toBeInTheDocument()
    await expect(band.getByText(`${whole.took} of ${whole.booked} customer bookings`)).toBeInTheDocument()
  },
}
export const FilledPhone: Story = { ...Filled, name: "Filled, phone", globals: phone }
export const Early: Story = {
  name: "Early",
  globals: laptop,
  render: () => report(EARLY_DAYS, [], EARLY_TODAY),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByText("No customer bookings recorded yet")).toBeInTheDocument()
    await expect(canvas.getAllByText("Not enough yet").length).toBeGreaterThan(0)
  },
}
export const Empty: Story = {
  name: "Empty",
  globals: laptop,
  render: () => report([], [], EFFICIENCY_TODAY),
  play: async ({ canvasElement }) => {
    await expect(await within(canvasElement).findByText("No visits yet.")).toBeInTheDocument()
  },
}
export const EmptyPhone: Story = { ...Empty, name: "Empty, phone", globals: phone }
