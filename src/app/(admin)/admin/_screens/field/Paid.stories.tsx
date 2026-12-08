import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fn, userEvent } from "storybook/test"
import { byId } from "./field-fixture"
import { PaidScreen } from "./PaidScreen"

// "How is this paid?" (Storybook only): the office's own `CollectPayment` at the phone's size, from the same plan (`collectPlan`) and in the same words. The amount
// comes from the lines (typed when nothing has priced the visit; a check, Venmo or cash may be less than what is unpaid), the card on file is first and chosen, and one pinned button says exactly what it does.
// Tap to Pay is left out on purpose (later, with the native app). Once paid, the next visit stays one press away and never opens by itself.

const done = (id: string) => ({ ...byId(id), done: true })

const meta = {
  title: "Admin/Tech view/Paid",
  component: PaidScreen,
  args: { stop: done("f2"), next: byId("f3"), onPay: fn(async () => ({ ok: true as const })), onLater: fn(), onNext: fn(), onClose: fn() },
} satisfies Meta<typeof PaidScreen>
export default meta
type Story = StoryObj<typeof meta>

const phone = { globals: { viewport: { value: "phone", isRotated: false } } } as const

/** A Season Pass with a Visa on file: "Charge the card as agreed" is chosen; the cash ways are behind Paid another way. */
export const CardOnFile: Story = {
  ...phone,
  play: async ({ canvas }) => {
    await expect(canvas.getByText("$115")).toBeInTheDocument()
    await expect(canvas.getByRole("radio", { name: "Charge the card as agreed" })).toBeChecked()
    await expect(await canvas.findByRole("button", { name: "Charge $115" })).toBeInTheDocument()
  },
}

/** A repair for a customer with no card: Check, Venmo and Cash, Send an invoice and Pay later. */
export const NoCard: Story = {
  ...phone,
  args: { stop: done("f3"), next: byId("f4") },
  play: async ({ canvas }) => {
    for (const name of ["Check", "Venmo", "Cash", "Send an invoice", "Pay later"]) await expect(canvas.getByRole("radio", { name })).toBeInTheDocument()
  },
}

/** Check chosen: the check number is optional, the amount received is the whole unpaid amount unless it is less, and the button reads Record $145 paid. */
export const CheckChosen: Story = {
  ...phone,
  args: { stop: done("f3"), next: byId("f4") },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("radio", { name: "Check" }))
    await expect(canvas.getByLabelText("Check number")).toBeInTheDocument()
    await expect(await canvas.findByRole("button", { name: "Record $145 paid" })).toBeInTheDocument()
  },
}

/** A partial payment: $100 of $145 in cash is recorded as $100 and the rest stays unpaid. */
export const PartialPayment: Story = {
  ...phone,
  tags: ["!dev", "!autodocs"],
  args: { stop: done("f3"), next: byId("f4") },
  play: async ({ canvas, args }) => {
    await userEvent.click(canvas.getByRole("radio", { name: "Cash" }))
    await userEvent.type(canvas.getByLabelText("Amount received"), "100")
    await userEvent.click(await canvas.findByRole("button", { name: "Record $145 paid" }))
    await expect(args.onPay).toHaveBeenCalledWith("cash", undefined, { amount: 100 })
  },
}

/** A visit with no price yet (a repair by the hour): the office asks "Amount received" before it records a check, Venmo or cash. */
export const NoPriceYet: Story = {
  ...phone,
  args: { stop: { ...done("f3"), price: 0 }, next: byId("f4") },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("radio", { name: "Check" }))
    await expect(canvas.getByLabelText("Amount received")).toBeInTheDocument()
    await expect(await canvas.findByRole("button", { name: "Record the check" })).toBeDisabled()
  },
}

/** The card did not go through: it says so in the panel's words, the card is not offered again and Check is chosen. */
export const CardFailed: Story = {
  ...phone,
  args: { declined: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("alert")).toHaveTextContent("The card didn't go through. Pick another way.")
    await expect(canvas.queryByRole("radio", { name: /Charge/ })).toBeNull()
  },
}

/** Paid: "Paid, card" and who got the receipt, then the next visit one press away. */
export const Paid: Story = {
  ...phone,
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Charge $115" }))
    await expect(await canvas.findByText("$115 paid")).toBeInTheDocument()
    await expect(canvas.getByText("Card. Receipt texted to Christopher.")).toBeInTheDocument()
    await expect(canvas.getByRole("region", { name: "Next visit" })).toBeInTheDocument()
    await expect(canvas.getByRole("button", { name: /^Next visit: / })).toBeInTheDocument()
  },
}

/** Paid by Venmo on the last visit of the day: Close goes back to Today. */
export const PaidLastVisit: Story = {
  ...phone,
  args: { stop: done("f5"), next: undefined },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("radio", { name: "Venmo" }))
    await userEvent.click(await canvas.findByRole("button", { name: "Record $95 paid" }))
    await expect(await canvas.findByText("$95 paid")).toBeInTheDocument()
  },
}

/** No signal: the banner says so and the card's Charge button is off up front ("Needs signal." under the choices); a check, Venmo or cash can still be recorded. Pay later is offered only with no card, last in the list (the office's rule). */
export const Offline: Story = {
  ...phone,
  args: { offline: { waiting: 0 } },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("button", { name: "Charge $115" })).toBeDisabled()
    await expect(canvas.getByRole("alert")).toHaveTextContent("Needs signal.")
    await expect(canvas.queryByRole("button", { name: "Pay later" })).toBeNull()
    await userEvent.click(canvas.getByRole("radio", { name: "Check" }))
    await expect(await canvas.findByRole("button", { name: "Record $115 paid" })).toBeEnabled()
  },
}
