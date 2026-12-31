import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fn, screen } from "storybook/test"
import snapshot from "@/lib/admin/fixtures/snapshot.json"
import type { Pass } from "@/lib/admin/types"
import { PassActions } from "./PassActions"

// passes[3] bought the two visits, so Add July inspection shows; its turn-on
// and blowout have no day, so both Change buttons show; nothing is done, so
// Cancel a visit offers both visits.
const passes = snapshot.passes as Pass[]
const twoVisits = passes[3]
const withInspection = passes[0]

const meta = {
  title: "Blocks/PassActions",
  component: PassActions,
  parameters: { layout: "padded" },
  args: { pass: twoVisits, onAddInspection: fn(), onChangePreference: fn(), onSkip: fn() },
} satisfies Meta<typeof PassActions>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

/** Andrea's pass has the inspection and a done turn-on: no Add, one Change, Skip offers two. */
export const WithInspection: Story = {
  args: { pass: withInspection, voice: "admin" },
}

export const AddInspection: Story = {
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Add mid-season inspection" }))
    await userEvent.click(await screen.findByRole("button", { name: "Add it" }))
    await expect(await screen.findByRole("dialog", { name: "The mid-season inspection is on your pass." })).toBeInTheDocument()
    await expect(args.onAddInspection).toHaveBeenCalledWith(twoVisits.id)
  },
}

/** The office's Cancel a visit, in the admin's "Change the pass": the one cancel flow's words, one optional Reason box, the destructive Cancel visit, every visit not complete offered (no 24-hour cut-off for staff). */
export const SkipVisit: Story = {
  args: { voice: "admin" },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Cancel a visit" }))
    await expect(await screen.findAllByRole("radio")).toHaveLength(twoVisits.visits.filter((v) => !v.completedAt).length)
    await userEvent.click(await screen.findByRole("radio", { name: /Fall blowout/ }))
    await userEvent.type(screen.getByRole("textbox", { name: "Reason" }), "Moving away")
    await expect(screen.queryByRole("button", { name: /Cancel it|Skip/ })).toBeNull()
    await userEvent.click(await screen.findByRole("button", { name: "Cancel visit" }))
    await expect(await screen.findByRole("dialog", { name: "Fall blowout canceled." })).toBeInTheDocument()
    await expect(args.onSkip).toHaveBeenCalledWith(twoVisits.id, "blowout", "Moving away")
  },
}

/** The customer has no skip here: a visit is canceled from its own line with the visit page's Cancel visit sheet. */
export const NoSkipForTheCustomer: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("button", { name: "Cancel a visit" })).toBeNull()
  },
}

/** A cancelled pass has no actions. */
export const Canceled: Story = {
  args: { pass: { ...twoVisits, status: "cancelled" } },
}
