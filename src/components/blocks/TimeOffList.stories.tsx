import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fn, within } from "storybook/test"
import { TimeOffList } from "./TimeOffList"
import { timeOffWords } from "@/app/(admin)/admin/_screens/design/schedule-prototype-model"

// A person's saved time off, one line a day with Remove (Settings, People and the Time off dialog on the Schedule). At 375 and 1280.
const LAPTOP = { viewport: { value: "laptop", isRotated: false } }
const PHONE = { viewport: { value: "phone", isRotated: false } }

const list = [
  { id: "a", personId: "p1", day: "2026-11-23", start: null, end: null },
  { id: "b", personId: "p1", day: "2026-11-20", start: 720, end: 840 },
  { id: "c", personId: "p2", day: "2026-11-24", start: null, end: null },
]

const meta = {
  title: "Blocks/Scheduler/TimeOffList",
  component: TimeOffList,
  parameters: { layout: "padded" },
  globals: LAPTOP,
  args: { person: { id: "p1", name: "Ryan Garner" }, list, words: timeOffWords, onRemove: fn() },
} satisfies Meta<typeof TimeOffList>
export default meta
type Story = StoryObj<typeof meta>

/** The person's days soonest first, Remove beside each; another person's days are not listed. */
export const Default: Story = {
  play: async ({ canvasElement, args, userEvent }) => {
    const c = within(canvasElement)
    await expect(c.getAllByRole("listitem")).toHaveLength(2)
    await userEvent.click(c.getByRole("button", { name: /^Remove time off Fri, Nov 20, 12 to 2 pm for Ryan Garner$/ }))
    await expect(args.onRemove).toHaveBeenCalledWith("b")
  },
}

export const Phone: Story = { globals: PHONE }

/** Nobody saved: nothing is drawn unless a line is given. */
export const None: Story = { args: { person: { id: "p3", name: "Aaron" }, none: "None" } }
