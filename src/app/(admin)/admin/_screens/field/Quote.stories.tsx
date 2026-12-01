import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, userEvent, within } from "storybook/test"
import { minutesAt } from "./field-model"
import { NOW, STOPS, TODAY, addPhoto } from "./field-fixture"
import { FieldApp } from "./FieldApp"
import { createQuoteStore, type QuoteStore } from "../design/quotes/quote-store"
import { QUOTES_NOW } from "../design/quotes/quote-model"

// A quote in the field is the office's quote (Hannah, Dec 1 2026: one app): "+" > Send a quote opens the office's New quote sheet, then the office's Quote page with its line editor, the Send a quote dialog (the customer's words
// as the customer reads them, a deposit in dollars or percent, text, email or both), and after the send the states and actions the office has: Sent, Mark approved (the by-hand yes at the door; the customer may also open the
// link on their own phone), Revise, Remind, Archive, Approved with its job, Declined, Archived. Each story is a phone-size screen inside the field's one shell; nothing is sent.

const meta = { title: "Admin/Tech view/Quote in the field", component: FieldApp, args: { stops: STOPS, day: TODAY, now: minutesAt(NOW), addPhoto } } satisfies Meta<typeof FieldApp>
export default meta
type Story = StoryObj<typeof meta>
const phone = { globals: { viewport: { value: "phone", isRotated: false } } } as const
const body = (el: HTMLElement) => within(el.ownerDocument.body)

const ANDREA = { customerId: "andrea", customer: "Andrea Dalton", first: "Andrea", phone: "(970) 555-0123", email: "andrea.dalton@example.com", contact: "text" as const, street: "480 Briggs St", town: "Erie" }
/** a store with one by-hand Draft, made by the tech, and the state the story needs */
function stage(make: (s: QuoteStore, id: string) => void = () => undefined, price = 145): { store: QuoteStore; id: string } {
  const store = createQuoteStore([])
  const id = store.createByHand({ ...ANDREA, service: "Sprinkler repair", at: QUOTES_NOW, price, by: "me" })
  make(store, id)
  return { store, id }
}
const send = (s: QuoteStore, id: string) => s.send(id, { via: "text", deposit: null, at: QUOTES_NOW })
const at = (s: { store: QuoteStore; id: string }) => ({ quoteStore: s.store, start: { at: "quote" as const, id: s.id } })

/** "+" > Send a quote: the office's New quote sheet, a customer (search or new) and "What is this for?". Choosing both makes a Draft whose one line is the service at its catalogue price. */
export const NewQuote: Story = {
  ...phone,
  args: { startSheet: "quote" },
  play: async ({ canvasElement }) => {
    const b = body(canvasElement)
    const sheet = within(await b.findByRole("dialog"))
    await expect(sheet.getByRole("button", { name: "New quote" })).toBeDisabled()
    await userEvent.type(sheet.getByRole("textbox", { name: "Find a customer" }), "Andrea")
    await userEvent.click(await sheet.findByRole("button", { name: /Andrea Dalton/ }))
    await userEvent.selectOptions(sheet.getByRole("combobox", { name: "What is this for?" }), "repair")
    await userEvent.click(sheet.getByRole("button", { name: "New quote" }))
    await expect(await within(canvasElement).findByRole("textbox", { name: "Price for Sprinkler repair" })).toHaveValue("145")
  },
}

const draft = stage((s, id) => s.updateLine(id, "l1", { amount: 0 }), 0)
/** A started quote is a Draft record: nothing priced yet, Send a quote is off and says why. */
export const DraftNothingPriced: Story = { ...phone, args: at(draft) }

const priced = stage()
/** One price in, Send a quote is on. Lines have name, description and quantity; Add a line, Edit and Cancel are on the page. */
export const DraftReady: Story = {
  ...phone,
  args: at(priced),
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("textbox", { name: "Price for Sprinkler repair" })).toHaveValue("145")
    await expect(canvas.getAllByRole("button", { name: "Send a quote" })[0]).toBeEnabled()
  },
}

/** Send a quote: a preview of the words the customer reads, text, email or both, and a deposit in dollars or a percent set in the quote's card. */
export const SendDialog: Story = {
  ...phone,
  args: at(stage()),
  play: async ({ canvas, canvasElement }) => {
    await userEvent.click((await canvas.findAllByRole("button", { name: "Send a quote" }))[0]!)
    const dialog = within(await body(canvasElement).findByRole("dialog"))
    await expect(await dialog.findByRole("radio", { name: "Both" })).toBeInTheDocument()
  },
}

const sent = stage(send)
/** After the send: Sent, the lines locked, the number shown, and Remind, Mark approved and Revise in the footer. */
export const Sent: Story = { ...phone, args: at(sent) }

/** Mark approved by hand: the yes at the door. It makes the job the same as the customer's own approval. */
export const ApproveByHand: Story = {
  ...phone,
  args: at(stage(send)),
  play: async ({ canvas, canvasElement }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Mark approved" }))
    await expect(await body(canvasElement).findByRole("dialog")).toBeInTheDocument()
  },
}

/** The customer opens the quote link on their own phone and approves: the quote is Approved and the job exists. */
export const Approved: Story = { ...phone, args: at(stage((s, id) => (send(s, id), s.approve(id, { by: "customer", at: QUOTES_NOW })))) }
export const Declined: Story = { ...phone, args: at(stage((s, id) => (send(s, id), s.decline(id, QUOTES_NOW)))) }
export const Archived: Story = { ...phone, args: at(stage((s, id) => s.archive(id, "No answer", QUOTES_NOW))) }
/** Revise: the sent quote is Replaced and a new Draft carries its lines. */
export const Revised: Story = { ...phone, args: at(stage((s, id) => (send(s, id), s.revise(id, QUOTES_NOW)))) }

/** More > Quotes: the office's list, with its tabs and New quote. A quote the tech made is in it. */
export const QuotesList: Story = {
  ...phone,
  args: { quoteStore: sent.store, start: { at: "office", section: "quotes" } },
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("Q-2026-0009")).toBeInTheDocument()
  },
}

/** A tech sees the quotes of their own customers and the ones they made; Ryan sees every quote. */
export const TechSeesOwn: Story = {
  ...phone,
  args: { quoteStore: createQuoteStore(), quoteCustomerIds: [], start: { at: "office", section: "quotes" } },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("heading", { level: 1, name: "Quotes" })).toBeInTheDocument()
    await expect(canvas.queryByText("Q-2026-0007")).toBeNull()
  },
}
export const AdminSeesAll: Story = {
  ...phone,
  args: { role: "admin", quoteStore: createQuoteStore(), start: { at: "office", section: "quotes" } },
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("Q-2026-0007")).toBeInTheDocument()
  },
}

/** A row of the list opens the quote's page (it was inert). */
export const OpenFromList: Story = {
  ...phone,
  args: { quoteStore: sent.store, start: { at: "office", section: "quotes" } },
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole("link", { name: /Q-2026-0009/ }))
    await expect(await canvas.findByRole("button", { name: "Send a quote reminder" })).toBeInTheDocument()
  },
}
