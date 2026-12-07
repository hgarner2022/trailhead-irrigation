import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fn } from "storybook/test"
import { ThreadComposer } from "./ThreadComposer"

type Send = (text: string) => Promise<{ ok: true } | { ok: false; message: string }>
const NOTE = "Goes by text to (720) 555-0141, with the opt-out line added. Replies of STOP are honored."

const meta = {
  title: "Blocks/ThreadComposer",
  component: ThreadComposer,
  parameters: { layout: "padded" },
  args: { note: NOTE, sendLabel: "Send text", canSend: true, onSend: fn<Send>(async () => ({ ok: true })) },
  render: (args) => (
    <div className="max-w-md">
      <ThreadComposer {...args} />
    </div>
  ),
} satisfies Meta<typeof ThreadComposer>
export default meta
type Story = StoryObj<typeof meta>

/** The same box the Send a text dialog has: 320 characters, the consent line over it, Send text off until there are words; sending clears it. */
export const Default: Story = {
  globals: { viewport: { value: "laptop", isRotated: false } },
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByRole("button", { name: "Send text" })).toBeDisabled()
    await userEvent.type(canvas.getByRole("textbox", { name: "Text to send" }), "On my way.")
    await expect(canvas.getByText("10/320")).toBeInTheDocument()
    await userEvent.click(canvas.getByRole("button", { name: "Send text" }))
    await expect(args.onSend).toHaveBeenCalledWith("On my way.")
    await expect(canvas.getByRole("textbox", { name: "Text to send" })).toHaveValue("")
  },
}
export const Phone: Story = { globals: { viewport: { value: "phone", isRotated: false } } }

/** Texts are paused: the words go by email, and the button says so. */
export const Paused: Story = { args: { note: "Texts are paused. This goes by email to andrea@example.com.", sendLabel: "Send email" }, globals: { viewport: { value: "laptop", isRotated: false } } }

/** Twilio is refusing the number: the notice comes first, the send is still allowed. */
export const NumberBlocked: Story = { args: { notice: "Texts are not being delivered right now (the number is not registered yet)." }, globals: { viewport: { value: "laptop", isRotated: false } } }

/** The customer replied STOP: the box is replaced by the API's own sentence. */
export const Stop: Story = { args: { replacedBy: "This customer replied STOP, so no texts can go until they reply START." }, globals: { viewport: { value: "laptop", isRotated: false } } }

/** The API refused: its words show under the box and the text stays. */
export const Refused: Story = {
  args: { onSend: fn<Send>(async () => ({ ok: false, message: "This customer has no mobile number to text." })) },
  globals: { viewport: { value: "laptop", isRotated: false } },
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(canvas.getByRole("textbox", { name: "Text to send" }), "Hello")
    await userEvent.click(canvas.getByRole("button", { name: "Send text" }))
    await expect(await canvas.findByRole("alert")).toHaveTextContent("This customer has no mobile number to text.")
    await expect(canvas.getByRole("textbox", { name: "Text to send" })).toHaveValue("Hello")
  },
}
