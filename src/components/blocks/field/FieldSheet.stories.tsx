import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fn, userEvent, within } from "storybook/test"
import { FieldSheet } from "./FieldSheet"

// FieldSheet: pure props, every state and one interaction each (docs/DESIGN.md, "Field app"; the Design system's Field app page shows it beside the others).
const meta = { title: "Admin/Tech view/Blocks/FieldSheet", component: FieldSheet, parameters: { layout: "padded" }, args: { open: true, onOpenChange: () => {}, title: "t", children: null } } satisfies Meta<typeof FieldSheet>
export default meta
type Story = StoryObj<typeof meta>

export const Open: Story = { args: { open: true, onOpenChange: fn(), title: "On my way", description: "Texts the customer that you are coming. You can send one per visit per day.", primary: { label: "Send text", onClick: fn() }, children: <span className="sr-only">Confirm</span> }, play: async ({ canvasElement, args }) => { const b = within(canvasElement.ownerDocument.body); await userEvent.click(await b.findByRole("button", { name: "Send text" })); await expect(args.primary!.onClick).toHaveBeenCalled() } }
