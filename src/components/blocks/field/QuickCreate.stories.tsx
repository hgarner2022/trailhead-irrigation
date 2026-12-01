import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fn, userEvent, within } from "storybook/test"
import { QuickCreate } from "./QuickCreate"

// QuickCreate: pure props, every state and one interaction each (docs/DESIGN.md, "Field app"; the Design system's Field app page shows it beside the others).
const meta = { title: "Admin/Tech view/Blocks/QuickCreate", component: QuickCreate, parameters: { layout: "padded" }, args: { onPick: () => {} } } satisfies Meta<typeof QuickCreate>
export default meta
type Story = StoryObj<typeof meta>

export const Three: Story = { args: { onPick: fn() }, play: async ({ canvas, args }) => { await userEvent.click(canvas.getByRole("button", { name: "Book a job" })); await expect(args.onPick).toHaveBeenCalledWith("book") } }
