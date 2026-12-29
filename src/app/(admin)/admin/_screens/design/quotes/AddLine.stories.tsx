import { useState } from "react"
import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, screen, userEvent, waitFor, within } from "storybook/test"
import { DesignShell } from "../DesignShell"
import { QuotePage, type QuotePageProps } from "./QuotePage"
import { QUOTE_FIXTURES } from "./quote-fixtures"
import { QUOTES_NOW } from "./quote-model"
import { createQuoteStore } from "./quote-store"
import { SAMPLE_SAVED_ITEMS } from "./saved-items"

// Add a line (Dec 29 2026, docs/plans/2026-12-29-quote-line-items-research.md): one place to pick a saved service or product, or type a line of your own. The live quote and job pages use this same dialog
// over the services in Settings; the small repairs and products here are sample rows from Trailhead's Jobber list.

function Stage(props: Omit<QuotePageProps, "store" | "quoteId">) {
  const [store] = useState(() => createQuoteStore(QUOTE_FIXTURES, []))
  return (
    <DesignShell current="quotes">
      <QuotePage store={store} quoteId="Q-2026-0004" now={QUOTES_NOW} savedItems={SAMPLE_SAVED_ITEMS} {...props} />
    </DesignShell>
  )
}

const meta = { title: "Admin/Quotes, add a line", component: Stage, parameters: { layout: "fullscreen" } } satisfies Meta<typeof Stage>
export default meta
type Story = StoryObj<typeof meta>
const laptop = { viewport: { value: "laptop", isRotated: false } }
const phone = { viewport: { value: "phone", isRotated: false } }

const dialog = () => screen.findByRole("dialog")
const find = async (words: string) => {
  const box = within(await dialog())
  await expect(box.queryByRole("button", { name: "Add a line" })).toBeNull()
  await userEvent.type(box.getByRole("combobox"), words)
  return box
}

/** Press it yourself: Add a line, Edit on a line, then Change. */
export const Page: Story = { globals: laptop }
/** Everything saved, in two groups, before anything is typed. */
export const List: Story = { globals: laptop, args: { initialDialog: { line: "new" } } }
export const ListPhone: Story = { name: "List, phone", globals: phone, args: { initialDialog: { line: "new" } } }
/** Typing narrows the list; the last row keeps what was typed as a line of its own. */
export const Searching: Story = { globals: laptop, args: { initialDialog: { line: "new" } }, play: async () => void (await find("head")) }
/** A saved item: its name, price and description are filled in, and each can be changed for this quote. */
export const Picked: Story = {
  globals: laptop,
  args: { initialDialog: { line: "new" } },
  play: async () => {
    const box = await find("turn-on")
    await userEvent.click(box.getByRole("option", { name: /Spring turn-on/ }))
    await expect(box.getByLabelText("Price each")).toHaveValue("145")
    await expect(box.getByLabelText("Name")).toHaveValue("Spring turn-on")
  },
}
export const PickedPhone: Story = { ...Picked, name: "Picked, phone", globals: phone }
/** Nothing saved fits: what was typed becomes the line, with no price yet. */
export const TypedYourOwn: Story = {
  globals: laptop,
  args: { initialDialog: { line: "new" } },
  play: async () => {
    const box = await find("Trench along the fence")
    await userEvent.click(box.getByRole("option", { name: /Trench along the fence/ }))
    await expect(box.getByLabelText("Name")).toHaveValue("Trench along the fence")
    await expect(box.getByLabelText("Price each")).toHaveValue("")
  },
}
/** Two solenoids added: the row reads its quantity and its total, and the quote's total follows. */
export const Added: Story = {
  globals: laptop,
  args: { initialDialog: { line: "new" } },
  play: async ({ canvasElement }) => {
    const box = await find("solenoid")
    await userEvent.keyboard("{Enter}")
    await userEvent.clear(box.getByLabelText("Quantity"))
    await userEvent.type(box.getByLabelText("Quantity"), "2")
    await userEvent.click(box.getByRole("button", { name: "Add a line" }))
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
    await expect(within(canvasElement).getAllByText("Replace solenoid").length).toBeGreaterThan(0)
  },
}
/** Edit, then Change, on the quote's own service line: the quote is for the new service. It replaced Change service under More. */
export const ServiceSwapped: Story = {
  globals: laptop,
  play: async ({ canvasElement }) => {
    const page = within(canvasElement)
    await userEvent.click(page.getAllByRole("button", { name: /^Edit(?! price)/ })[0]!)
    const box = within(await dialog())
    await userEvent.click(box.getByRole("button", { name: "Change the item" }))
    await userEvent.type(box.getByRole("combobox"), "blowout")
    await userEvent.keyboard("{Enter}")
    await userEvent.click(box.getByRole("button", { name: "Save" }))
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
    await expect(page.getByText(/Fall blowout for/)).toBeInTheDocument()
  },
}
