import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fn, userEvent, within } from "storybook/test"
import { ChecklistRow } from "./ChecklistRow"

// ChecklistRow: pure props, every state and one interaction each (docs/DESIGN.md, "Field app"; the Design system's Field app page shows it beside the others).
const meta = { title: "Admin/Tech view/Blocks/ChecklistRow", component: ChecklistRow, parameters: { layout: "padded" }, args: { label: "Walk the zones", checked: false, onChange: () => {} } } satisfies Meta<typeof ChecklistRow>
export default meta
type Story = StoryObj<typeof meta>

export const Open: Story = { args: { label: "Walk the zones", checked: false, onChange: fn() }, play: async ({ canvas, args }) => { await userEvent.click(canvas.getByRole("checkbox", { name: "Walk the zones" })); await expect(args.onChange).toHaveBeenCalledWith(true) } }
export const Done: Story = { args: { label: "Find the leak", checked: true, onChange: fn() } }
export const LongText: Story = { args: { label: "Walk the customer through the new controller schedule and the rain sensor and leave the card on the garage door", checked: false, onChange: fn() } }
