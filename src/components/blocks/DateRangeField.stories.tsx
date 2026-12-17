import { useState } from "react"
import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, userEvent, within } from "storybook/test"
import { DateRangeField } from "./DateRangeField"
import { CUSTOM_RANGE, choiceOf, rangePresets, type RangeChoice } from "./date-range"

const TODAY = "2026-11-12"
const PRESETS = rangePresets(TODAY)

function Held({ start }: { start: RangeChoice }) {
  const [value, setValue] = useState(start)
  return <DateRangeField presets={PRESETS} value={value} onChange={setValue} min="2024-12-01" max={TODAY} />
}

const meta = {
  title: "Blocks/DateRangeField",
  component: DateRangeField,
  parameters: { layout: "padded", docs: { description: { component: "The one date range of a report: the presets as a menu, the days they stand for in words, and a custom range on the product's one calendar." } } },
  args: { presets: PRESETS, value: choiceOf(PRESETS, "last-12-months"), onChange: () => {}, min: "2024-12-01", max: TODAY },
  render: (args) => <Held start={args.value} />,
} satisfies Meta<typeof DateRangeField>
export default meta
type Story = StoryObj<typeof meta>

/** The range is named on the button and written out beside it. Choosing another preset changes both. */
export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText("Dec 1, 2025 to Nov 12, 2026")).toBeVisible()
    await userEvent.click(canvas.getByRole("button", { name: /Date range, Last 12 months/ }))
    await userEvent.click(await within(document.body).findByRole("menuitemradio", { name: "This year" }))
    await expect(await canvas.findByText("Jan 1 to Nov 12, 2026")).toBeVisible()
  },
}

/** Custom range: two day fields, each the one calendar. */
export const Custom: Story = { args: { value: { key: CUSTOM_RANGE, range: { from: "2026-04-01", to: "2026-06-30" } } } }

/** A range of one month. */
export const Empty: Story = { name: "This month", args: { value: choiceOf(PRESETS, "this-month") } }

export const Phone: Story = { globals: { viewport: { value: "phone", isRotated: false } } }
export const PhoneCustom: Story = { name: "Phone, custom", globals: { viewport: { value: "phone", isRotated: false } }, args: { value: { key: CUSTOM_RANGE, range: { from: "2026-04-01", to: "2026-06-30" } } } }
