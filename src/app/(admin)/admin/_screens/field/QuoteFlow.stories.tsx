import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fn, userEvent, within } from "storybook/test"
import { QUOTE_CUSTOMERS } from "./field-app-fixture"
import { QuoteFlowScreen } from "./QuoteFlowScreen"
import { EMPTY_QUOTE, customLine, type QuoteDraft } from "./quote-flow-model"

// Send a quote in the field (Hannah, Dec 1 2026: the SAME quote the office makes). Four steps, one screen each, the pinned bar carrying Continue and "Send the quote", "Save" keeping a Draft. Every office field the quote has is
// here (customer and property, lines with name, description, quantity and price of one, the zone-priced price book, a deposit as none, dollars or a percent, "A line after the words", send by text, email or both, Draft then Sent);
// what the office does not have yet (a discount, optional lines, a valid-until day, photos) is not drawn. Words are the office's.
const meta = { title: "Admin/Tech view/Quote flow", component: QuoteFlowScreen, parameters: { layout: "fullscreen" }, args: { customers: QUOTE_CUSTOMERS, onSend: fn(async () => ({ ok: true as const })), onSave: fn(async () => ({ ok: true as const })), onClose: fn() } } satisfies Meta<typeof QuoteFlowScreen>
export default meta
type Story = StoryObj<typeof meta>
const phone = { globals: { viewport: { value: "phone", isRotated: false } } } as const

const amy = QUOTE_CUSTOMERS[0]!
const withLines: QuoteDraft = { ...EMPTY_QUOTE, customer: amy, lines: [customLine("l1", "Spring turn-on", 145), { ...customLine("l2", "Valve", 35, 2, "MP rotator"), taxable: true }] }

/** Step 1: search an existing customer (the property on file shows an "On file" mark) or add a new one. Continue is off until one is chosen. */
export const Customer: Story = {
  ...phone,
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Continue" })).toBeDisabled()
    await userEvent.type(canvas.getByLabelText("Find a customer"), "nick")
    await expect(canvas.queryByText("Amy Reyes")).toBeNull()
    await userEvent.click(canvas.getByText("Nick Larson"))
    await expect(canvas.getByText("On file")).toBeInTheDocument()
    await expect(canvas.getByRole("button", { name: "Continue" })).toBeEnabled()
  },
}

/** A new customer: the office's own fields (name, mobile, street, town, email). */
export const NewCustomer: Story = {
  ...phone,
  play: async ({ canvas, canvasElement }) => {
    await userEvent.click(canvas.getByRole("button", { name: "New customer" }))
    const b = within(canvasElement.ownerDocument.body)
    await userEvent.type(await b.findByLabelText("Name"), "Dana Reed")
    await userEvent.type(b.getByLabelText("Street"), "9 Elm St")
    await userEvent.click(b.getByRole("button", { name: "Add customer" }))
    await expect(await canvas.findByText("Dana Reed")).toBeInTheDocument()
  },
}

/** Step 2: the price book by zone, a custom line, edit and remove, the running total. */
export const Lines: Story = {
  ...phone,
  args: { initial: { step: "lines", draft: { ...EMPTY_QUOTE, customer: amy } } },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole("button", { name: "Continue" })).toBeDisabled()
    await userEvent.click(canvas.getAllByRole("radio")[0]!)
    await expect(canvas.getByRole("button", { name: "Continue" })).toBeEnabled()
    await userEvent.click(canvas.getByRole("button", { name: "Add a line" }))
    const b = within(canvasElement.ownerDocument.body)
    await userEvent.type(await b.findByLabelText("Name"), "Valve")
    await userEvent.type(b.getByLabelText("Price of one, in dollars"), "35")
    await userEvent.click(b.getByRole("button", { name: "Save" }))
    await expect(await canvas.findByText("Valve")).toBeInTheDocument()
    await userEvent.click(canvas.getByRole("button", { name: "Remove this line Valve" }))
    await expect(canvas.queryByText("Valve")).toBeNull()
  },
}

export const LinesWithTax: Story = { ...phone, args: { tax: { collectsSalesTax: true, salesTaxPercent: 8 }, initial: { step: "lines", draft: withLines } } }

/** Step 3: a deposit (none, dollars, percent) the office way, with its problem in words, and "A line after the words". */
export const Deposit: Story = {
  ...phone,
  args: { initial: { step: "details", draft: withLines } },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("radio", { name: "Percent" }))
    await userEvent.type(canvas.getByLabelText("Deposit as a percent of the total"), "50")
    await expect(canvas.getByText(/Deposit due when they approve: \$108/)).toBeInTheDocument()
    await userEvent.clear(canvas.getByLabelText("Deposit as a percent of the total"))
    await userEvent.type(canvas.getByLabelText("Deposit as a percent of the total"), "500")
    await expect(canvas.getByRole("button", { name: "Continue" })).toBeDisabled()
  },
}

/** Step 4: the customer's own quote page (the same lines and words), Send by Text, Email or Both, and Send the quote. */
export const Review: Story = {
  ...phone,
  args: { initial: { step: "review", draft: { ...withLines, deposit: { mode: "dollars", value: "100" }, note: "Thanks for having us out." } } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { name: "Your quote" })).toBeInTheDocument()
    await expect(canvas.getByText("Deposit due when you approve")).toBeInTheDocument()
    await expect(canvas.getByRole("button", { name: "Send the quote" })).toBeEnabled()
  },
}

/** A customer with no email: Email and Both are greyed with the office's reason, and Send waits for a channel they have. */
export const NoEmail: Story = {
  ...phone,
  args: { initial: { step: "review", draft: { ...withLines, customer: QUOTE_CUSTOMERS[1]!, channel: "email" } } },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("No email on file")).toBeInTheDocument()
    await expect(canvas.getByRole("button", { name: "Send the quote" })).toBeDisabled()
  },
}

/** Send: the state the office shows, Sent, and where it went. Save keeps a Draft from any step. */
export const SentTest: Story = {
  ...phone,
  tags: ["!dev", "!autodocs"],
  args: { initial: { step: "review", draft: withLines } },
  play: async ({ canvas, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Save" }))
    await expect(await canvas.findByText("Saved as a draft.")).toBeInTheDocument()
    await userEvent.click(canvas.getByRole("button", { name: "Send the quote" }))
    await expect(args.onSend).toHaveBeenCalled()
    await expect(await canvas.findByText("Sent")).toBeInTheDocument()
  },
}
