import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fn, userEvent, within } from "storybook/test"
import { pickDay } from "@/components/blocks/day-calendar-kit"
import { NotDoneSheet } from "./NotDoneSheet"

// Not done in the field (Hannah, Dec 1 2026): "Why", four reasons none chosen, "Pick a new day" off until one is, then the Move dialog's calendar with "Move and text the customer", "Move without texting" and "Later".
const OFFERS = [{ day: "2026-11-13", times: [{ start: "09:00", best: true }] }, { day: "2026-11-16", times: [{ start: "08:00", best: true }] }]
const meta = { title: "Admin/Tech view/Blocks/NotDoneSheet", component: NotDoneSheet, parameters: { layout: "fullscreen" }, args: { open: true, onOpenChange: fn(), offers: OFFERS, onRecord: fn(async () => ({ ok: true as const })), onMove: fn(async () => ({ ok: true as const })), onLater: fn() } } satisfies Meta<typeof NotDoneSheet>
export default meta
type Story = StoryObj<typeof meta>

export const Reasons: Story = {
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await expect(await body.findByRole("radio", { name: "Could not get in" })).toHaveAttribute("aria-checked", "false")
    await expect(body.getByRole("button", { name: "Pick a new day" })).toBeDisabled()
  },
}

export const PickADay: Story = {
  play: async ({ canvasElement, args }) => {
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(await body.findByRole("radio", { name: "Customer asked to wait" }))
    await userEvent.click(body.getByRole("button", { name: "Pick a new day" }))
    await expect(args.onRecord).toHaveBeenCalledWith("customer-asked-to-wait", undefined)
    await pickDay(body, userEvent, "2026-11-16")
    await userEvent.click(await body.findByRole("button", { name: "Move without texting" }))
    await expect(args.onMove).toHaveBeenCalledWith(expect.objectContaining({ day: "2026-11-16" }), false)
  },
}
