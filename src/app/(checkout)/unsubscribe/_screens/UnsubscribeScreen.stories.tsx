import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect } from "storybook/test"
import { UnsubscribeScreen } from "./UnsubscribeScreen"
import { UnsubscribeNotFound } from "./UnsubscribeNotFound"

// The page behind the Unsubscribe link of a marketing email: one button, then the done state. Opening it changes nothing; only the button records. Nothing is sent: the action is a stub.
const meta = {
  title: "Screens/Unsubscribe",
  component: UnsubscribeScreen,
  parameters: { layout: "fullscreen" },
  args: { onUnsubscribe: async () => ({ ok: true as const }) },
} satisfies Meta<typeof UnsubscribeScreen>
export default meta
type Story = StoryObj<typeof meta>

const phone = { globals: { viewport: { value: "phone", isRotated: false } } } as const
const laptop = { globals: { viewport: { value: "laptop", isRotated: false } } } as const

export const Phone: Story = phone as Story
export const Laptop: Story = laptop as Story
export const Done: Story = {
  ...(phone as Story),
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Unsubscribe" }))
    await expect(await canvas.findByText("You are unsubscribed.")).toBeInTheDocument()
  },
}
export const DoneOnALaptop: Story = { ...Done, ...(laptop as Story) }
export const CouldNotSave: Story = {
  ...(phone as Story),
  render: () => <UnsubscribeScreen onUnsubscribe={async () => ({ ok: false as const, message: "We couldn't save that. Try again. Text or call Ryan at (970) 692-7270." })} />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Unsubscribe" }))
    await expect(await canvas.findByRole("alert")).toBeInTheDocument()
  },
}
export const LinkOldOrWrong: Story = { ...(phone as Story), render: () => <UnsubscribeNotFound /> }
export const LinkOldOrWrongOnALaptop: Story = { ...(laptop as Story), render: () => <UnsubscribeNotFound /> }
