import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fn, userEvent, within } from "storybook/test"
import { FieldStopRow, FieldStopList } from "./StopRow"

// StopRow: pure props, every state and one interaction each (docs/DESIGN.md, "Field app"; the Design system's Field app page shows it beside the others).
const meta = { title: "Admin/Tech view/Blocks/StopRow", component: FieldStopRow, parameters: { layout: "padded" }, args: { time: "9 am", street: "s", line: "l" } } satisfies Meta<typeof FieldStopRow>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = { args: { time: "10 am", street: "206 Coal Creek Dr", line: "Christopher Bishop · Fall blowout", onOpen: fn(), name: "206 Coal Creek Dr" }, play: async ({ canvas, args }) => { await userEvent.click(canvas.getByRole("button", { name: "206 Coal Creek Dr" })); await expect(args.onOpen).toHaveBeenCalled() } }
export const Done: Story = { args: { time: "8 am", street: "100 Briggs St", line: "Amy Dawson · Fall blowout", done: true, state: { tone: "good", label: "Paid, Venmo" } } }
export const PastWindow: Story = { args: { time: "10 am", street: "206 Coal Creek Dr", line: "Christopher Bishop · Fall blowout", state: { tone: "warn", label: "Past its window" } } }
export const LongText: Story = { args: { time: "Any time", street: "1234 Extraordinarily Long Boulevard Northwest Unit 5B", line: "Bartholomew Featherstonehaugh-Smythe · Mid-season inspection" } }
export const ReadOnly: Story = { args: { time: "9 am", street: "418 Aspen Ct", line: "Jair · Fall blowout", readOnly: true } }
export const InAList: Story = { args: { time: "9 am", street: "x", line: "y" }, render: () => <FieldStopList label="Today"><FieldStopRow time="9 am" street="418 Aspen Ct" line="Jair · Fall blowout" /><FieldStopRow time="11 am" street="3 Elm St" line="Paul · Repair" /></FieldStopList>, play: async ({ canvas }) => { await expect(canvas.getAllByRole("listitem")).toHaveLength(2) } }
