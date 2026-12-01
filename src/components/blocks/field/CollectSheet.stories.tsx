import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fn, userEvent, within } from "storybook/test"
import { CollectSheet } from "./CollectSheet"

// CollectSheet: pure props, every state and one interaction each (docs/DESIGN.md, "Field app"; the Design system's Field app page shows it beside the others).
const meta = { title: "Admin/Tech view/Blocks/CollectSheet", component: CollectSheet, parameters: { layout: "padded" }, args: { amount: "$95", options: [], value: "", onValue: () => {}, line: "" } } satisfies Meta<typeof CollectSheet>
export default meta
type Story = StoryObj<typeof meta>

const options = [{ value: "card", label: "Charge the card as agreed", wide: true }, { value: "check", label: "Check" }, { value: "venmo", label: "Venmo" }, { value: "cash", label: "Cash" }, { value: "invoice", label: "Send an invoice", wide: true }, { value: "tap", label: "Tap to Pay on iPhone", detail: "Coming soon", wide: true, disabled: true }]
export const CardOnFile: Story = { args: { amount: "$95", options, value: "card", onValue: fn(), line: "Charges the Visa ending 4242 for $95." }, play: async ({ canvas }) => { await expect(canvas.getByLabelText("Amount $95")).toBeInTheDocument(); await expect(canvas.getByRole("radio", { name: "Charge the card as agreed" })).toHaveAttribute("aria-checked", "true") } }
export const CheckWithNumber: Story = { args: { amount: "$145", options, value: "check", onValue: fn(), line: "Check number, and emails a receipt", reference: { label: "Check number", value: "", onChange: fn(), numeric: true } } }
export const Declined: Story = { args: { amount: "$95", options: options.slice(1), value: "check", onValue: fn(), line: "Emails a receipt", problem: "The card didn't go through. Pick another way." }, play: async ({ canvas }) => { await expect(canvas.getByRole("alert")).toBeInTheDocument() } }
