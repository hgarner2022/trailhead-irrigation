import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fn, userEvent, within } from "storybook/test"
import { NewCustomerSheet } from "./NewCustomerSheet"

// NewCustomerSheet: pure props, every state and one interaction each (docs/DESIGN.md, "Field app"; the Design system's Field app page shows it beside the others).
const meta = { title: "Admin/Tech view/Blocks/NewCustomerSheet", component: NewCustomerSheet, parameters: { layout: "padded" }, args: { value: { name: "", mobile: "", street: "" }, onChange: () => {} } } satisfies Meta<typeof NewCustomerSheet>
export default meta
type Story = StoryObj<typeof meta>

export const Empty: Story = { args: { value: { name: "", mobile: "", street: "" }, onChange: fn() }, play: async ({ canvas, args }) => { await userEvent.type(canvas.getByLabelText("Name"), "A"); await expect(args.onChange).toHaveBeenCalled() } }
