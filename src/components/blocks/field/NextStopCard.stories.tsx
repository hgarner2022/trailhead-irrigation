import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fn, userEvent, within } from "storybook/test"
import { NextStopCard } from "./NextStopCard"

// NextStopCard: pure props, every state and one interaction each (docs/DESIGN.md, "Field app"; the Design system's Field app page shows it beside the others).
const meta = { title: "Admin/Tech view/Blocks/NextStopCard", component: NextStopCard, parameters: { layout: "padded" }, args: { stop: { id: "s", street: "s", town: "t", customer: "c", firstName: "c", service: "s", window: "Any time", directionsHref: "x" } } } satisfies Meta<typeof NextStopCard>
export default meta
type Story = StoryObj<typeof meta>

const stop = { id: "s", street: "206 Coal Creek Dr", town: "Erie", customer: "Christopher Bishop", firstName: "Christopher", service: "Fall blowout", window: "10 am to 12 pm", gateCode: "4512", accessNote: "Side gate sticks.", directionsHref: "https://maps.example/x", callHref: "tel:+13035550103", textHref: "sms:+13035550103" }
export const Next: Story = { args: { stop, onOpen: fn() }, play: async ({ canvas, args }) => { await userEvent.click(canvas.getByRole("button", { name: /206 Coal Creek Dr/ })); await expect(args.onOpen).toHaveBeenCalled() } }
export const OnMyWaySent: Story = { args: { stop, state: "sent" } }
export const PastWindow: Story = { args: { stop, pastWindow: true }, play: async ({ canvas }) => { await expect(canvas.getByText("Past its window")).toBeInTheDocument() } }
export const NoWayIn: Story = { args: { stop: { ...stop, gateCode: undefined, accessNote: undefined, callHref: undefined, textHref: undefined } } }
