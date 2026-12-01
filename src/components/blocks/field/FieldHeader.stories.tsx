import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fn, userEvent, within } from "storybook/test"
import { FieldHeader, HeaderButtons } from "./FieldHeader"

// FieldHeader: pure props, every state and one interaction each (docs/DESIGN.md, "Field app"; the Design system's Field app page shows it beside the others).
const meta = { title: "Admin/Tech view/Blocks/FieldHeader", component: FieldHeader, parameters: { layout: "padded" }, args: { title: "Today" } } satisfies Meta<typeof FieldHeader>
export default meta
type Story = StoryObj<typeof meta>

export const Root: Story = { args: { title: "Today", line: "Thursday, November 12 · 5 visits", door: <HeaderButtons unread /> }, play: async ({ canvas }) => { await expect(canvas.getByRole("heading", { level: 1, name: "Today" })).toBeInTheDocument(); await expect(canvas.getByRole("button", { name: "Create" })).toBeInTheDocument() } }
export const DrillIn: Story = { args: { title: "206 Coal Creek Dr", line: "Christopher Bishop · Fall blowout", back: { label: "Today", onBack: fn() } }, play: async ({ canvas, args }) => { await userEvent.click(canvas.getByRole("button", { name: "Today" })); await expect(args.back!.onBack).toHaveBeenCalled() } }
export const LongTitle: Story = { args: { title: "1234 Extraordinarily Long Boulevard Northwest Unit 5B", line: "Bartholomew Featherstonehaugh-Smythe" } }
