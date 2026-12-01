import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fn, userEvent, within } from "storybook/test"
import { UpdateRequired } from "./UpdateRequired"

// UpdateRequired: pure props, every state and one interaction each (docs/DESIGN.md, "Field app"; the Design system's Field app page shows it beside the others).
const meta = { title: "Admin/Tech view/Blocks/UpdateRequired", component: UpdateRequired, parameters: { layout: "padded" }, args: {} } satisfies Meta<typeof UpdateRequired>
export default meta
type Story = StoryObj<typeof meta>

export const Old: Story = { args: { onUpdate: fn() }, play: async ({ canvas, args }) => { await userEvent.click(canvas.getByRole("button", { name: "Update" })); await expect(args.onUpdate).toHaveBeenCalled() } }
