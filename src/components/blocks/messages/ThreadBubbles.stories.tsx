import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fn, within } from "storybook/test"
import { Bubbles } from "./ThreadBubbles"
import { messages } from "./messages-sample"

// The thread: ours on the right in navy with who sent it, the time and how it went; the customer's on the left; the day between days. A link in our text is not printed (the bubble's accessible description holds the whole text) and the record button sits under OUR newest bubble about a visit, never under a reply.
const meta = { title: "Blocks/Thread bubbles", component: Bubbles, args: { messages: messages.filter((m) => m.clientId === "c1"), today: "2026-11-12", recordFor: () => ({ label: "Open visit", onOpen: fn() }) } } satisfies Meta<typeof Bubbles>
export default meta
type Story = StoryObj<typeof meta>

export const LinkHidden: Story = {
  play: async ({ canvas, canvasElement }) => {
    const ours = canvasElement.querySelector("[data-slot=bubble][data-side=out]")!
    await expect(ours.querySelector("p")!.textContent).not.toMatch(/https?:/)
    await expect(ours.querySelector("p")!.getAttribute("aria-description")).toMatch(/https:\/\//)
    await expect(within(ours as HTMLElement).getByRole("button", { name: "Open visit" })).toBeInTheDocument()
    await expect(within(canvas.getByText("Gate will be unlocked.").closest("[data-slot=bubble]") as HTMLElement).queryByRole("button")).toBeNull()
  },
}
