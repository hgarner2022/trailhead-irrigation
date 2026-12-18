import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, within } from "storybook/test"
import { AdminShell } from "@/components/blocks/AdminShell"
import { InvoiceScreen } from "./InvoiceScreen"
import { InvoicesScreen } from "./InvoicesScreen"
import { INVOICE_ROWS, INVOICE_TOTALS, NO_TOTALS, fakeActions, invoicePageFixture, type PageFixture } from "./invoices-fixture"

// The live Invoices list and invoice page, each at 1280 (Laptop) and 375 (Phone), on fixtures in the shape the API answers: the list with its four tiles,
// past due first; the empty list; the invoice sent, past due, paid (a check) and canceled. Nothing is sent.

const meta = { title: "Screens/Invoices", parameters: { layout: "fullscreen", docs: { description: { component: "The Invoices list and the invoice page as the live admin draws them, over fixtures in the API's shape." } } } } satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

const laptop = { viewport: { value: "laptop", isRotated: false } }
const phone = { viewport: { value: "phone", isRotated: false } }
const shell = (children: React.ReactNode) => (
  <AdminShell current="invoices" invoices={{ count: 2 }} user={{ initials: "HG", name: "Hannah" }}>
    {children}
  </AdminShell>
)
const list = (rows = INVOICE_ROWS, totals = INVOICE_TOTALS) => shell(<InvoicesScreen rows={rows} totals={totals} monthName="November" actions={fakeActions()} />)
const page = (which: PageFixture, globals: typeof laptop) => ({ globals, render: () => shell(<InvoiceScreen invoice={invoicePageFixture(which)} actions={fakeActions()} />) }) satisfies Story

/** Ryan sees four tiles and every invoice, past due first, with Remind on the rows that are out. */
export const List: Story = { globals: laptop, render: () => list(), play: async ({ canvas }) => expect(await canvas.findByText("INV-2026-0035")).toBeInTheDocument() }
export const ListPhone: Story = { name: "List, phone", globals: phone, render: () => list() }
/** A customer marked Do not service: the red mark beside the name in the Customer cell (`CustomerText`), as the prototype's list has it. */
const marked = INVOICE_ROWS.map((r, i) => (i === 0 ? { ...r, doNotService: true } : r))
export const ListDoNotService: Story = { name: "List, Do not service", globals: laptop, render: () => list(marked), play: async ({ canvas }) => expect((await canvas.findAllByText(", Do not service")).length).toBeGreaterThan(0) }
export const ListDoNotServicePhone: Story = { name: "List, Do not service, phone", globals: phone, render: () => list(marked) }
export const ListEmpty: Story = { name: "List empty", globals: laptop, render: () => list([], NO_TOTALS) }
export const ListEmptyPhone: Story = { name: "List empty, phone", globals: phone, render: () => list([], NO_TOTALS) }

export const Sent: Story = { name: "Invoice sent", ...page("sent", laptop), play: async ({ canvas }) => expect(await canvas.findByRole("button", { name: "Send a payment reminder" })).toBeInTheDocument() }
export const SentPhone: Story = { name: "Invoice sent, phone", ...page("sent", phone) }
export const PastDue: Story = { name: "Invoice past due", ...page("past-due", laptop) }
export const PastDuePhone: Story = { name: "Invoice past due, phone", ...page("past-due", phone) }
export const Paid: Story = { name: "Invoice paid by check", ...page("paid", laptop), play: async ({ canvas }) => expect(await within(canvas.getByRole("main")).findByText("Check #2210")).toBeInTheDocument() }
export const PaidPhone: Story = { name: "Invoice paid by check, phone", ...page("paid", phone) }
export const Canceled: Story = { name: "Invoice canceled", ...page("canceled", laptop) }
export const CanceledPhone: Story = { name: "Invoice canceled, phone", ...page("canceled", phone) }

/** Collect payment on an invoice that is out, for a customer with a card on file: the card is the first way and charges exactly the invoice's total (`invoices.chargeCard`); the invoice is settled. */
const withCard = { ...invoicePageFixture("sent"), card: { brand: "visa", last4: "4242" } }
const collectCard = (globals: typeof laptop): Story => ({ globals, render: () => shell(<InvoiceScreen invoice={withCard} actions={fakeActions({ chargeCard: async () => ({ ok: true, data: undefined }) })} initialDialog="collect" />) })
export const CollectWithCard: Story = { name: "Collect payment, card on file", ...collectCard(laptop), play: async () => expect(await within(document.body).findByRole("button", { name: "Charge $145 to the Visa ending 4242" })).toBeInTheDocument() }
export const CollectWithCardPhone: Story = { name: "Collect payment, card on file, phone", ...collectCard(phone) }
