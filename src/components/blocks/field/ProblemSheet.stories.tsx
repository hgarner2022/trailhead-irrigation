import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fn, userEvent, within } from "storybook/test"
import { ProblemSheet } from "./ProblemSheet"

// ProblemSheet: pure props, every state and one interaction each (docs/DESIGN.md, "Field app"; the Design system's Field app page shows it beside the others).
const meta = { title: "Admin/Tech view/Blocks/ProblemSheet", component: ProblemSheet, parameters: { layout: "padded" }, args: { reasons: [], value: "", onValue: () => {}, note: "", onNote: () => {} } } satisfies Meta<typeof ProblemSheet>
export default meta
type Story = StoryObj<typeof meta>

const reasons = [{ value: "could-not-get-in", label: "Could not get in" }, { value: "no-water", label: "No water on" }, { value: "other", label: "Something else" }]
export const Reasons: Story = { args: { reasons, value: "could-not-get-in", onValue: fn(), note: "", onNote: fn() }, play: async ({ canvas, args }) => { await userEvent.click(canvas.getByRole("radio", { name: "No water on" })); await expect(args.onValue).toHaveBeenCalledWith("no-water") } }
export const SomethingElse: Story = { args: { reasons, value: "other", onValue: fn(), note: "", onNote: fn() }, play: async ({ canvas }) => { await expect(canvas.getByLabelText("What happened")).toBeInTheDocument() } }
