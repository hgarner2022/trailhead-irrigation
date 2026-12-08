import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fn, userEvent, within } from "storybook/test"
import { AppSignIn } from "./AppSignIn"

// AppSignIn: pure props, every state and one interaction each (docs/DESIGN.md, "Field app"; the Design system's Field app page shows it beside the others).
const meta = { title: "Admin/Tech view/Blocks/AppSignIn", component: AppSignIn, parameters: { layout: "padded" }, args: {} } satisfies Meta<typeof AppSignIn>
export default meta
type Story = StoryObj<typeof meta>

export const Email: Story = { args: { onSend: fn() }, play: async ({ canvas, args }) => { await userEvent.type(canvas.getByLabelText("Work email"), "ryan@trailheadirrigation.com"); await userEvent.click(canvas.getByRole("button", { name: "Send link" })); await expect(args.onSend).toHaveBeenCalled() } }
export const Code: Story = { args: { step: "code", email: "ryan@trailheadirrigation.com" }, play: async ({ canvas }) => { await userEvent.type(canvas.getByLabelText("Code"), "123456"); await expect(canvas.getByRole("button", { name: "Sign in" })).toBeEnabled() } }
export const Denied: Story = { args: { step: "denied" } }
export const Failed: Story = { args: { step: "failed" } }
