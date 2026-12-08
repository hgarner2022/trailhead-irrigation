import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fn, userEvent } from "storybook/test"
import { FieldTabBar } from "./FieldTabBar"

// The phone app's tab bar from the one spec: the same four tabs for both roles (Home, Schedule, Search, Messages), every tab an icon and a label, one active style, a count only on Messages.
const meta = { title: "Admin/Tech view/Blocks/FieldTabBar", component: FieldTabBar, parameters: { layout: "fullscreen" }, args: { role: "admin", active: "home", messages: 3, onSelect: fn() } } satisfies Meta<typeof FieldTabBar>
export default meta
type Story = StoryObj<typeof meta>

const phone = { globals: { viewport: { value: "phone", isRotated: false } } } as const

export const Default: Story = {
  ...phone,
  play: async ({ canvas, args }) => {
    for (const name of ["Home", "Schedule", "Search", /Messages/]) await expect(canvas.getByRole("button", { name })).toBeInTheDocument()
    await expect(canvas.getByRole("button", { name: "Home" })).toHaveAttribute("aria-current", "page")
    await userEvent.click(canvas.getByRole("button", { name: "Schedule" }))
    await expect(args.onSelect).toHaveBeenCalledWith("schedule")
  },
}
/** A tech: the same four tabs (no Jobs, no Needs action, no More, no Timesheet); no count at zero. */
export const Empty: Story = { ...phone, args: { role: "tech", active: "schedule", messages: 0 }, play: async ({ canvas }) => { await expect(canvas.queryByText("0")).toBeNull(); await expect(canvas.queryByRole("button", { name: "Jobs" })).toBeNull() } }
export const Phone: Story = { ...phone, args: { active: "messages" } }
