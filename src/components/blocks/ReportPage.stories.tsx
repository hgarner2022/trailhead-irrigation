import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, within } from "storybook/test"
import { DateRangeField } from "./DateRangeField"
import { ReportPage } from "./ReportPage"
import { SectionCard } from "./SectionCard"
import { SegmentedControl } from "./SegmentedControl"
import { choiceOf, rangePresets } from "./date-range"

const PRESETS = rangePresets("2026-11-12")
const range = <DateRangeField presets={PRESETS} value={choiceOf(PRESETS, "last-12-months")} onChange={() => {}} min="2024-12-01" max="2026-11-12" />
const view = <SegmentedControl label="Group by" compact options={[{ value: "month", label: "By month" }, { value: "week", label: "By week" }]} value="month" onChange={() => {}} />

const meta = {
  title: "Blocks/ReportPage",
  component: ReportPage,
  parameters: { layout: "padded", docs: { description: { component: "The frame of one report: the way back to Reports, the name and the question, the date range and view switch, and one line that says how the report counts." } } },
  globals: { viewport: { value: "laptop", isRotated: false } },
  decorators: [(Story) => <div className="bg-cream p-6"><Story /></div>],
  args: {
    title: "Money in",
    question: "How much came in each month, against last year.",
    crumb: { label: "Reports", href: "/admin/reports" },
    range,
    controls: view,
    counted: "Counted the day it is paid. A refund counts against the day it went back.",
    children: <SectionCard title="By month">The report&apos;s totals, chart and table go here.</SectionCard>,
  },
} satisfies Meta<typeof ReportPage>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole("heading", { level: 1, name: "Money in" })).toBeVisible()
    await expect(canvas.getByRole("link", { name: "Reports" })).toHaveAttribute("href", "/admin/reports")
    await expect(canvas.getByText(/Counted the day it is paid/)).toBeVisible()
  },
}

/** A report with no controls and no counting line: the header and the body alone. */
export const Empty: Story = { args: { range: undefined, controls: undefined, counted: undefined, crumb: undefined } }

export const Phone: Story = { globals: { viewport: { value: "phone", isRotated: false } }, decorators: [(Story) => <div className="bg-cream p-4"><Story /></div>] }
