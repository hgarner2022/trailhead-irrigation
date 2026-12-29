import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { ReceiptScreen } from "@/app/(account)/account/_screens/ReceiptScreen"
import { AccountLoading } from "@/components/blocks/CustomerLoading"
import type { ReceiptOutType } from "@/api/v1/portal/schemas"

// Two layout changes waiting on the owner (Dec 29 2026). Each is Now beside Proposed; the screens themselves are unchanged. The proposal is drawn with a style
// rule here, so a yes is a one-word change on the screen (the receipt's `columns`, the loading page's Grid) and a no is deleting this file.

const meta = { title: "Review/Layout proposals", parameters: { layout: "fullscreen" } } satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

const receipt: ReceiptOutType = {
  id: "pay_2f9c41ab",
  business: { name: "Trailhead Lawn & Irrigation", phone: "(970) 692-7270" },
  customerName: "Andrea Dalton",
  address: "480 Briggs St, Erie",
  jobName: "Sprinkler repair",
  lines: [{ name: "Repair", quantity: 1, unitPrice: 145 }],
  amount: 145,
  method: "check",
  reference: "1042",
  paidOn: "2027-04-14",
  receiptUrl: null,
}

// Proposed 1: the receipt's labels take the one label column the office's records use (112px) in place of 128px.
const ONE_LABEL_COLUMN = "@media (min-width: 40rem) { [data-slot=account-receipt] dl[data-slot=grid] { grid-template-columns: var(--label-col) 1fr } }"
// Proposed 2: the grey shapes take the real Home page's columns (7 and 5 of 12) in place of 3 to 2.
const LIKE_THE_PAGE =
  "@media (min-width: 64rem) { [data-page=home] > [data-slot=grid] { grid-template-columns: repeat(12, minmax(0, 1fr)) } [data-page=home] > [data-slot=grid] > :first-child { grid-column: span 7 } [data-page=home] > [data-slot=grid] > :last-child { grid-column: span 5 } }"

export const ReceiptNow: Story = { render: () => <ReceiptScreen receipt={receipt} /> }
export const ReceiptProposed: Story = {
  render: () => (
    <>
      <style>{ONE_LABEL_COLUMN}</style>
      <ReceiptScreen receipt={receipt} />
    </>
  ),
}
export const LoadingNow: Story = { render: () => <AccountLoading page="home" /> }
export const LoadingProposed: Story = {
  render: () => (
    <>
      <style>{LIKE_THE_PAGE}</style>
      <AccountLoading page="home" />
    </>
  ),
}
