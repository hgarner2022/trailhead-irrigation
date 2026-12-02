import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fn, userEvent, within } from "storybook/test"
import { PermissionAsk } from "./PermissionAsk"

// PermissionAsk: pure props, every state and one interaction each (docs/DESIGN.md, "Field app"; the Design system's Field app page shows it beside the others).
const meta = { title: "Admin/Tech view/Blocks/PermissionAsk", component: PermissionAsk, parameters: { layout: "padded" }, args: { kind: "camera", title: "t", line: "l" } } satisfies Meta<typeof PermissionAsk>
export default meta
type Story = StoryObj<typeof meta>

export const Location: Story = { args: { kind: "location", title: "Use your location for Directions?", line: "Only while the app is open.", onAllow: fn(), onLater: fn() }, play: async ({ canvas, args }) => { await userEvent.click(canvas.getByRole("button", { name: "Allow" })); await expect(args.onAllow).toHaveBeenCalled() } }
export const Notifications: Story = { args: { kind: "notifications", title: "Tell you when a visit is assigned to you?", line: "You can change this in More." } }
export const Camera: Story = { args: { kind: "camera", title: "Use the camera for photos?", line: "Only when you press Add photo." } }
