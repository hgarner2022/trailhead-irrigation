import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fn, userEvent, within } from "storybook/test"
import { AppTabBar } from "./AppTabBar"

// AppTabBar: pure props, every state and one interaction each (docs/DESIGN.md, "Field app"; the Design system's Field app page shows it beside the others).
const meta = { title: "Admin/Tech view/Blocks/AppTabBar", component: AppTabBar, parameters: { layout: "padded" }, args: { current: "day" } } satisfies Meta<typeof AppTabBar>
export default meta
type Story = StoryObj<typeof meta>

export const MyDay: Story = { args: { current: "day", onTab: fn() }, play: async ({ canvas, args }) => { await userEvent.click(canvas.getByRole("button", { name: /Customers/ })); await expect(args.onTab).toHaveBeenCalledWith("customers") } }
export const MoreUnread: Story = { args: { current: "more", unread: true } }
