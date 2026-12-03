import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fn, userEvent, within } from "storybook/test"
import { ActionBar } from "./ActionBar"

// ActionBar: pure props, every state and one interaction each (docs/DESIGN.md, "Field app"; the Design system's Field app page shows it beside the others).
const meta = { title: "Admin/Tech view/Blocks/ActionBar", component: ActionBar, parameters: { layout: "padded" }, args: { primary: { label: "On my way" } } } satisfies Meta<typeof ActionBar>
export default meta
type Story = StoryObj<typeof meta>

export const OnePrimary: Story = { args: { primary: { label: "On my way", onClick: fn() } }, play: async ({ canvas, args }) => { await userEvent.click(canvas.getByRole("button", { name: "On my way" })); await expect(args.primary.onClick).toHaveBeenCalled() } }
export const WithSecondary: Story = { args: { primary: { label: "Mark complete" }, secondary: { label: "Not complete" } } }
export const DisabledWithNote: Story = { args: { primary: { label: "Charge $95", disabled: true }, note: "No signal. A tap needs signal." }, play: async ({ canvas }) => { await expect(canvas.getByRole("button", { name: "Charge $95" })).toBeDisabled() } }
