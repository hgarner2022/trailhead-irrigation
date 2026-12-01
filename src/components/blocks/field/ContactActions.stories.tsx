import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fn, userEvent, within } from "storybook/test"
import { ContactActions } from "./ContactActions"

// ContactActions: pure props, every state and one interaction each (docs/DESIGN.md, "Field app"; the Design system's Field app page shows it beside the others).
const meta = { title: "Admin/Tech view/Blocks/ContactActions", component: ContactActions, parameters: { layout: "padded" }, args: { directionsHref: "x", street: "s", firstName: "f" } } satisfies Meta<typeof ContactActions>
export default meta
type Story = StoryObj<typeof meta>

export const All: Story = { args: { directionsHref: "https://maps.example/x", callHref: "tel:+13035550103", textHref: "sms:+13035550103", street: "206 Coal Creek Dr", firstName: "Amy" }, play: async ({ canvas }) => { await expect(canvas.getByRole("link", { name: "Call Amy" })).toHaveAttribute("href", "tel:+13035550103") } }
export const NoNumber: Story = { args: { directionsHref: "https://maps.example/x", street: "206 Coal Creek Dr", firstName: "Amy" }, play: async ({ canvas }) => { await expect(canvas.queryByRole("link", { name: "Call Amy" })).toBeNull() } }
