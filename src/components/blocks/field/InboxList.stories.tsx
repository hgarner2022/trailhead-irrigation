import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fn, userEvent, within } from "storybook/test"
import { InboxList } from "./InboxList"

// InboxList: pure props, every state and one interaction each (docs/DESIGN.md, "Field app"; the Design system's Field app page shows it beside the others).
const meta = { title: "Admin/Tech view/Blocks/InboxList", component: InboxList, parameters: { layout: "padded" }, args: { items: [] } } satisfies Meta<typeof InboxList>
export default meta
type Story = StoryObj<typeof meta>

export const Mixed: Story = { args: { onOpen: fn(), items: [{ id: "1", kind: "reply", title: "Nick Larson replied", line: "Can you come after 3?", time: "10:52 am", unread: true }, { id: "2", kind: "paid", title: "Paid, card", line: "Christopher Bishop, $95", time: "9:40 am" }, { id: "3", kind: "late", title: "A visit is late", line: "206 Coal Creek Dr", time: "12:30 pm" }] }, play: async ({ canvas, args }) => { await userEvent.click(canvas.getByRole("button", { name: /Nick Larson/ })); await expect(args.onOpen).toHaveBeenCalledWith("1") } }
