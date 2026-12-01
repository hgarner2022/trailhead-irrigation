import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fn, userEvent, within } from "storybook/test"
import { ChoiceRows } from "./ChoiceRows"

// ChoiceRows: pure props, every state and one interaction each (docs/DESIGN.md, "Field app"; the Design system's Field app page shows it beside the others).
const meta = { title: "Admin/Tech view/Blocks/ChoiceRows", component: ChoiceRows, parameters: { layout: "padded" }, args: { legend: "x", options: [], value: "", onChange: () => {} } } satisfies Meta<typeof ChoiceRows>
export default meta
type Story = StoryObj<typeof meta>

const options = [{ value: "card", label: "Charge the card as agreed", wide: true }, { value: "check", label: "Check" }, { value: "venmo", label: "Venmo" }, { value: "cash", label: "Cash" }, { value: "tap", label: "Tap to Pay on iPhone", detail: "Coming soon", wide: true, disabled: true }]
export const Payment: Story = { args: { legend: "How is this paid?", options, value: "card", onChange: fn(), grid: true }, play: async ({ canvas, args }) => { await userEvent.click(canvas.getByRole("radio", { name: "Cash" })); await expect(args.onChange).toHaveBeenCalledWith("cash"); await userEvent.click(canvas.getByRole("radio", { name: /Tap to Pay/ })); await expect(args.onChange).toHaveBeenCalledTimes(1) } }
export const Services: Story = { args: { legend: "Service", options: [{ value: "a", label: "Spring turn-on", detail: "$145" }, { value: "b", label: "Fall blowout", detail: "$95" }], value: "a", onChange: fn() } }
