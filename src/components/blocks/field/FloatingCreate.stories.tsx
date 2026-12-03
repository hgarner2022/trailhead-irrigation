import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fn, userEvent } from "storybook/test"
import { FloatingCreate } from "./FloatingCreate"

// The round "+" (Jobber's quick create, Dec 3 2026): bottom right, above the tab bar. The frame draws it on every root screen and leaves it out on the stop.
const meta = { title: "Admin/Tech view/Blocks/FloatingCreate", component: FloatingCreate, parameters: { layout: "fullscreen" }, args: { onClick: fn() }, decorators: [(Story) => <div data-slot="field-app" className="relative min-h-80 [--admin-tabbar-h:3.5rem]"><Story /></div>] } satisfies Meta<typeof FloatingCreate>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  globals: { viewport: { value: "phone", isRotated: false } },
  play: async ({ canvas, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Create" }))
    await expect(args.onClick).toHaveBeenCalled()
  },
}
