import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect } from "storybook/test"
import { DayAtTime } from "./DayAtTime"

// A day and its exact time as one headline: on a phone the line breaks between the day and the time, never inside the date. At 320, 375 and 1280.
const meta = {
  title: "Blocks/DayAtTime",
  component: DayAtTime,
  parameters: { layout: "padded" },
  render: ({ children }) => (
    <h2 className="type-title max-w-xs text-navy sm:max-w-none">
      <DayAtTime>{children}</DayAtTime>
    </h2>
  ),
  args: { children: "Wednesday, April 28 at 10:30 am" },
} satisfies Meta<typeof DayAtTime>
export default meta
type Story = StoryObj<typeof meta>

export const Phone: Story = {
  globals: { viewport: { value: "phone", isRotated: false } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading")).toHaveTextContent("Wednesday, April 28 at 10:30 am")
  },
}
export const Laptop: Story = { globals: { viewport: { value: "laptop", isRotated: false } } }
/** A heading with no time is drawn as it is. */
export const DayOnly: Story = { args: { children: "Wednesday, April 28" }, globals: { viewport: { value: "phone", isRotated: false } } }
