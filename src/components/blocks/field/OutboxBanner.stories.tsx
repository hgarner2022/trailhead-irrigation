import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fn, userEvent } from "storybook/test"
import { OutboxBanner } from "./OutboxBanner"

// What waits on the phone (Dec 1 2026, parity matrix O1): no signal with each waiting write named, nothing when online and clear, and a write the server refused with its words and two 48 pt buttons.
const meta = { title: "Admin/Tech view/Blocks/OutboxBanner", component: OutboxBanner, parameters: { layout: "padded" }, args: { online: false, waiting: [], refused: [] } } satisfies Meta<typeof OutboxBanner>
export default meta
type Story = StoryObj<typeof meta>

export const NoSignal: Story = { args: { waiting: [{ key: "a", label: "Mark done, 206 Coal Creek Dr" }, { key: "b", label: "Photo, 206 Coal Creek Dr" }] }, play: async ({ canvas }) => expect(canvas.getByRole("status")).toHaveTextContent("No signal. 2 waiting to send.") }
export const NoSignalNothingWaiting: Story = { play: async ({ canvas }) => expect(canvas.getByRole("status")).toHaveTextContent("No signal.") }
export const OnlineAndClear: Story = { args: { online: true }, play: async ({ canvasElement }) => expect(canvasElement.querySelector("[data-slot=field-outbox]")).toBeNull() }
export const Refused: Story = {
  args: { online: true, refused: [{ key: "a", label: "Mark done, 206 Coal Creek Dr", refusal: "That page is not here." }], onRetry: fn(), onRemove: fn() },
  play: async ({ canvas, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Try again" }))
    await expect(args.onRetry).toHaveBeenCalledWith("a")
    await userEvent.click(canvas.getByRole("button", { name: "Remove" }))
    await expect(args.onRemove).toHaveBeenCalledWith("a")
  },
}
