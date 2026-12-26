import { useState } from "react"
import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, userEvent } from "storybook/test"
import { ThreadComposer } from "./ThreadComposer"
import { OPTED_OUT_LINE } from "./conversation-model"

// The reply box: the fixed opening ("Hey, this is Ryan with Trailhead Lawn & Irrigation.", the person typing), the count against 160 and the opt-out line on the first text a number gets (the office's rules, `src/lib/admin/message-compose.ts`). `inline` is the drawer's footer; without it the box is the phone's pinned bar. When nothing can be sent the box is replaced by a sentence (or, for a number no customer has, a button).
function Live(props: Partial<React.ComponentProps<typeof ThreadComposer>>) {
  const [draft, setDraft] = useState("")
  return <ThreadComposer inline first="Nick" firstText={false} onSend={() => undefined} {...props} draft={draft} onDraft={setDraft} />
}
const meta = { title: "Blocks/Thread composer", component: ThreadComposer, render: (args) => <Live {...args} />, args: { first: "Nick", draft: "", onDraft: () => undefined, firstText: false, onSend: () => undefined } } satisfies Meta<typeof ThreadComposer>
export default meta
type Story = StoryObj<typeof meta>

export const Typing: Story = {
  play: async ({ canvas }) => {
    await userEvent.type(canvas.getByRole("textbox", { name: "Text to Nick" }), "On the way.")
    await expect(canvas.getByText("63 of 160, one text")).toBeInTheDocument()
  },
}
export const OptedOut: Story = { args: { blocked: OPTED_OUT_LINE }, play: async ({ canvas }) => expect(canvas.getByText(OPTED_OUT_LINE)).toBeInTheDocument() }
export const NoBox: Story = { args: { replacement: <button type="button">New customer</button> }, play: async ({ canvas }) => expect(canvas.queryByRole("textbox")).toBeNull() }
