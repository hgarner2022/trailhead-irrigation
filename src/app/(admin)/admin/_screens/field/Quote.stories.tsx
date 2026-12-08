import { useState } from "react"
import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, userEvent, within } from "storybook/test"
import { minutesAt } from "./field-model"
import { NOW, STOPS, TODAY, addPhoto } from "./field-fixture"
import { FieldApp } from "./FieldApp"
import { walkQuotes, type QuoteStore } from "../design/quotes/quote-store"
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
type Make = (s: QuoteStore, id: string) => void
/** the walk's one quote store, reset, with a by-hand Draft the tech made and the state the story needs; the app opens on its page (or the list) */
function Seeded({ make, price = 145, list, ...rest }: { make?: Make; price?: number; list?: boolean } & React.ComponentProps<typeof FieldApp>) {
  const [id] = useState(() => {
    walkQuotes.reset()
    const q = walkQuotes.createByHand({ ...ANDREA, service: "Sprinkler repair", at: QUOTES_NOW, price, by: "me" })
    make?.(walkQuotes, q)
    return q
  })
  return <FieldApp {...rest} start={list ? { at: "office", route: { screen: "quotes" } } : { at: "office", route: { screen: "quote", id } }} />
}
const seeded = (make?: Make, extra: { price?: number; list?: boolean } = {}): Pick<Story, "render"> => ({ render: (args) => <Seeded {...args} make={make} {...extra} /> })
const send: Make = (s, id) => s.send(id, { via: "text", deposit: null, at: QUOTES_NOW })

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
    // a phone reads the price as text; the office editor opens on tap (no input box on the phone)
    await expect(await within(canvasElement).findByRole("button", { name: "Edit price for Sprinkler repair" })).toHaveTextContent("$145")
  },
}

/** A started quote is a Draft record: nothing priced yet, Send a quote is off and says why. */
export const DraftNothingPriced: Story = { ...phone, ...seeded((s, id) => s.updateLine(id, "l1", { amount: 0 }), { price: 0 }) }

/** One price in, Send a quote is on. Lines have name, description and quantity; Add a line, Edit and Cancel are on the page. */
export const DraftReady: Story = {
  ...phone,
  ...seeded(),
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("button", { name: "Edit price for Sprinkler repair" })).toHaveTextContent("$145")
    await expect(canvas.getAllByRole("button", { name: "Send a quote" })[0]).toBeEnabled()
  },
}

/** Send a quote: a preview of the words the customer reads, text, email or both, and a deposit in dollars or a percent set in the quote's card. */
export const SendDialog: Story = {
  ...phone,
  ...seeded(),
  play: async ({ canvas, canvasElement }) => {
    await userEvent.click((await canvas.findAllByRole("button", { name: "Send a quote" }))[0]!)
    const dialog = within(await body(canvasElement).findByRole("dialog"))
    await expect(await dialog.findByRole("radio", { name: "Both" })).toBeInTheDocument()
  },
}

/** After the send: Sent, the lines locked, the number shown, and Remind, Mark approved and Revise in the footer. */
export const Sent: Story = { ...phone, ...seeded(send) }

/** Mark approved by hand: the yes at the door. It makes the job the same as the customer's own approval. */
export const ApproveByHand: Story = {
  ...phone,
  ...seeded(send),
  play: async ({ canvas, canvasElement }) => {
    // on a phone the outlines fold into the More icon button
    await userEvent.click(await canvas.findByRole("button", { name: "More" }))
    await userEvent.click(await body(canvasElement).findByRole("menuitem", { name: "Mark approved" }))
    await expect(await body(canvasElement).findByRole("dialog")).toBeInTheDocument()
  },
}

/** The customer opens the quote link on their own phone and approves: the quote is Approved and the job exists. */
export const Approved: Story = { ...phone, ...seeded((s, id) => (send(s, id), s.approve(id, { by: "customer", at: QUOTES_NOW }))) }
export const Declined: Story = { ...phone, ...seeded((s, id) => (send(s, id), s.decline(id, QUOTES_NOW))) }
export const Archived: Story = { ...phone, ...seeded((s, id) => s.archive(id, "No answer", QUOTES_NOW)) }
/** Revise: the sent quote is Replaced and a new Draft carries its lines. */
export const Revised: Story = { ...phone, ...seeded((s, id) => (send(s, id), s.revise(id, QUOTES_NOW))) }

/** More > Quotes: the office's list, with its tabs and New quote. A quote the tech made is in it. */
export const QuotesList: Story = {
  ...phone,
  ...seeded(send, { list: true }),
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("Q-2026-0009")).toBeInTheDocument()
  },
}

/** A tech sees the quotes of their own customers and the ones they made, nobody else's. */
export const TechSeesOwn: Story = {
  ...phone,
  ...seeded(send, { list: true }),
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("Q-2026-0009")).toBeInTheDocument()
    await expect(canvas.queryByText("Q-2026-0007")).toBeNull()
  },
}
/** Ryan sees every quote. */
export const AdminSeesAll: Story = {
  ...phone,
  args: { role: "admin" },
  ...seeded(send, { list: true }),
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("Q-2026-0007")).toBeInTheDocument()
  },
}

/** A row of the list opens the quote's page (it was inert). */
export const OpenFromList: Story = {
  ...phone,
  ...seeded(send, { list: true }),
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole("link", { name: /Q-2026-0009/ }))
    await expect(await canvas.findByRole("button", { name: "Send a quote reminder" })).toBeInTheDocument()
  },
}

/** On a phone the Draft's lines are rows (name, price, line total for a quantity), the total is always just above the pinned "Send to Andrea, $145", the price is text, and tapping a row's name or price opens the office's line editor. */
export const DraftOnAPhone: Story = {
  ...phone,
  ...seeded(),
  play: async ({ canvas, canvasElement }) => {
    await expect(await canvas.findByRole("button", { name: "Send to Andrea, $145" })).toBeInTheDocument()
    const total = canvasElement.querySelector('[data-slot="quote-total"]') as HTMLElement
    await expect(total).toHaveTextContent("Total$145")
    await expect(total.nextElementSibling).toContainElement(canvas.getByRole("button", { name: "Send to Andrea, $145" }))
    await userEvent.click((await canvas.findAllByText("Sprinkler repair")).find((el) => el.closest("li"))!)
    await expect(await body(canvasElement).findByRole("dialog")).toBeInTheDocument()
  },
}
