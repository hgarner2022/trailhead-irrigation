import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fn, userEvent, within } from "storybook/test"
import { QuoteSheet } from "./QuoteSheet"

// QuoteSheet: pure props, every state and one interaction each (docs/DESIGN.md, "Field app"; the Design system's Field app page shows it beside the others).
const meta = { title: "Admin/Tech view/Blocks/QuoteSheet", component: QuoteSheet, parameters: { layout: "padded" }, args: { customer: { name: "c", line: "l" }, services: [], service: "", onService: () => {}, lines: [], onAddLine: () => {}, onRemoveLine: () => {}, total: "$0", channel: "text", channels: {}, onChannel: () => {} } } satisfies Meta<typeof QuoteSheet>
export default meta
type Story = StoryObj<typeof meta>

const base = { customer: { name: "Amy Reyes", line: "(303) 555-0101" }, services: [{ value: "turn-on", label: "Spring turn-on", detail: "$145" }, { value: "blowout", label: "Fall blowout", detail: "$95" }], service: "turn-on", onService: fn(), lines: [{ id: "base", name: "Spring turn-on", amount: "$145" }], onAddLine: fn(), onRemoveLine: fn(), total: "$145", channel: "text" as const, channels: { text: "(303) 555-0101", email: "amy@example.com" }, onChannel: fn() }
export const ServicePrice: Story = { args: base, play: async ({ canvas, args }) => { await userEvent.click(canvas.getByRole("button", { name: "Add a line" })); await userEvent.type(canvas.getByLabelText("Line"), "Valve"); await userEvent.type(canvas.getByLabelText("Amount"), "35"); await userEvent.click(canvas.getByRole("button", { name: "Add line" })); await expect(args.onAddLine).toHaveBeenCalledWith("Valve", 35) } }
export const WithDeposit: Story = { args: { ...base, deposit: { on: true, amount: "$50", onToggle: fn() } } }
export const Sent: Story = { args: { ...base, sent: true }, play: async ({ canvas }) => { await expect(canvas.getByText("Sent")).toBeInTheDocument() } }
