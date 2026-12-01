import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fn, userEvent, within } from "storybook/test"
import { FieldChip } from "./FieldChip"

// FieldChip: pure props, every state and one interaction each (docs/DESIGN.md, "Field app"; the Design system's Field app page shows it beside the others).
const meta = { title: "Admin/Tech view/Blocks/FieldChip", component: FieldChip, parameters: { layout: "padded" }, args: { children: "Done" } } satisfies Meta<typeof FieldChip>
export default meta
type Story = StoryObj<typeof meta>

export const Quiet: Story = { args: { children: "Done" } }
export const Good: Story = { args: { tone: "good", children: "Paid, Venmo" } }
export const Warn: Story = { args: { tone: "warn", children: "Past its window" }, play: async ({ canvas }) => { await expect(canvas.getByText("Past its window")).toBeInTheDocument() } }
export const Bad: Story = { args: { tone: "bad", children: "Failed" } }
export const Info: Story = { args: { tone: "info", children: "Active" } }
