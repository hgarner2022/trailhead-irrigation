import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fn, userEvent, within } from "storybook/test"
import { FieldEmpty, FieldError, FieldLoading, OfflineBanner } from "./FieldStates"
import { Sun } from "lucide-react"

// FieldStates: pure props, every state and one interaction each (docs/DESIGN.md, "Field app"; the Design system's Field app page shows it beside the others).
const meta = { title: "Admin/Tech view/Blocks/FieldStates", component: FieldEmpty, parameters: { layout: "padded" }, args: { icon: Sun, title: "x" } } satisfies Meta<typeof FieldEmpty>
export default meta
type Story = StoryObj<typeof meta>

export const Empty: Story = { args: { icon: Sun, title: "Nothing booked today." } }
export const ErrorState: Story = { render: () => <FieldError title="Couldn't load your day." line="Your changes are safe on this phone." onRetry={fn()} />, play: async ({ canvas }) => { await userEvent.click(canvas.getByRole("button", { name: "Try again" })) } }
export const Offline: Story = { render: () => <OfflineBanner waiting={2} />, play: async ({ canvas }) => { await expect(canvas.getByRole("status")).toHaveTextContent("No signal. 2 waiting to send.") } }
export const Loading: Story = { render: () => <FieldLoading /> }
