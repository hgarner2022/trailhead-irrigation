import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fn, screen, within } from "storybook/test"
import snapshot from "@/lib/admin/fixtures/snapshot.json"
import type { Pass } from "@/lib/admin/types"
import { sampleInspectionDays } from "@/lib/booking/inspection-sample"
import { AddInspectionDialog } from "./AddInspectionDialog"

// "Add July inspection" (docs/plans/2026-12-01-pass-timing-rule.md): July open or within 14 days asks a day on the calendar (sample days here; the live page hands the server's open times), any earlier day asks a timing preference. The pass page's stories play the full path.
const pass = (snapshot.passes as Pass[])[3]!

const meta = { title: "Blocks/AddInspectionDialog", component: AddInspectionDialog, parameters: { layout: "padded" }, args: { pass, voice: "customer", onAdd: fn() } } satisfies Meta<typeof AddInspectionDialog>
export default meta
type Story = StoryObj<typeof meta>

/** Bought in April: July is months away, so the dialog asks a preference. */
export const Preference: Story = {
  args: { today: "2027-04-14" },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Add mid-season inspection" }))
    await expect(within(await screen.findByRole("dialog")).getByRole("button", { name: /^Our recommended/ })).toBeInTheDocument()
  },
}

/** June 20: July opens in 11 days, so the dialog asks a day. */
export const Day: Story = {
  args: { today: "2027-06-20", days: sampleInspectionDays("2027-06-20") },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Add mid-season inspection" }))
    await expect(within(await screen.findByRole("dialog")).getByText("July 2027")).toBeInTheDocument()
  },
}
