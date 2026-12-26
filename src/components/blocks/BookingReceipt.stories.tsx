import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect } from "storybook/test"
import { BookingReceipt } from "./BookingReceipt"

// The review step as a receipt: what is booked and when, what the customer gave, the money, what is due today and when the card is charged. Nothing in it is a link.
const contact = { label: "Contact", value: ["Andrea Dalton", "(970) 555-0123", "andrea.dalton@example.com", "By text and email"] }
const address = { label: "Address", value: ["480 Briggs St", "Erie, CO 80516", "New"] }
const access = { label: "Access", value: ["You don't need to be there."] }

const meta = {
  title: "Blocks/BookingReceipt",
  component: BookingReceipt,
  parameters: { layout: "padded" },
  args: {
    title: "Spring turn-on",
    detail: "8 zones",
    when: "Wednesday, April 28 at 10:30 am",
    facts: [address, access, contact],
    lines: [{ name: "Price", value: "$145" }],
    due: { label: "Due today", value: "$0", note: ["Visa ending 4242", "Charged after the visit."] },
    happens: "We'll text and email a confirmation.",
  },
} satisfies Meta<typeof BookingReceipt>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { level: 2, name: "Spring turn-on" })).toBeInTheDocument()
    await expect(canvas.getByText("Due today")).toBeInTheDocument()
    await expect(canvas.getByText("Charged after the visit.")).toBeInTheDocument()
    await expect(canvas.queryByRole("button")).toBeNull()
    await expect(canvas.queryByRole("link")).toBeNull()
  },
}

/** No card kept ("Not now"): nothing is due today and the visit is paid as the customer likes. */
export const NoCard: Story = { args: { title: "Sprinkler repair", detail: undefined, lines: [{ name: "Price", value: "$145 an hour" }], due: { label: "Due today", value: "$0", note: ["You pay by card, check, Venmo or cash."] } } }

/** A Season Pass: each visit is a line with its day and time or its preference under its name, then the season total; the card is charged after each visit. */
export const SeasonPass: Story = {
  args: {
    title: "Season Pass",
    when: undefined,
    lines: [
      { name: "Spring turn-on", value: "$145", notes: ["Wednesday, April 28 at 10:30 am"] },
      { name: "Fall blowout", value: "$115", notes: ["Preference: Our recommended, mid October"] },
      { name: "Season total", value: "$260" },
    ],
    due: { label: "Due today", value: "$0", note: ["Visa ending 4242", "Charged after each visit."] },
    happens: "We schedule your visits every season, so you never have to remember. We'll text and email a confirmation.",
  },
}

export const Phone: Story = { globals: { viewport: { value: "phone", isRotated: false } } }
export const SeasonPassPhone: Story = { ...SeasonPass, globals: { viewport: { value: "phone", isRotated: false } } }
