import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, userEvent, within } from "storybook/test"
import type { QuoteViewOutType } from "@/api/v1/quotes/schemas"
import { QuoteLive } from "./QuoteLive"

// The live quote page (the route /quote/<number>?token=) over the API's customer view, at a phone (375) and a laptop (1280), in every state the link can show: Sent (with and without tax),
// Approved, Declined, Replaced and Archived, and a quote with a deposit ("Approve and pay $300", then Approved with the receipt line). It is the prototype's own `QuoteScreen`; the saved-card
// page is not built, so no "Add your card" is drawn. The actions here answer as the server does (the real "Approve and pay" leaves for Stripe's card page; here it answers the quote approved).

const base: QuoteViewOutType = {
  id: "q1", number: "Q-2027-0007", firstName: "Beth", serviceName: "Christmas lights", address: "33 Aspen Ct",
  lines: [{ name: "Roofline lights", description: "Front of the house.", quantity: 1, unitPrice: 900 }, { name: "Porch columns", description: "Both columns, wrapped.", quantity: 1, unitPrice: 300 }],
  amount: 1200, tax: 0, total: 1200, deposit: null, depositPaid: false, depositPaymentId: null, receiptEmail: null, status: "open", decidedOn: null,
}
const answer = (status: QuoteViewOutType["status"]) => async () => ({ ok: true as const, view: { ...base, status } })

const meta = {
  title: "Customer/Quote (live page)",
  component: QuoteLive,
  parameters: { layout: "fullscreen" },
  args: { view: base, approve: answer("approved"), decline: answer("declined") },
} satisfies Meta<typeof QuoteLive>
export default meta
type Story = StoryObj<typeof meta>

const laptop = { viewport: { value: "laptop", isRotated: false } }
const phone = { viewport: { value: "phone", isRotated: false } }

export const Sent: Story = { name: "Sent", globals: laptop }
export const SentPhone: Story = { name: "Sent, phone", globals: phone }
export const SentTax: Story = { name: "Sent, with tax", args: { view: { ...base, tax: 96, total: 1296 } }, globals: laptop }
export const SentTaxPhone: Story = { name: "Sent, with tax, phone", args: { view: { ...base, tax: 96, total: 1296 } }, globals: phone }
export const Approved: Story = { name: "Approved", args: { view: { ...base, status: "approved", decidedOn: "2027-05-07" } }, globals: laptop }
export const ApprovedPhone: Story = { name: "Approved, phone", args: { view: { ...base, status: "approved", decidedOn: "2027-05-07" } }, globals: phone }
export const Declined: Story = { name: "Declined", args: { view: { ...base, status: "declined" } }, globals: laptop }
export const DeclinedPhone: Story = { name: "Declined, phone", args: { view: { ...base, status: "declined" } }, globals: phone }
export const Replaced: Story = { name: "Replaced", args: { view: { ...base, status: "replaced" } }, globals: laptop }
export const ReplacedPhone: Story = { name: "Replaced, phone", args: { view: { ...base, status: "replaced" } }, globals: phone }
export const Archived: Story = { name: "Archived", args: { view: { ...base, status: "archived" } }, globals: laptop }
export const ArchivedPhone: Story = { name: "Archived, phone", args: { view: { ...base, status: "archived" } }, globals: phone }

const withDeposit: QuoteViewOutType = { ...base, deposit: 300 }
const depositPaid: QuoteViewOutType = { ...withDeposit, status: "approved", decidedOn: "2027-05-07", depositPaid: true, depositPaymentId: "pay_q7_deposit", receiptEmail: "b***@example.com" }
const paid = async () => ({ ok: true as const, view: depositPaid })
export const SentDeposit: Story = { name: "Sent, with a deposit", args: { view: withDeposit, pay: paid }, globals: laptop }
export const SentDepositPhone: Story = { name: "Sent, with a deposit, phone", args: { view: withDeposit, pay: paid }, globals: phone }
export const ApprovedDeposit: Story = { name: "Approved, deposit paid", args: { view: depositPaid }, globals: laptop }
export const ApprovedDepositPhone: Story = { name: "Approved, deposit paid, phone", args: { view: depositPaid }, globals: phone }

/** With a deposit the one button is "Approve and pay $300" and it is the pay action, never a plain approval; back from the card page the quote reads Approved with the receipt line. */
export const ApproveAndPayTest: Story = {
  name: "Approve and pay (test)",
  tags: ["!dev", "!autodocs"],
  args: { view: withDeposit, pay: paid, approve: answer("declined") },
  globals: phone,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement)
    await expect(await c.findByText("Deposit due when you approve")).toBeInTheDocument()
    await expect(c.queryByRole("button", { name: "Approve" })).toBeNull()
    await userEvent.click(await c.findByRole("button", { name: "Approve and pay $300" }))
    await expect(await c.findByText("Approved")).toBeInTheDocument()
    await expect(c.getByText("We sent a receipt for your $300 deposit to b***@example.com.")).toBeInTheDocument()
    await expect(c.getByRole("link", { name: "View the receipt" })).toHaveAttribute("href", "/account/receipts/pay_q7_deposit")
  },
}

/** Approve is one tap; the page then reads Approved with no card step. */
export const ApproveTest: Story = {
  name: "Approve (test)",
  tags: ["!dev", "!autodocs"],
  globals: phone,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement)
    await userEvent.click(await c.findByRole("button", { name: "Approve" }))
    await expect(await c.findByText("Approved")).toBeInTheDocument()
    await expect(c.queryByRole("button", { name: "Add your card" })).toBeNull()
  },
}
