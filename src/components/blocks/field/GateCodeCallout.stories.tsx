import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fn, userEvent, within } from "storybook/test"
import { GateCodeCallout } from "./GateCodeCallout"

// GateCodeCallout: pure props, every state and one interaction each (docs/DESIGN.md, "Field app"; the Design system's Field app page shows it beside the others).
const meta = { title: "Admin/Tech view/Blocks/GateCodeCallout", component: GateCodeCallout, parameters: { layout: "padded" }, args: { code: "4512" } } satisfies Meta<typeof GateCodeCallout>
export default meta
type Story = StoryObj<typeof meta>

export const CodeAndNote: Story = { args: { code: "4512", note: "Must be home. Side gate sticks." }, play: async ({ canvas }) => { await expect(canvas.getByText("4512")).toBeInTheDocument(); await userEvent.click(canvas.getByRole("button", { name: /Copy/ })) } }
export const NoteOnly: Story = { args: { note: "Ring the bell; the dog is friendly." } }
