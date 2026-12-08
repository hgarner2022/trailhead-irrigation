import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, userEvent, waitFor, within } from "storybook/test"
import { CustomerPhone } from "./CustomerPhone"

// The signed-in customer's short booking in the walk (Hannah, Dec 1 2026): the empty Home offers services; a tap on a service card opens the booking with it chosen, on Day. "Book a visit" opens it on
// Service. The first-time customer's full path is the Book a visit step's "First time" situation. Hidden from the sidebar; the Walkthrough loads the phone.
const meta = { title: "Customer/Signed-in booking walk", component: CustomerPhone, tags: ["!dev", "!autodocs"], parameters: { layout: "fullscreen" } } satisfies Meta<typeof CustomerPhone>
export default meta
type Story = StoryObj<typeof meta>
const phone = { viewport: { value: "phone", isRotated: false } }
const laptop = { viewport: { value: "laptop", isRotated: false } }
const where = (el: HTMLElement) => el.querySelector("[data-slot=flow-screen]")?.getAttribute("data-where")

const play: Story["play"] = async ({ canvasElement }) => {
  const c = within(canvasElement)
  window.postMessage({ walk: "cmd", cmd: "go", step: "empty" }, "*")
  await userEvent.click(await c.findByRole("link", { name: /^Spring turn-on/ }))
  await waitFor(() => expect(where(canvasElement)).toBe("book"))
  await expect(await c.findByRole("heading", { name: "Day and time" })).toBeInTheDocument()
  await userEvent.click((await c.findAllByRole("radio", { name: /\d:\d\d [ap]m/ }))[0]!)
  await userEvent.click(await c.findByRole("button", { name: "Continue" }))
  await userEvent.click(await c.findByRole("button", { name: "Confirm and book" }))
  await expect(await c.findByRole("article", { name: /booked/ })).toBeInTheDocument()
}

/** From Home: tap a service card, pick a time, confirm. */
export const FromHomePhone: Story = { name: "From Home, phone", globals: phone, render: () => <CustomerPhone start="empty" />, play }
export const FromHomeLaptop: Story = { name: "From Home, laptop", globals: laptop, render: () => <CustomerPhone start="empty" />, play }

/** The Book a visit button opens on Service. */
export const BookAVisit: Story = {
  name: "Book a visit",
  globals: phone,
  render: () => <CustomerPhone start="empty" />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement)
    await userEvent.click(await c.findByRole("link", { name: "Book a visit" }))
    await expect(await c.findByRole("heading", { name: "Service" })).toBeInTheDocument()
    await expect(c.queryByRole("combobox", { name: "Street address" })).toBeNull()
  },
}

// Every Book button of the account opens the same short path (Hannah, Dec 1 2026): never the address step, whatever the situation the walk was left in.
const SCREENS: [string, string, string][] = [
  ["Your visits, none at all", "list", "none"],
  ["Your visits, only past", "list", "past"],
  ["A visit, canceled", "visits", "canceled"],
  ["Nothing booked, returning", "empty", "returning"],
]
const bookFrom = (step: string, key: string): Story["play"] => async ({ canvasElement }) => {
  const c = within(canvasElement)
  window.postMessage({ walk: "cmd", cmd: "situation", step, key }, "*")
  await userEvent.click(await c.findByRole("link", { name: /^Book a visit$/ }))
  await waitFor(() => expect(where(canvasElement)).toBe("book"))
  await expect(await c.findByRole("heading", { name: /^(Service|Day)$/ })).toBeInTheDocument()
  await expect(c.queryByRole("combobox", { name: "Street address" })).toBeNull()
  await expect(c.queryByRole("heading", { name: "Address" })).toBeNull()
}
export const BookFromAnyAccountScreen: Story = {
  name: "Book from every account screen",
  globals: phone,
  render: () => <CustomerPhone start="account" />,
  play: async (ctx) => {
    for (const [, step, key] of SCREENS) {
      window.postMessage({ walk: "cmd", cmd: "go", step }, "*")
      try {
        await bookFrom(step, key)!(ctx)
      } catch (e) {
        throw new Error(`${step}/${key}: ${(e as Error).message.slice(0, 120)}`)
      }
    }
  },
}

/** Hannah's path inside the walk, step 3, "First time", the Season Pass: a day that is not the preselected one sticks, a time is picked with it, and Review shows both. */
export const PassDayInTheWalk: Story = {
  name: "First time, Season Pass: pick another day and a time",
  globals: phone,
  tags: ["!dev", "!autodocs"],
  render: () => <CustomerPhone start="book" situations={{ book: "usual" }} />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement)
    const next = async (name: string | RegExp = "Continue") => userEvent.click(await c.findByRole("button", { name }))
    await userEvent.type(await c.findByRole("combobox", { name: "Street address" }), "480 Br")
    await userEvent.click((await c.findAllByRole("option"))[0]!)
    await next()
    await userEvent.click(await c.findByRole("button", { name: /^Season Pass 2027/ }))
    await next()
    await userEvent.click((await c.findAllByRole("radio", { name: /^Yes/ }))[0]!)
    await next()
    await expect(await c.findByRole("heading", { name: "Spring turn-on" })).toBeInTheDocument()
    await userEvent.click(await c.findByRole("button", { name: /Thursday, April 22/ }))
    await expect(await c.findByRole("button", { name: /Thursday, April 22/ })).toHaveAttribute("aria-pressed", "true")
    await expect(c.getByRole("button", { name: /Thursday, April 15/ })).toHaveAttribute("aria-pressed", "false")
    await userEvent.click((await c.findAllByRole("radio", { name: /\d:\d\d [ap]m/ }))[2]!)
    await next()
    await next()
    await userEvent.type(await c.findByLabelText("First name"), "Andrea")
    await userEvent.type(await c.findByLabelText("Last name"), "Dalton")
    await userEvent.type(await c.findByLabelText("Email"), "andrea@example.org")
    await userEvent.type(await c.findByLabelText("Phone"), "9705550188")
    await next()
    await next("Save card")
    await expect(await c.findByText(/Thursday, April 22 at \d+:\d\d [ap]m/)).toBeInTheDocument()
  },
}
