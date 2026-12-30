import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, screen } from "storybook/test"
import { HomeSwitcher } from "./HomeSwitcher"

const panel = (words: string) => <p className="rounded-lg border border-border bg-card p-4 type-ui-body">{words}</p>
const meta = {
  title: "Blocks/HomeSwitcher",
  component: HomeSwitcher,
  args: { homes: [{ id: "a", street: "480 Briggs St, Erie", panel: panel("The pass at 480 Briggs St") }, { id: "b", street: "311 S Public Rd, Lafayette", panel: panel("The pass at 311 S Public Rd") }] },
} satisfies Meta<typeof HomeSwitcher>
export default meta
type Story = StoryObj<typeof meta>

/** The street with a caret; picking the other home shows that one instead. */
export const TwoHomes: Story = {}
export const Switches: Story = {
  tags: ["!dev", "!autodocs"],
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.queryByText("The pass at 311 S Public Rd")).toBeNull()
    await userEvent.click(canvas.getByRole("button", { name: "480 Briggs St, Erie" }))
    await userEvent.click(await screen.findByRole("menuitemradio", { name: "311 S Public Rd, Lafayette" }))
    await expect(await canvas.findByText("The pass at 311 S Public Rd")).toBeInTheDocument()
    await expect(canvas.queryByText("The pass at 480 Briggs St")).toBeNull()
  },
}
/** One home: no switcher at all. */
export const OneHome: Story = {
  args: { homes: [{ id: "a", street: "480 Briggs St, Erie", panel: panel("The pass at 480 Briggs St") }] },
  play: async ({ canvas }) => expect(canvas.queryByRole("button")).toBeNull(),
}
