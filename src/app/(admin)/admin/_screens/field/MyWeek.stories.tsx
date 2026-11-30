import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fn } from "storybook/test"
import { myWeek } from "./field-model"
import { FINISHED, STOPS, TODAY } from "./field-fixture"
import { MyWeekScreen } from "./MyWeekScreen"

// The tech's next seven days, read only (Storybook only): the field view's Schedule tab. PROPOSAL words: none; "No visits yet." is the zero phrase Home's empty group uses too.

const meta = {
  title: "Admin/Tech view/My week",
  component: MyWeekScreen,
  args: { days: myWeek(STOPS, TODAY), onTab: fn() },
} satisfies Meta<typeof MyWeekScreen>
export default meta
type Story = StoryObj<typeof meta>

const phone = { globals: { viewport: { value: "phone", isRotated: false } } } as const

/** Friday has two visits, Monday two, Wednesday a repair; the other days say No visits yet. and keep their place. */
export const NextDays: Story = {
  ...phone,
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { name: "Friday, November 13" })).toBeInTheDocument()
    await expect(canvas.getByText("418 Aspen Ct")).toBeInTheDocument()
    await expect(canvas.queryAllByRole("button", { name: /Stop/ })).toHaveLength(0)
    await expect(canvas.getAllByText("No visits yet.").length).toBeGreaterThan(0)
  },
}

/** A week with nothing booked yet. */
export const NothingAhead: Story = { ...phone, args: { days: myWeek(FINISHED, TODAY) } }
